import * as maplibregl from 'maplibre-gl';
import maplibreCssUrl from 'maplibre-gl/dist/maplibre-gl.css?url';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import mlcontour from 'maplibre-contour';
import meta from '../data/dc-topo-bounds.json';

maplibregl.setWorkerUrl(workerUrl);

function ensureMaplibreCss() {
  if (document.querySelector('link[data-maplibre-css]')) return Promise.resolve();
  return new Promise((resolve) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = maplibreCssUrl;
    link.dataset.maplibreCss = '';
    link.addEventListener('load', () => resolve(), { once: true });
    link.addEventListener('error', () => resolve(), { once: true });
    document.head.appendChild(link);
  });
}

function getCoverZoom(container) {
  const rect = container.getBoundingClientRect();
  const width = Math.max(rect.width, 1);
  const height = Math.max(rect.height, 1);
  const widthZoom = Math.log2(width / 512 / meta.widthFrac);
  const heightZoom = Math.log2(height / 512 / meta.heightFrac);
  return Math.max(widthZoom, heightZoom);
}

const PAPER = [248, 245, 234]; // #f8f5ea
const WOODS = [207, 227, 180]; // #cfe3b4
const WATER = [169, 211, 232]; // #a9d3e8

function boxBlur(src, width, height, r) {
  const tmp = new Float32Array(src.length);
  const out = new Float32Array(src.length);
  for (let j = 0; j < height; j++) {
    for (let i = 0; i < width; i++) {
      let s = 0;
      let c = 0;
      for (let d = -r; d <= r; d++) {
        const x = i + d;
        if (x >= 0 && x < width) {
          s += src[j * width + x];
          c++;
        }
      }
      tmp[j * width + i] = s / c;
    }
  }
  for (let j = 0; j < height; j++) {
    for (let i = 0; i < width; i++) {
      let s = 0;
      let c = 0;
      for (let d = -r; d <= r; d++) {
        const y = j + d;
        if (y >= 0 && y < height) {
          s += tmp[y * width + i];
          c++;
        }
      }
      out[j * width + i] = s / c;
    }
  }
  return out;
}

