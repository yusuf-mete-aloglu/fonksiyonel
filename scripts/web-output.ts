import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Plugin } from 'vite';
import { copyWebLicenses } from './web-licenses.ts';
import { editorFor, modes, operations, tools } from '../src/toolkit/shell/registry.ts';

function escape(text: string) {
  return text.replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]!);
}

function renderCatalog(source: string, content: string) {
  return source.replace('<div id="root"></div>', () => `<div id="root"></div><noscript><main class="static-catalog">${content}</main></noscript>`);
}

export function webOutput(base: string, siteUrl: string | undefined): Plugin {
  const site = siteUrl ? new URL(siteUrl.endsWith('/') ? siteUrl : `${siteUrl}/`) : undefined;
  if (site && !['https:', 'http:'].includes(site.protocol)) throw new Error('PAGES_SITE_URL must be an HTTP(S) URL.');
  const toolPath = (id: string) => `tools/${id}/`;
  const toolAddress = (id: string) => new URL(toolPath(id), site).href;
  const toolsById = new Map(tools.map((tool) => [tool.id, tool]));
  return {
    name: 'functional-web-output',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler() {
        return [
          { tag: 'link', attrs: { rel: 'manifest', href: `${base}manifest.webmanifest` }, injectTo: 'head' },
          { tag: 'link', attrs: { rel: 'apple-touch-icon', href: `${base}app-icon-192.png` }, injectTo: 'head' },
          ...(site ? [
            { tag: 'link', attrs: { rel: 'canonical', href: site.href }, injectTo: 'head' as const },
            { tag: 'meta', attrs: { property: 'og:url', content: site.href }, injectTo: 'head' as const },
            { tag: 'meta', attrs: { property: 'og:image', content: new URL('app-icon-512.png', site).href }, injectTo: 'head' as const },
          ] : []),
        ];
      },
    },
    async writeBundle(output, bundle) {
      const outDir = output.dir ?? 'dist';
      await copyWebLicenses(outDir);
      const source = await readFile(join(outDir, 'index.html'), 'utf8');
      const list = tools.map(({ id, name }) =>
        `<li><a href="${base}${toolPath(id)}">${escape(name[1])} <span lang="tr">· ${escape(name[0])}</span></a></li>`,
      ).join('');
      const home = renderCatalog(source, `
        <h1>Functional Online File Converter</h1>
        <p>Convert images between PNG, JPEG, and WebP, change audio and video formats, and create PDFs from images. Functional processes files on your device in your browser.</p>
        <section lang="tr">
          <h2>Fonksiyonel dosya dönüştürme araçları</h2>
          <p>Functional ile PNG, JPEG ve WebP arasında görsel dönüştür, ses ve video dosyalarının biçimini değiştir ve görsellerden PDF oluştur. Dosyalar tarayıcıda, kendi cihazında işlenir.</p>
        </section>
        <h2>All tools <span lang="tr">· Tüm araçlar</span></h2>
        <ul>${list}</ul>
      `);
      await writeFile(join(outDir, 'index.html'), home);
      await Promise.all(operations.map(async (operation) => {
        const tool = toolsById.get(editorFor.get(operation.id) ?? operation.id)!;
        const folder = join(outDir, 'tools', operation.id);
        const address = site ? toolAddress(tool.id) : undefined;
        const choices = modes.get(tool.id);
        const descriptions = choices?.map((item) => item.description) ?? [tool.description];
        const title = escape(`${tool.name[1]} · Functional`);
        const description = escape(`${choices ? `${tool.description[1]}. ` : ''}${descriptions[0][1]} Use this tool in your browser with Functional.`);
        let html = source.replace(/<title>.*?<\/title>/, () => `<title>${title}</title>`)
          .replace(/(name="description" content=")[^"]+/, (_, prefix) => prefix + description)
          .replace(/(property="og:title" content=")[^"]+/, (_, prefix) => prefix + title)
          .replace(/(property="og:description" content=")[^"]+/, (_, prefix) => prefix + description);
        if (site && address) html = html.replaceAll(`"${site.href}"`, `"${address}"`);
        html = renderCatalog(html, `
          <p><a href="${base}">All tools <span lang="tr">· Tüm araçlar</span></a></p>
          <h1>${escape(tool.name[1])}</h1>
          <p>${descriptions.map(([, en]) => escape(en)).join(' ')}</p>
          <section lang="tr">
            <h2>${escape(tool.name[0])}</h2>
            <p>${descriptions.map(([tr]) => escape(tr)).join(' ')}</p>
          </section>
        `);
        await mkdir(folder, { recursive: true });
        await writeFile(join(folder, 'index.html'), html);
      }));
      const manifest = {
        id: './', scope: './', start_url: './', name: 'Functional', short_name: 'Functional',
        description: 'On-device tools for images, PDFs, text, code, and media.',
        lang: 'en', display: 'standalone', background_color: '#f5f7f8', theme_color: '#f5f7f8',
        icons: [
          { src: 'app-icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'app-icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'app-icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      };
      const manifestJson = JSON.stringify(manifest, null, 2) + '\n';
      await writeFile(join(outDir, 'manifest.webmanifest'), manifestJson);

      const indexAssets = [...home.matchAll(/(?:src|href)="([^"]+)"/g)].map(([, url]) => url)
        .filter((url) => url.startsWith(`${base}assets/`)).map((url) => url.slice(base.length));
      const shell = new Set(['index.html', 'manifest.webmanifest', 'app-icon-192.png', 'app-icon-512.png', 'app-icon-maskable.png', ...indexAssets]);
      function addChunk(name: string) {
        if (shell.has(name)) return;
        shell.add(name);
        const chunk = bundle[name];
        if (chunk?.type !== 'chunk') return;
        chunk.imports.filter((file) => file in bundle).forEach(addChunk);
        chunk.viteMetadata?.importedCss.forEach((file) => shell.add(file));
      }
      for (const [name, chunk] of Object.entries(bundle)) {
        if (chunk.type === 'chunk' && chunk.facadeModuleId?.endsWith('/toolkit/shell/index.tsx')) addChunk(name);
      }
      const staticAssets = (await readdir(join(outDir, 'assets'))).map((name) => `assets/${name}`);
      const assets = [...new Set([...staticAssets, ...shell, 'models/u2netp.onnx'])].sort();
      const worker = await readFile('src/toolkit/pwa/service-worker.js', 'utf8');
      const publicFiles = await Promise.all(['models/u2netp.onnx', ...manifest.icons.map((icon) => icon.src)].map((file) => readFile(join(outDir, file))));
      const hash = createHash('sha256').update(JSON.stringify(assets)).update(home).update(worker).update(manifestJson);
      publicFiles.forEach((file) => hash.update(file));
      const version = hash.digest('hex').slice(0, 20);
      const config = { version, shell: [...shell], assets };
      await writeFile(join(outDir, 'service-worker.js'), worker.replace('/* SITE_BUILD */', `const siteBuild = ${JSON.stringify(config)};`));

      await writeFile(join(outDir, 'robots.txt'), `User-agent: *\nAllow: /\n${site ? `Sitemap: ${new URL('sitemap.xml', site).href}\n` : ''}`);
      if (site) {
        const urls = [site.href, ...tools.map((tool) => toolAddress(tool.id))];
        await writeFile(join(outDir, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map((url) => `<url><loc>${escape(url)}</loc></url>`).join('')}</urlset>\n`);
      }
    },
  };
}
