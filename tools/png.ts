import { deflateSync } from 'node:zlib';
import type { PixelImage } from '../src/render/pixels';

/** Minimal PNG writer for tools and tests (Node only). */

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = (CRC_TABLE[(c ^ (buf[i] as number)) & 255] as number) ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Uint8Array): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), Buffer.from(data)]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

/** Encode RGBA pixels, upscaled by an integer factor with no smoothing. */
export function encodePng(img: PixelImage, scale = 1): Buffer {
  const w = img.w * scale;
  const h = img.h * scale;
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    const row = y * (w * 4 + 1);
    raw[row] = 0;
    const sy = Math.floor(y / scale);
    for (let x = 0; x < w; x++) {
      const si = (sy * img.w + Math.floor(x / scale)) * 4;
      const di = row + 1 + x * 4;
      raw[di] = img.data[si] as number;
      raw[di + 1] = img.data[si + 1] as number;
      raw[di + 2] = img.data[si + 2] as number;
      raw[di + 3] = img.data[si + 3] as number;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', new Uint8Array())]);
}

/** Lay images out on a grid with a solid background, for contact sheets. */
export function contactSheet(images: PixelImage[], cols: number, pad = 2, bg: [number, number, number] = [58, 45, 82]): PixelImage {
  const cw = Math.max(...images.map((i) => i.w)) + pad * 2;
  const ch = Math.max(...images.map((i) => i.h)) + pad * 2;
  const rows = Math.ceil(images.length / cols);
  const W = cw * cols;
  const H = ch * rows;
  const data = new Uint8ClampedArray(W * H * 4);
  for (let i = 0; i < W * H; i++) {
    data[i * 4] = bg[0];
    data[i * 4 + 1] = bg[1];
    data[i * 4 + 2] = bg[2];
    data[i * 4 + 3] = 255;
  }
  images.forEach((img, n) => {
    const ox = (n % cols) * cw + pad;
    const oy = Math.floor(n / cols) * ch + pad;
    for (let y = 0; y < img.h; y++) {
      for (let x = 0; x < img.w; x++) {
        const s = (y * img.w + x) * 4;
        const a = (img.data[s + 3] as number) / 255;
        if (a === 0) continue;
        const d = ((oy + y) * W + ox + x) * 4;
        for (let k = 0; k < 3; k++) data[d + k] = Math.round((img.data[s + k] as number) * a + (data[d + k] as number) * (1 - a));
      }
    }
  });
  return { w: W, h: H, data };
}
