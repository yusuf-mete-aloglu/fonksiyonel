import { encodeCanvas, withDecodedImage } from '../../conversion/canvas-image';
import { withHeicBitmap } from '../../conversion/heic-image';
import { checkDimensions, inspectImage } from '../../conversion/image-formats';
import { analyzeFile } from '../../conversion/registry';
import type { Dimensions } from '../../conversion/types';

const svgNamespace = 'http://www.w3.org/2000/svg';
const allowedElements = new Set('svg image a g defs symbol use path rect circle ellipse line polyline polygon text tspan textPath title desc marker linearGradient radialGradient stop pattern clipPath mask'.split(' '));
const allowedAttributes = new Set(('id class x y x1 x2 y1 y2 cx cy r rx ry width height viewBox preserveAspectRatio d points transform ' +
  'opacity display visibility fill fill-opacity fill-rule stroke stroke-opacity stroke-width stroke-dasharray stroke-dashoffset ' +
  'stroke-linecap stroke-linejoin stroke-miterlimit clip-path clip-rule mask marker-start marker-mid marker-end ' +
  'markerUnits markerWidth markerHeight refX refY orient gradientUnits gradientTransform spreadMethod offset stop-color stop-opacity fx fy fr ' +
  'patternUnits patternContentUnits patternTransform clipPathUnits maskUnits maskContentUnits ' +
  'font-family font-size font-weight font-style text-anchor dominant-baseline dx dy rotate textLength lengthAdjust startOffset ' +
  'vector-effect paint-order color style href xlink:href xmlns xmlns:xlink version').split(' '));
const allowedStyle = new Set([...allowedAttributes].filter((name) => /^(fill|stroke|font|stop|marker-|clip|mask$|color$|opacity$|display$|visibility$|text-anchor$|dominant-baseline$|paint-order$)/.test(name)));

