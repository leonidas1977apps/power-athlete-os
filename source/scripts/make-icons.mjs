// Draws the app icons with no dependencies: a volt bolt on the dark background.
import { writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';

const BOLT = [[0.57, 0.08], [0.23, 0.56], [0.46, 0.56], [0.40, 0.92], [0.77, 0.41], [0.53, 0.41]];
const BG = [10, 13, 18], FG = [200, 241, 53];

const inside = (x, y) => BOLT.reduce((hit, [ax, ay], i) => {
  const [bx, by] = BOLT[(i + 1) % BOLT.length];
  return (ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !hit : hit;
}, false);

function png(size, scale) {
  const raw = Buffer.alloc(size * (size * 3 + 1));
  const S = 4; // supersampling for smooth edges
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let n = 0;
      for (let i = 0; i < S; i++) for (let j = 0; j < S; j++) {
        const u = ((x + (i + 0.5) / S) / size - 0.5) / scale + 0.5;
        const v = ((y + (j + 0.5) / S) / size - 0.5) / scale + 0.5;
        if (inside(u, v)) n++;
      }
      const a = n / (S * S);
      for (let c = 0; c < 3; c++) raw[y * (size * 3 + 1) + 1 + x * 3 + c] = Math.round(BG[c] + (FG[c] - BG[c]) * a);
    }
  }
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const len = Buffer.alloc(4), crc = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    crc.writeUInt32BE(crc32(body));
    return Buffer.concat([len, body, crc]);
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0);
  head.writeUInt32BE(size, 4);
  head[8] = 8; // bit depth
  head[9] = 2; // RGB
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

for (const [name, size, scale] of [['icon-192', 192, 0.9], ['icon-512', 512, 0.9], ['maskable-512', 512, 0.68], ['apple-touch-icon', 180, 0.82]]) {
  writeFileSync(new URL(`../public/icons/${name}.png`, import.meta.url), png(size, scale));
}
