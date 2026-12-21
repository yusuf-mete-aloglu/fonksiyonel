import FileTool from './file-tool';
import { language, numberField, numberValue } from './shared';
import type { Field, Job, Language, Operation } from './shared';
import type { MediaOutput } from './av-engine';

const start = numberField('start', 'Başlangıç (sn)', 'Start (s)', 0, 0, 36000, .01);
const end = numberField('end', 'Bitiş (sn)', 'End (s)', 10, .01, 36001, .01);
const seconds = numberField('duration', 'Süre (sn)', 'Duration (s)', 5, 1, 20, .1);
const height = numberField('height', 'Azami yükseklik (px)', 'Max height (px)', 720, 120, 2160);
const crf = numberField('crf', 'Sıkıştırma (CRF)', 'Compression (CRF)', 30, 18, 46);
const audioFormat: Field = { id: 'format', tr: 'Ses biçimi', en: 'Audio format', value: 'mp3',
  choices: [['mp3', 'MP3', 'MP3'], ['wav', 'WAV', 'WAV'], ['ogg', 'Ogg (Vorbis)', 'Ogg (Vorbis)'], ['flac', 'FLAC', 'FLAC']] };
const videoFormat: Field = { id: 'format', tr: 'Video biçimi', en: 'Video format', value: 'mp4',
  choices: [['mp4', 'MP4 (H.264)', 'MP4 (H.264)'], ['webm', 'WebM (VP8)', 'WebM (VP8)']] };

const audio: Record<string, MediaOutput> = {
  mp3: { extension: 'mp3', mime: 'audio/mpeg', args: ['-c:a', 'libmp3lame', '-b:a', '192k'] },
  wav: { extension: 'wav', mime: 'audio/wav', args: ['-c:a', 'pcm_s16le'] },
  ogg: { extension: 'ogg', mime: 'audio/ogg', args: ['-c:a', 'libvorbis', '-q:a', '4'] },
  flac: { extension: 'flac', mime: 'audio/flac', args: ['-c:a', 'flac'] },
};

const fields: Record<string, Field[]> = {
  'audio-convert': [audioFormat],
  'audio-trim': [start, end, audioFormat],
  'video-convert': [videoFormat, height],
  'video-trim': [start, end, videoFormat, height],
  'video-compress': [videoFormat, height, crf],
  'video-audio': [audioFormat],
  'video-gif': [start, seconds],
  'video-frame': [start],
};

function videoOutput(format: string, maxHeight: number, quality: number): MediaOutput {
  const common = ['-map', '0:v:0', '-map', '0:a:0?', '-vf',
    `scale=trunc(iw*min(1\\,${maxHeight}/ih)/2)*2:trunc(ih*min(1\\,${maxHeight}/ih)/2)*2`,
    '-pix_fmt', 'yuv420p', '-crf', String(quality)];
  if (format === 'webm') {
    return { extension: 'webm', mime: 'video/webm',
      args: [...common, '-c:v', 'libvpx', '-threads:v', '1', '-b:v', '1200k', '-deadline', 'realtime', '-cpu-used', '6', '-c:a', 'libvorbis', '-q:a', '4'] };
  }
  return { extension: 'mp4', mime: 'video/mp4',
    args: [...common, '-c:v', 'libx264', '-preset', 'ultrafast', '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart'] };
}

async function run(id: string, job: Job) {
  const choices = job.values;
  const timing: { start?: number; length?: number } = {};
  if ('start' in choices) timing.start = numberValue(choices, start);
  if ('end' in choices) {
    timing.length = numberValue(choices, end) - (timing.start ?? 0);
    const limit = id === 'audio-trim' ? 1800 : 600;
    if (timing.length <= 0 || timing.length > limit) {
      throw new Error(language(job.lang, `Kırpma süresi 0 ile ${limit} saniye arasında olmalı.`, `Trim duration must be greater than 0 and at most ${limit} seconds.`));
    }
  }
  let output: MediaOutput;
  if (id === 'video-frame') {
    output = { extension: 'png', mime: 'image/png', args: ['-map', '0:v:0', '-an', '-frames:v', '1', '-update', '1'] };
  } else if (id === 'video-gif') {
    timing.length = numberValue(choices, seconds);
    output = { extension: 'gif', mime: 'image/gif',
      args: ['-map', '0:v:0', '-an', '-vf',
        "fps=10,scale=min(480\\,iw):-2:flags=lanczos,split[s0][s1];[s0]palettegen[p];[s1][p]paletteuse", '-loop', '0'] };
  } else if (id.startsWith('audio-') || id === 'video-audio') {
    const target = audio[choices.format];
    output = { ...target, args: ['-map', '0:a:0', '-vn', ...target.args] };
  } else {
    output = videoOutput(choices.format, numberValue(choices, height), choices.crf ? numberValue(choices, crf) : 25);
  }
  const { runMedia } = await import('./av-engine');
  return runMedia(id, job, output, timing);
}

export default function AvTool({ id, lang }: { id: string; lang: Language }) {
  const isAudio = id.startsWith('audio');
  const operation: Operation = {
    accept: isAudio ? 'audio/*,.mp3,.wav,.ogg,.opus,.flac,.aac,.m4a,.aiff' : 'video/*,.mp4,.mov,.webm,.mkv,.avi,.mpeg,.mts',
    maxFileMiB: 64,
    fields: fields[id],
    help: id === 'video-compress'
      ? ['Daha yüksek CRF ve daha düşük çözünürlük genelde daha küçük dosya üretir. Çıktı boyutu içeriğe bağlıdır. İlk kullanımda medya motoru yüklenir.', 'Higher CRF and lower resolution usually reduce file size. Output size depends on the content. The media engine loads on first use.']
      : ['Medya motoru ilk kullanımda yüklenir. Kodlayıcı ve kapsayıcı desteği dosyaya göre değişir.', 'The media engine loads on first use. Codec and container support depends on the file.'],
    run: (job) => run(id, job),
  };
  return <FileTool toolId={id} operation={operation} lang={lang} />;
}
