import { PDFLib, readBytes, pdfBlob, UserError } from '../core.js';

/** Camera rotation stored in a JPEG (1 = upright), or 1 when there is none. */
function exifOrientation(bytes) {
  try {
    const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (v.getUint16(0) !== 0xffd8) return 1;
    let p = 2;
    while (p + 4 < v.byteLength) {
      const marker = v.getUint16(p);
      const len = v.getUint16(p + 2);
      if (marker === 0xffe1 && v.getUint32(p + 4) === 0x45786966) {
        const t = p + 10;
        const little = v.getUint16(t) === 0x4949;
        const ifd = t + v.getUint32(t + 4, little);
        const n = v.getUint16(ifd, little);
        for (let i = 0; i < n; i++) {
          if (v.getUint16(ifd + 2 + i * 12, little) === 0x0112) return v.getUint16(ifd + 10 + i * 12, little);
        }
        return 1;
      }
      if ((marker & 0xff00) !== 0xff00) break;
      p += 2 + len;
    }
  } catch { /* treat as upright */ }
  return 1;
}

async function toBlob(file, type, quality) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const c = document.createElement('canvas');
  c.width = bmp.width;
  c.height = bmp.height;
  const ctx = c.getContext('2d');
  if (type === 'image/jpeg') {
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, c.width, c.height);
  }
  ctx.drawImage(bmp, 0, 0);
  bmp.close();
  const blob = await new Promise((r) => c.toBlob(r, type, quality));
  c.width = c.height = 0;
  return blob;
}

/** Decodes an image upright and draws it no larger than `maxSide` pixels on its longest side. */
async function shrink(file, maxSide) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const k = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(bmp.width * k));
  c.height = Math.max(1, Math.round(bmp.height * k));
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.85));
  c.width = c.height = 0;
  return blob;
}

/**
 * Puts an image into the PDF. With `maxSide` set, big photos are shrunk first so that
 * 30 phone photos do not make a 600 MB file that a phone cannot hold in memory.
 */
async function embed(out, file, maxSide) {
  if (maxSide && file.size > 1_500_000) {
    return out.embedJpg(new Uint8Array(await (await shrink(file, maxSide)).arrayBuffer()));
  }
  const bytes = await readBytes(file);
  const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8;
  const isPng = bytes[0] === 0x89 && bytes[1] === 0x50;
  if (isJpeg && exifOrientation(bytes) === 1) return out.embedJpg(bytes);
  if (isPng) return out.embedPng(bytes);
  const photo = isJpeg;
  const blob = await toBlob(file, photo ? 'image/jpeg' : 'image/png', 0.92);
  return photo ? out.embedJpg(new Uint8Array(await blob.arrayBuffer())) : out.embedPng(new Uint8Array(await blob.arrayBuffer()));
}

const SIZES = { a4: [595.28, 841.89], letter: [612, 792] };
const MARGINS = { none: 0, small: 28, big: 57 };

export function imagesToPdf(extra = {}) {
  return {
    accept: 'image/*', multiple: true, min: 1,
    dropLabel: 'Drop images here', pickLabel: 'Choose images', button: 'Create PDF',
    options: [
      { id: 'quality', label: 'Photo size', type: 'select', default: 'web', hint: 'Original keeps every pixel but can make a huge PDF that a phone cannot handle.', choices: [['web', 'Reduced, good for sharing (recommended)'], ['original', 'Original, largest file']] },
      { id: 'size', label: 'Page size', type: 'select', default: 'a4', choices: [['a4', 'A4'], ['letter', 'US Letter'], ['fit', 'Same as the image']] },
      { id: 'orientation', label: 'Orientation', type: 'select', default: 'auto', choices: [['auto', 'Match each image'], ['portrait', 'Portrait'], ['landscape', 'Landscape']], showIf: (o) => o.size !== 'fit' },
      { id: 'margin', label: 'Margin', type: 'select', default: 'none', choices: [['none', 'None'], ['small', 'Small'], ['big', 'Big']], showIf: (o) => o.size !== 'fit' },
    ],
    async run({ files, opts, progress }) {
      const { PDFDocument } = await PDFLib();
      const out = await PDFDocument.create();
      for (let i = 0; i < files.length; i++) {
        let img;
        try {
          img = await embed(out, files[i], opts.quality === 'original' ? 0 : 2480);
        } catch {
          throw new UserError(`"${files[i].name}" could not be read as an image.`);
        }
        if (opts.size === 'fit') {
          const k = 0.48; // 150 pixels per inch
          const page = out.addPage([img.width * k, img.height * k]);
          page.drawImage(img, { x: 0, y: 0, width: img.width * k, height: img.height * k });
        } else {
          let [pw, ph] = SIZES[opts.size];
          const wide = opts.orientation === 'landscape' || (opts.orientation === 'auto' && img.width > img.height);
          if (wide) [pw, ph] = [ph, pw];
          const m = MARGINS[opts.margin];
          const scale = Math.min((pw - 2 * m) / img.width, (ph - 2 * m) / img.height);
          const w = img.width * scale;
          const hh = img.height * scale;
          out.addPage([pw, ph]).drawImage(img, { x: (pw - w) / 2, y: (ph - hh) / 2, width: w, height: hh });
        }
        progress((i + 1) / files.length, `Added ${i + 1} of ${files.length}`);
        await new Promise((r) => setTimeout(r)); // let the page redraw between photos
      }
      return [{ name: extra.name || 'images.pdf', blob: pdfBlob(await out.save()), note: `${files.length} page${files.length === 1 ? '' : 's'}` }];
    },
    ...extra.tool,
  };
}
