// Renders responsive USGS-style DC topo poster images (AVIF + WebP at 800, 1600, 2600 px wide)
// to public/images/ and writes exact Mercator bounds metadata to src/data/dc-topo-bounds.json.
// Data source: AWS Terrain Tiles (terrarium encoding).
// Usage: node scripts/generate-topo.mjs [x,y ...]   (optional fractional points to print spot heights for)
import { PNG } from 'pngjs';
import sharp from 'sharp';
import { writeFileSync } from 'node:fs';

const Z = 12;
const CENTER = { lat: 38.9072, lon: -77.0369 };
const LON_SPAN = 0.9; // degrees
const ASPECT = 16 / 9;
const WIDTHS = [800, 1600, 2600];

const n = 2 ** Z;
const tx = (lon) => ((lon + 180) / 360) * n;
const ty = (lat) => {
  const r = (lat * Math.PI) / 180;
  return ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n;
};
const latFromTy = (y) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n))) * 180) / Math.PI;

const west = CENTER.lon - LON_SPAN / 2;
const east = CENTER.lon + LON_SPAN / 2;
const x0 = tx(west);
const x1 = tx(east);
const wTiles = x1 - x0;
const hTiles = wTiles / ASPECT;
const yc = ty(CENTER.lat);
const y0 = yc - hTiles / 2;
const y1 = yc + hTiles / 2;
const north = latFromTy(y0);
const south = latFromTy(y1);
const X0 = Math.floor(x0);
const X1 = Math.floor(x1);
const Y0 = Math.floor(y0);
const Y1 = Math.floor(y1);

const tiles = {};
const jobs = [];
for (let x = X0; x <= X1; x++)
  for (let y = Y0; y <= Y1; y++)
    jobs.push(
      fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${Z}/${x}/${y}.png`)
        .then((r) => {
          if (!r.ok) throw new Error(`HTTP ${r.status} for ${Z}/${x}/${y}`);
          return r.arrayBuffer();
        })
        .then((b) => (tiles[`${x},${y}`] = PNG.sync.read(Buffer.from(b)))),
    );
await Promise.all(jobs);

const W = Math.round(wTiles * 256);
const H = Math.round(hTiles * 256);
const px0 = Math.round((x0 - X0) * 256);
const py0 = Math.round((y0 - Y0) * 256);
let h = new Float32Array(W * H);
for (let j = 0; j < H; j++)
  for (let i = 0; i < W; i++) {
    const gx = px0 + i;
    const gy = py0 + j;
    const t = tiles[`${X0 + (gx >> 8)},${Y0 + (gy >> 8)}`];
    const k = ((gy & 255) * 256 + (gx & 255)) * 4;
    h[j * W + i] = t.data[k] * 256 + t.data[k + 1] + t.data[k + 2] / 256 - 32768;
  }

// box blur to remove quantization noise
function blur(src, r) {
  const out = new Float32Array(src.length);
  const tmp = new Float32Array(src.length);
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      let s = 0;
      let c = 0;
      for (let d = -r; d <= r; d++) {
        const x = i + d;
        if (x >= 0 && x < W) {
          s += src[j * W + x];
          c++;
        }
      }
      tmp[j * W + i] = s / c;
    }
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      let s = 0;
      let c = 0;
      for (let d = -r; d <= r; d++) {
        const y = j + d;
        if (y >= 0 && y < H) {
          s += tmp[y * W + i];
          c++;
        }
      }
      out[j * W + i] = s / c;
    }
  return out;
}
h = blur(blur(h, 2), 2);

const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
const WATER = hex('#a9d3e8');
const PAPER = hex('#f8f5ea');
const WOODS = hex('#cfe3b4'); // faint woodland green, driven by slope
const raw = Buffer.allocUnsafe(W * H * 4);
const MINOR = 10;
const INDEX = 50;
const at = (i, j) => h[Math.min(H - 1, Math.max(0, j)) * W + Math.min(W - 1, Math.max(0, i))];

for (let j = 0; j < H; j++)
  for (let i = 0; i < W; i++) {
    const m = h[j * W + i];
    let col;
    if (m <= 0.8) {
      col = [...WATER];
    } else {
      const gx = (at(i + 1, j) - at(i - 1, j)) / 2;
      const gy = (at(i, j + 1) - at(i, j - 1)) / 2;
      const g = Math.max(Math.hypot(gx, gy), 0.02);
      // USGS-style: paper base, soft green where terrain is steep/rough (stand-in for woodland)
      const wood = Math.max(0, Math.min(1, (g - 0.35) / 0.9)) * 0.75;
      col = PAPER.map((v, k) => v * (1 - wood) + WOODS[k] * wood);
      // very faint hillshade, light from NW
      const sh = Math.max(-0.5, Math.min(0.5, (-gx - gy) * 0.05));
      col = col.map((v) => v * (1 + sh * 0.12));
      // contours: distance in px to nearest contour = frac / |grad|
      for (const [step, wpx, rgb, a] of [
        [MINOR, 0.5, [150, 100, 55], 0.55],
        [INDEX, 0.9, [128, 82, 42], 0.9],
      ]) {
        const f = m / step;
        const d = (Math.abs(f - Math.round(f)) * step) / g;
        const cov = Math.max(0, Math.min(1, wpx + 0.5 - d)) * a;
        col = col.map((v, k) => v * (1 - cov) + rgb[k] * cov);
      }
    }
    const k = (j * W + i) * 4;
    raw[k] = Math.max(0, Math.min(255, Math.round(col[0])));
    raw[k + 1] = Math.max(0, Math.min(255, Math.round(col[1])));
    raw[k + 2] = Math.max(0, Math.min(255, Math.round(col[2])));
    raw[k + 3] = 255;
  }

const base = sharp(raw, { raw: { width: W, height: H, channels: 4 } });

const round6 = (v) => Number(v.toFixed(6));
const meta = {
  center: [CENTER.lon, CENTER.lat],
  lonSpan: LON_SPAN,
  aspect: round6(ASPECT),
  widthFrac: round6(wTiles / n),
  heightFrac: round6(hTiles / n),
  bounds: [
    [round6(west), round6(south)],
    [round6(east), round6(north)],
  ],
  maxBounds: [
    [round6(CENTER.lon - 0.95), round6(CENTER.lat - 0.6)],
    [round6(CENTER.lon + 0.95), round6(CENTER.lat + 0.6)],
  ],
};
writeFileSync('src/data/dc-topo-bounds.json', JSON.stringify(meta, null, 2) + '\n');
console.log('wrote src/data/dc-topo-bounds.json', JSON.stringify(meta));

for (const width of WIDTHS) {
  const height = Math.round(width / ASPECT);
  const resized = base.clone().resize(width, height, { kernel: sharp.kernel.lanczos3 });

  const avifPath = `public/images/dc-topo-${width}.avif`;
  const webpPath = `public/images/dc-topo-${width}.webp`;

  const [avifInfo, webpInfo] = await Promise.all([
    resized.clone().avif({ quality: 52, effort: 5 }).toFile(avifPath),
    resized.clone().webp({ quality: 72, effort: 5 }).toFile(webpPath),
  ]);
  console.log(
    `wrote ${avifPath} (${Math.round(avifInfo.size / 1024)} KB) and ${webpPath} (${Math.round(webpInfo.size / 1024)} KB)`,
  );
}

for (const p of process.argv.slice(2)) {
  const [fx, fy] = p.split(',').map(Number);
  console.log(
    p,
    Math.round(h[Math.round(fy * (H - 1)) * W + Math.round(fx * (W - 1))] * 3.28084),
    'ft',
  );
}
