import { FFmpeg } from '@ffmpeg/ffmpeg';
import classWorkerURL from '@ffmpeg/ffmpeg/worker?worker&url';
import coreURL from '@ffmpeg/core?url';
import wasmURL from '@ffmpeg/core/wasm?url';
import { blobOf, language, nameWithSuffix } from './shared';
import type { Job } from './shared';

export type MediaOutput = { extension: string; mime: string; args: string[] };

const allowedFormat = /^(mov|mp4|m4a|3gp|3g2|mj2|matroska|webm|ogg|mp3|wav|flac|avi|aac|aiff|asf|mpeg|mpegts|opus)(,|$)/;
const maxOutputBytes = 75 * 1024 * 1024;

async function probe(ffmpeg: FFmpeg, job: Job) {
  const { signal } = job;
  await ffmpeg.ffprobe([
    '-v', 'error', '-protocol_whitelist', 'file', '-i', 'input',
    '-show_entries', 'format=format_name,duration:stream=codec_type,width,height,channels',
    '-of', 'json', '-o', 'probe.json',
  ], 20_000, { signal });
  // The bundled ffprobe can leave the runtime status at -1 on success.
  // A valid probe document is the reliable result of this command.
  let data: { format?: { format_name?: string; duration?: string }; streams?: Array<{ codec_type?: string; width?: number; height?: number; channels?: number }> };
  try {
    const result = await ffmpeg.readFile('probe.json', 'utf8', { signal });
    if (typeof result !== 'string') throw new TypeError('Invalid media details.');
    data = JSON.parse(result);
  } catch (error) {
    signal.throwIfAborted();
    throw new Error(language(job.lang, 'Medya dosyası okunamadı. Dosya biçimini kontrol edin.', 'Media could not be read. Check the file format.'), { cause: error });
  }
  const format = data.format?.format_name ?? '';
  if (!allowedFormat.test(format) || !data.streams?.length) {
    throw new Error(language(job.lang, 'Medya kapsayıcısı veya akışı desteklenmiyor.', 'This media container or stream is unsupported.'));
  }
  const duration = Number(data.format?.duration);
  const video = data.streams.find((stream) => stream.codec_type === 'video');
  const audio = data.streams.find((stream) => stream.codec_type === 'audio');
  const width = video?.width ?? 0;
  const height = video?.height ?? 0;
  if (width > 4096 || height > 4096 || width * height > 8_847_360 || (audio?.channels ?? 0) > 8) {
    throw new Error(language(job.lang, 'Görüntü veya ses akışı çözünürlük/kanal sınırını aşıyor.', 'The video resolution or audio channel count exceeds the limit.'));
  }
  return { duration, video, audio };
}

export async function runMedia(id: string, job: Job, output: MediaOutput, timing: { start?: number; length?: number } = {}) {
  const file = job.files[0];
  const { signal } = job;
  signal.throwIfAborted();
  const ffmpeg = new FFmpeg();
  const absolute = (url: string) => new URL(url, window.location.href).href;
  const terminate = () => ffmpeg.terminate();
  signal.addEventListener('abort', terminate, { once: true });
  try {
    try {
      await ffmpeg.load({ classWorkerURL: absolute(classWorkerURL), coreURL: absolute(coreURL), wasmURL: absolute(wasmURL) }, { signal });
    } catch (error) {
      signal.throwIfAborted();
      throw new Error(language(job.lang, 'Medya motoru yüklenemedi. İlk kullanım için bağlantıyı ve tarayıcı desteğini kontrol edin.', 'The media engine could not load. Check browser support and your connection for the first use.'), { cause: error });
    }
    await ffmpeg.writeFile('input', new Uint8Array(await file.arrayBuffer()), { signal });
    const details = await probe(ffmpeg, job);
    const videoInput = id.startsWith('video-');
    if ((videoInput && !details.video) || ((!videoInput || id === 'video-audio') && !details.audio)) {
      throw new Error(language(job.lang, 'Gerekli ses veya görüntü akışı bulunamadı.', 'The media is missing the required video or audio stream.'));
    }
    const maxDuration = videoInput ? 600 : 1800;
    if (!timing.length && id !== 'video-frame' && (!Number.isFinite(details.duration) || details.duration > maxDuration)) {
      throw new Error(language(job.lang, `Önce kırpın. Süre sınırı ${maxDuration} saniye.`, `Trim the media first. The duration limit is ${maxDuration} seconds.`));
    }
    if (Number.isFinite(details.duration) && (timing.start ?? 0) >= details.duration) {
      throw new Error(language(job.lang, 'Başlangıç zamanı dosya süresinin dışında.', 'The start time is outside the media duration.'));
    }
    const target = `output.${output.extension}`;
    const seek = timing.start === undefined ? [] : ['-ss', String(timing.start)];
    const duration = timing.length === undefined ? [] : ['-t', String(timing.length)];
    ffmpeg.on('progress', ({ progress }) => {
      if (Number.isFinite(progress)) job.progress(Math.min(99, Math.max(0, Math.round(progress * 100))), 100);
    });
    const failure = () => language(job.lang,
      'İşlem tamamlanamadı. Codec desteklenmiyor, dosya bozuk veya süre sınırı dolmuş olabilir.',
      'Processing failed. The codec may be unsupported, the file could be damaged, or the time limit was reached.');
    let code: number;
    try {
      code = await ffmpeg.exec([
        '-nostdin', '-filter_threads', '1', '-filter_complex_threads', '1', '-threads', '1',
        '-protocol_whitelist', 'file', ...seek, '-i', 'input', ...duration,
        ...output.args, '-map_metadata', '-1', '-map_chapters', '-1', '-fs', String(maxOutputBytes), target,
      ], 180_000, { signal });
    } catch (error) {
      signal.throwIfAborted();
      throw new Error(failure(), { cause: error });
    }
    if (code !== 0) throw new Error(failure());
    const data = await ffmpeg.readFile(target, undefined, { signal });
    if (typeof data === 'string' || !data.length || data.length >= maxOutputBytes - 256 * 1024) {
      throw new Error(language(job.lang, 'Çıktı boş veya boyut sınırına çok yakın. Daha kısa bir bölüm veya düşük çözünürlük seçin.', 'Output is empty or near the size limit. Try a shorter segment or lower resolution.'));
    }
    job.progress(100, 100);
    return [{
      name: nameWithSuffix(file, id.split('-').slice(1).join('-'), output.extension),
      blob: blobOf(data, output.mime),
      input: file,
      preview: true,
    }];
  } finally {
    signal.removeEventListener('abort', terminate);
    ffmpeg.terminate();
  }
}
