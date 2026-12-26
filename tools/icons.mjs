// Original minimalist Ring Cut icon: warm cream trimmed waveform bars on deep forest-teal.
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function u32(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}
function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([u32(data.length), input, u32(crc32(input))]);
}

function insideRoundedRect(x, y, x0, y0, w, h, r) {
  const cx = Math.max(x0 + r, Math.min(x, x0 + w - r));
  const cy = Math.max(y0 + r, Math.min(y, y0 + h - r));
  const dx = x - cx;
  const dy = y - cy;
  return dx * dx + dy * dy <= r * r;
}

mkdirSync('icons', { recursive: true });
const bars = [0.22, 0.44, 0.68, 0.50, 0.78, 0.58, 0.36];

for (const n of [180, 192, 512]) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const nx = (x + 0.5) / n;
      const ny = (y + 0.5) / n;
      // Subtle darker outer vignette for depth.
      let color = 0x2f5d50;
      const dx = Math.abs(nx - 0.5);
      const dy = Math.abs(ny - 0.5);
      if (dx * dx + dy * dy > 0.24) color = 0x285146;

      // Left & right subtle trim brackets
      const bracketY = ny > 0.24 && ny < 0.76;
      const leftBar = bracketY && nx > 0.145 && nx < 0.178;
      const rightBar = bracketY && nx > 0.822 && nx < 0.855;
      const topHookL = ny > 0.24 && ny < 0.275 && nx > 0.145 && nx < 0.23;
      const botHookL = ny > 0.725 && ny < 0.76 && nx > 0.145 && nx < 0.23;
      const topHookR = ny > 0.24 && ny < 0.275 && nx > 0.77 && nx < 0.855;
      const botHookR = ny > 0.725 && ny < 0.76 && nx > 0.77 && nx < 0.855;
      if (leftBar || rightBar || topHookL || botHookL || topHookR || botHookR) {
        color = 0x99bfb2;
      }

      // 7 rounded vertical waveform bars centered between brackets
      const span = 0.54;
      const startX = 0.5 - span / 2;
      const step = span / (bars.length - 1);
      const barW = 0.044;
      for (let i = 0; i < bars.length; i++) {
        const cx = startX + i * step;
        const bh = bars[i] * 0.48;
        if (insideRoundedRect(nx, ny, cx - barW / 2, 0.5 - bh / 2, barW, bh, barW / 2)) {
          color = 0xf5f3ec;
          break;
        }
      }

      data.writeUIntBE(color, y * (n * 3 + 1) + 1 + x * 3, 3);
    }
  }
  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([u32(n), u32(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync('icons/app-' + n + '.png', png);
}
console.log('Generated Ring Cut icons: 180, 192, 512');
