import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const output = path.join(ROOT, 'public');
const master = await fs.readFile(path.join(output, 'favicon.svg'), 'utf8');
// iOS masks the full square itself. Keep transparent corners for browser icons.
const pngAt = (size, opaque = false) => {
  const svg = opaque ? master.replace(/ rx="[^"]+"/, '') : master;
  return sharp(Buffer.from(svg), { density: 288 }).resize(size, size, { kernel: 'lanczos2' })
    .png({ compressionLevel: 9 }).toBuffer();
};
for (const size of [48, 192, 512]) {
  await fs.writeFile(path.join(output, `favicon-${size}.png`), await pngAt(size));
}
await fs.writeFile(path.join(output, 'apple-touch-icon.png'), await pngAt(180, true));

const sizes = [16, 32, 48];
const images = await Promise.all(sizes.map((size) => pngAt(size)));
const header = Buffer.alloc(6 + sizes.length * 16);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(sizes.length, 4);
let offset = header.length;
images.forEach((image, index) => {
  const entry = 6 + index * 16;
  header[entry] = sizes[index];
  header[entry + 1] = sizes[index];
  header.writeUInt16LE(1, entry + 4);
  header.writeUInt16LE(32, entry + 6);
  header.writeUInt32LE(image.length, entry + 8);
  header.writeUInt32LE(offset, entry + 12);
  offset += image.length;
});
await fs.writeFile(path.join(output, 'favicon.ico'), Buffer.concat([header, ...images]));
console.log('Exported A: 48/192/512px PNG, 180px Apple icon, 16/32/48px ICO.');
