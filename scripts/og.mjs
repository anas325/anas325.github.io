// Generates public/og.png (1200x630) from an SVG template using sharp
// (installed with Astro). Re-run with `npm run og` after changing the text.
// Uses system fonts for rasterising; tweak the font-family list if needed.
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';

const out = fileURLToPath(new URL('../public/og.png', import.meta.url));
const nodes = ['Sources', 'Kafka', 'Spark', 'Lake', 'Models', 'Dashboard'];
const x0 = 80, w = 150, gap = 24, y = 430;

const boxes = nodes
  .map((n, i) => {
    const x = x0 + i * (w + gap);
    const edge = i < nodes.length - 1
      ? `<line x1="${x + w}" y1="${y + 28}" x2="${x + w + gap}" y2="${y + 28}" stroke="#353d49" stroke-width="2"/>
         <circle cx="${x + w + gap / 2}" cy="${y + 28}" r="3.5" fill="#2dd4bf"/>`
      : '';
    return `<rect x="${x}" y="${y}" width="${w}" height="56" rx="10" fill="#171b21" stroke="${i === 3 ? '#2dd4bf' : '#353d49'}"/>
      <text x="${x + 18}" y="${y + 35}" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="20" font-weight="600" fill="#e7e9ec">${n}</text>${edge}`;
  })
  .join('');

const grid = Array.from({ length: 50 }, (_, i) => `<line x1="${i * 24}" y1="0" x2="${i * 24}" y2="630" stroke="#ffffff" stroke-opacity="0.03"/>`).join('')
  + Array.from({ length: 27 }, (_, i) => `<line x1="0" y1="${i * 24}" x2="1200" y2="${i * 24}" stroke="#ffffff" stroke-opacity="0.03"/>`).join('');

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#0b0d10"/>
  ${grid}
  <text x="80" y="120" font-family="JetBrains Mono, Consolas, monospace" font-size="22" letter-spacing="3" fill="#7d8794">DATA &amp; AI ENGINEERING · CASABLANCA</text>
  <text x="80" y="215" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="92" font-weight="700" letter-spacing="-3" fill="#e7e9ec">Anas Wardi</text>
  <text x="80" y="290" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="36" fill="#9aa4b1">Streaming pipelines and LLM systems</text>
  <rect x="80" y="330" width="64" height="4" fill="#2dd4bf"/>
  ${boxes}
  <text x="80" y="560" font-family="JetBrains Mono, Consolas, monospace" font-size="20" fill="#7d8794">anas325.github.io</text>
</svg>`;

await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toFile(out);
console.log('Wrote', out);