function safeValue(value: string) {
  if (/[\\@]/.test(value)) return false;
  const stripped = value.replace(/url\(\s*['"]?#[A-Za-z_][\w:.-]*['"]?\s*\)/gi, '');
  return !/url\s*\(|[<>]/i.test(stripped);
}

export async function sanitizeSvg(content: string) {
  // DTD declarations are rejected before parsing, including internal entity declarations.
  if (/<!DOCTYPE|<!ENTITY/i.test(content)) throw new Error('SVG DTD is unsupported.');
  const document = new DOMParser().parseFromString(content, 'image/svg+xml');
  const root = document.documentElement;
  if (root.localName !== 'svg' || root.namespaceURI !== svgNamespace || document.querySelector('parsererror')) {
    throw new Error('Geçersiz SVG / Invalid SVG.');
  }
  const elements = document.querySelectorAll('*');
  if (elements.length > 15_000) throw new Error('SVG düğüm sınırı / SVG element limit: 15,000.');
  let embeddedPixels = 0;
  for (const node of elements) {
    if (node.namespaceURI !== svgNamespace || !allowedElements.has(node.localName)) {
      node.remove();
      continue;
    }
    // Embedded PNGs are decoded only after checking their file structure and dimensions.
    const inlineImage = node.localName === 'image';
    const href = node.getAttribute('href') ?? node.getAttribute('xlink:href') ?? '';
    if (inlineImage) {
      const safeData = /^data:image\/png;base64,([A-Za-z0-9+/]+={0,2})$/.exec(href)?.[1];
      if (!safeData) {
        node.remove();
        continue;
      }
      const bytes = Uint8Array.from(atob(safeData), (character) => character.charCodeAt(0));
      const { format, dimensions } = await inspectImage(new File([bytes], 'embedded.png'));
      if (format.id !== 'png') throw new Error('Embedded SVG data must be PNG.');
      embeddedPixels += dimensions.width * dimensions.height;
      if (embeddedPixels > 24_000_000) throw new Error('SVG embedded image limit: 24 MP.');
    }
    // Filters, CSS blocks and event listeners are excluded by the allowlists.
    for (const attribute of Array.from(node.attributes)) {
      const { name, value } = attribute;
      if (!allowedAttributes.has(name) ||
        ((name === 'href' || name === 'xlink:href') && !(inlineImage ? value === href : /^#[A-Za-z_][\w:.-]*$/.test(value))) ||
        !safeValue(value)) {
        node.removeAttributeNode(attribute);
      } else if (name === 'style') {
        const declarations = value.split(';').map((declaration) => declaration.trim()).filter((declaration) => {
          const divider = declaration.indexOf(':');
          return divider > 0 && allowedStyle.has(declaration.slice(0, divider).trim().toLowerCase());
        });
        node.setAttribute('style', declarations.join(';'));
      }
    }
  }
  const box = root.getAttribute('viewBox')?.trim().split(/[\s,]+/).map(Number);
  for (const [index, property] of ['width', 'height'].entries()) {
    const value = root.getAttribute(property);
    if (/^\d+(?:\.\d+)?(?:px)?$/i.test(value ?? '')) continue;
    const fallback = box?.length === 4 && Number.isFinite(box[index + 2]) ? box[index + 2] : index === 0 ? 300 : 150;
    root.setAttribute(property, String(fallback));
  }
  if (root.querySelectorAll('use').length > 150) throw new Error('SVG use limit: 150.');
  // Disallow nested use chains to cap recursive SVG expansion.
  for (const use of root.querySelectorAll('use')) {
    const href = use.getAttribute('href') ?? use.getAttribute('xlink:href');
    const target = href ? document.getElementById(href.slice(1)) : undefined;
    if (target?.matches('use') || target?.querySelector('use')) use.remove();
  }
  checkDimensions({ width: Math.ceil(Number.parseFloat(root.getAttribute('width') ?? '')),
    height: Math.ceil(Number.parseFloat(root.getAttribute('height') ?? '')) });
  return new XMLSerializer().serializeToString(root);
}

export const svgMaxBytes = 8 * 1024 * 1024;
const svg = { id: 'svg', category: 'Görseller', label: 'SVG', mime: 'image/svg+xml', extensions: ['svg'] } as const;

export async function canvasFromFile(
  file: File,
  run: (image: CanvasImageSource, dimensions: Dimensions, original: Blob) => Promise<Blob>,
) {
  if (file.type === svg.mime || /\.svg$/i.test(file.name)) {
    if (file.size > svgMaxBytes) throw new Error('SVG sınırı / SVG limit: 8 MiB.');
    const safe = new File([await sanitizeSvg(await file.text())], file.name, { type: svg.mime });
    return withDecodedImage(safe, svg, (image, size) => run(image, size, safe));
  }
  const { format } = await analyzeFile(file);
  const original = file.slice(0, file.size, format.mime);
  if (format.id === 'heic') return withHeicBitmap(file, (image, size) => run(image, size, original));
  return withDecodedImage(file, format, (image, size) => run(image, size, original));
}

export function makeCanvas(width: number, height: number) {
  checkDimensions({ width, height });
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas unavailable.');
  context.imageSmoothingQuality = 'high';
  return { canvas, context };
}

export function drawRaster(file: File, mime = 'image/png') {
  return canvasFromFile(file, async (image, { width, height }) => {
    const { canvas, context } = makeCanvas(width, height);
    try {
      if (mime === 'image/jpeg') {
        context.fillStyle = '#fff';
        context.fillRect(0, 0, width, height);
      }
      context.drawImage(image, 0, 0, width, height);
      return await encodeCanvas(canvas, mime);
    } finally {
      canvas.width = canvas.height = 0;
    }
  });
}

export async function wrapIco(png: Blob, size: number) {
  if (!Number.isInteger(size) || size < 1 || size > 256) throw new RangeError('Invalid icon size.');
  const header = new Uint8Array(22);
  const view = new DataView(header.buffer);
  view.setUint16(2, 1, true);
  view.setUint16(4, 1, true);
  header[6] = header[7] = size === 256 ? 0 : size;
  view.setUint16(10, 1, true);
  view.setUint16(12, 32, true);
  view.setUint32(14, png.size, true);
  view.setUint32(18, header.length, true);
  return new Blob([header, png], { type: 'image/x-icon' });
}

export function toDataURL(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Invalid image data.'));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