function registerTopoBaseProtocol(demSource) {
  maplibregl.addProtocol('topo-base', async (params, abortController) => {
    const match = params.url.match(/topo-base:\/\/(\d+)\/(\d+)\/(\d+)/);
    if (!match) {
      throw new Error(`Invalid topo-base URL: ${params.url}`);
    }
    const z = Number(match[1]);
    const x = Number(match[2]);
    const y = Number(match[3]);

    const dem = await demSource.getDemTile(z, x, y, abortController);
    const { width, height } = dem;
    const h = boxBlur(boxBlur(dem.data, width, height, 1), width, height, 1);

    // Keep slope threshold calibrated to z12 (same as scripts/generate-topo.mjs).
    const gradScale = 2 ** (z - 12);

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(width, height);
    const out = img.data;

    const at = (i, j) =>
      h[Math.min(height - 1, Math.max(0, j)) * width + Math.min(width - 1, Math.max(0, i))];

    for (let j = 0; j < height; j++) {
      for (let i = 0; i < width; i++) {
        const m = h[j * width + i];
        let r;
        let gCol;
        let b;
        if (m <= 0.8) {
          r = WATER[0];
          gCol = WATER[1];
          b = WATER[2];
        } else {
          const gx = ((at(i + 1, j) - at(i - 1, j)) / 2) * gradScale;
          const gy = ((at(i, j + 1) - at(i, j - 1)) / 2) * gradScale;
          const g = Math.max(Math.hypot(gx, gy), 0.02);
          const wood = Math.max(0, Math.min(1, (g - 0.35) / 0.9)) * 0.75;
          const sh = Math.max(-0.5, Math.min(0.5, (-gx - gy) * 0.05));
          const shade = 1 + sh * 0.12;
          r = (PAPER[0] * (1 - wood) + WOODS[0] * wood) * shade;
          gCol = (PAPER[1] * (1 - wood) + WOODS[1] * wood) * shade;
          b = (PAPER[2] * (1 - wood) + WOODS[2] * wood) * shade;
        }
        const k = (j * width + i) * 4;
        out[k] = Math.max(0, Math.min(255, r));
        out[k + 1] = Math.max(0, Math.min(255, gCol));
        out[k + 2] = Math.max(0, Math.min(255, b));
        out[k + 3] = 255;
      }
    }

    ctx.putImageData(img, 0, 0);
    const blob = await new Promise((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG encode failed'))), 'image/png'),
    );
    return { data: await blob.arrayBuffer() };
  });
}

const CONTOUR_THRESHOLDS = {
  9: [25, 100],
  10: [10, 50],
  11: [10, 50],
  12: [10, 50],
  13: [10, 50],
  14: [10, 50],
};

function getMinorInterval(zoom) {
  const z = Math.max(9, Math.min(14, Math.floor(zoom)));
  return CONTOUR_THRESHOLDS[z][0];
}

/**
 * Mounts the interactive USGS-style topographic MapLibre GL map.
 * Uses a single AWS Terrain Tiles (terrarium) source via maplibre-contour
 * for client-side contours, woodland green wash, faint hillshade, and water.
 *
 * @param {HTMLElement} container
 * @param {{ onReady?: () => void, onIntervalChange?: (meters: number) => void }} [options]
 * @returns {Promise<maplibregl.Map>}
 */
export async function initHomeMap(container, { onReady, onIntervalChange } = {}) {
  await ensureMaplibreCss();
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const demSource = new mlcontour.DemSource({
    url: 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png',
    encoding: 'terrarium',
    maxzoom: 12,
    cacheSize: 100,
    timeoutMs: 10_000,
    worker: true,
  });
  demSource.setupMaplibre(maplibregl);
  registerTopoBaseProtocol(demSource);

  const initialZoom = Math.min(14, Math.max(9, getCoverZoom(container)));

  const map = new maplibregl.Map({
    container,
    center: meta.center,
    zoom: initialZoom,
    minZoom: 9,
    maxZoom: 14,
    maxBounds: meta.maxBounds,
    dragRotate: false,
    pitchWithRotate: false,
    touchPitch: false,
    touchZoomRotate: true,
    cooperativeGestures: true,
    fadeDuration: reducedMotion ? 0 : 150,
    attributionControl: false,
    style: {
      version: 8,
      sources: {
        'topo-base': {
          type: 'raster',
          tiles: ['topo-base://{z}/{x}/{y}'],
          tileSize: 256,
          maxzoom: 12,
        },
        contours: {
          type: 'vector',
          tiles: [
            demSource.contourProtocolUrl({
              thresholds: CONTOUR_THRESHOLDS,
              elevationKey: 'ele',
              levelKey: 'level',
              contourLayer: 'contours',
              multiplier: 1,
            }),
          ],
          maxzoom: 14,
        },
      },
      layers: [
        {
          id: 'paper',
          type: 'background',
          paint: {
            'background-color': '#f8f5ea',
          },
        },
        {
          id: 'topo-base',
          type: 'raster',
          source: 'topo-base',
          paint: {
            'raster-fade-duration': reducedMotion ? 0 : 150,
          },
        },
        {
          id: 'contours-minor',
          type: 'line',
          source: 'contours',
          'source-layer': 'contours',
          filter: ['==', ['get', 'level'], 0],
          paint: {
            'line-color': 'rgba(150, 100, 55, 0.55)',
            'line-width': ['interpolate', ['linear'], ['zoom'], 9, 0.4, 12, 0.7, 14, 0.9],
          },
        },
        {
          id: 'contours-index',
          type: 'line',
          source: 'contours',
          'source-layer': 'contours',
          filter: ['==', ['get', 'level'], 1],
          paint: {
            'line-color': 'rgba(128, 82, 42, 0.9)',
            'line-width': ['interpolate', ['linear'], ['zoom'], 9, 0.8, 12, 1.3, 14, 1.6],
          },
        },
      ],
    },
  });

  map.touchZoomRotate.disableRotation();

  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
  map.addControl(
    new maplibregl.AttributionControl({
      compact: true,
      customAttribution:
        'Terrain tiles: <a href="https://github.com/tilezen/joerd" target="_blank" rel="noopener">AWS / Mapzen</a>',
    }),
    'bottom-left',
  );

  let lastInterval = getMinorInterval(map.getZoom());
  const syncInterval = () => {
    const next = getMinorInterval(map.getZoom());
    if (next !== lastInterval) {
      lastInterval = next;
      onIntervalChange?.(next);
    }
  };
  map.on('zoom', syncInterval);

  map.once('idle', () => {
    onIntervalChange?.(lastInterval);
    onReady?.();
  });

  return map;
}
