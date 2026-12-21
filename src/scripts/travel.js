// Data is passed from the page via window.__travel (set by is:inline define:vars)
// MapLibre is loaded dynamically; initMap() runs on its onload event.

const PIN_COLORS = {
  visited: '#7a251e',
  lived:   '#12508a',
  want:    '#966437',
  family:  '#3b6e3f',
  work:    '#6b4c8a',
  parks:   '#2e6132',
};

const TRAIL_COLORS = {
  hike: '#2e6132',
  run:  '#7a251e',
};

function pinColor(type) {
  return PIN_COLORS[type] || PIN_COLORS.visited;
}

function trailColor(type) {
  return TRAIL_COLORS[type] || TRAIL_COLORS.hike;
}

function trailLegendSvg(color) {
  return '<svg viewBox="0 0 22 8" xmlns="http://www.w3.org/2000/svg" width="22" height="8" aria-hidden="true">'
    + '<line x1="1" y1="4" x2="21" y2="4" stroke="' + color + '" stroke-width="2.5" stroke-dasharray="0 4" stroke-linecap="round"/>'
    + '</svg>';
}

function pinLegendSvg(color) {
  return '<svg viewBox="0 0 14 22" xmlns="http://www.w3.org/2000/svg" width="14" height="20" aria-hidden="true">'
    + '<circle cx="7" cy="7" r="6" fill="' + color + '" stroke="#1d2b1f" stroke-width="1.2"/>'
    + '<circle cx="7" cy="7" r="2.2" fill="#faf6e8" opacity="0.85"/>'
    + '<line x1="7" y1="13" x2="7" y2="21" stroke="#1d2b1f" stroke-width="1.5" stroke-linecap="round"/>'
    + '</svg>';
}

function svgToImage(svg) {
  return new Promise(function (resolve, reject) {
    const img = new Image();
    img.onload = function () { resolve(img); };
    img.onerror = reject;
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  });
}

function pinSvg(color) {
  return '<svg viewBox="0 0 18 30" xmlns="http://www.w3.org/2000/svg" width="36" height="60">'
    + '<circle cx="9" cy="9" r="7.5" fill="' + color + '" stroke="#1d2b1f" stroke-width="1.5"/>'
    + '<circle cx="9" cy="9" r="2.6" fill="#faf6e8" opacity="0.9"/>'
    + '<line x1="9" y1="16.5" x2="9" y2="29" stroke="#1d2b1f" stroke-width="2" stroke-linecap="round"/>'
    + '</svg>';
}

function passportStampSvg(color) {
  return '<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" width="48" height="48">'
    + '<circle cx="12" cy="12" r="10.5" fill="#faf6e8" fill-opacity="0.88" stroke="' + color + '" stroke-width="2"/>'
    + '<g transform="rotate(-25, 12, 12)">'
    + '<line x1="4" y1="10" x2="20" y2="10" stroke="' + color + '" stroke-width="1.5" stroke-linecap="round"/>'
    + '<line x1="3.5" y1="12" x2="20.5" y2="12" stroke="' + color + '" stroke-width="1.5" stroke-linecap="round"/>'
    + '<line x1="4" y1="14" x2="20" y2="14" stroke="' + color + '" stroke-width="1.5" stroke-linecap="round"/>'
    + '</g>'
    + '</svg>';
}

function passportStampLegendSvg(color) {
  return '<svg viewBox="0 0 16 16" xmlns="http://www.w3.org/2000/svg" width="16" height="16" aria-hidden="true">'
    + '<circle cx="8" cy="8" r="7" fill="none" stroke="' + color + '" stroke-width="1.5"/>'
    + '<g transform="rotate(-25, 8, 8)">'
    + '<line x1="2.5" y1="7" x2="13.5" y2="7" stroke="' + color + '" stroke-width="1.2" stroke-linecap="round"/>'
    + '<line x1="2" y1="8.5" x2="14" y2="8.5" stroke="' + color + '" stroke-width="1.2" stroke-linecap="round"/>'
    + '<line x1="2.5" y1="10" x2="13.5" y2="10" stroke="' + color + '" stroke-width="1.2" stroke-linecap="round"/>'
    + '</g>'
    + '</svg>';
}

const TOPO_STYLE = {
  version: 8,
  sources: {
    openmaptiles: {
      type: 'vector',
      url: 'https://tiles.openfreemap.org/planet',
    },
    dem: {
      type: 'raster-dem',
      tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
      tileSize: 256,
      encoding: 'terrarium',
      maxzoom: 15,
    },
  },
  layers: [
    {
      id: 'background',
      type: 'background',
      paint: { 'background-color': '#f8f5ea' },
    },
    {
      id: 'landcover-wood',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'landcover',
      filter: ['in', 'class', 'wood', 'grass'],
      paint: {
        'fill-color': '#cfe3b4',
        'fill-opacity': 0.5,
      },
    },
    {
      id: 'park',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'park',
      paint: {
        'fill-color': '#cfe3b4',
        'fill-opacity': 0.4,
      },
    },
    {
      id: 'hillshade',
      type: 'hillshade',
      source: 'dem',
      paint: {
        'hillshade-illumination-direction': 335,
        'hillshade-exaggeration': 0.22,
        'hillshade-shadow-color': '#966437',
        'hillshade-highlight-color': '#faf6e8',
        'hillshade-accent-color': '#80522a',
      },
    },
    {
      id: 'water',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'water',
      paint: { 'fill-color': '#a9d3e8' },
    },
    {
      id: 'waterway',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'waterway',
      minzoom: 6,
      paint: { 'line-color': '#7ab3d1', 'line-width': 1 },
    },
    {
      id: 'boundary-country',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'boundary',
      filter: ['all', ['==', 'admin_level', 2], ['!=', 'maritime', 1]],
      paint: {
        'line-color': '#1d2b1f',
        'line-opacity': 0.65,
        'line-width': ['interpolate', ['linear'], ['zoom'], 0, 0.8, 4, 1.4, 8, 2.2],
      },
    },
    {
      id: 'boundary-state',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'boundary',
      filter: ['all', ['==', 'admin_level', 4], ['!=', 'maritime', 1]],
      minzoom: 4,
      paint: {
        'line-color': '#80522a',
        'line-opacity': 0.55,
        'line-width': 0.9,
        'line-dasharray': [4, 3],
      },
    },
    {
      id: 'road-highway',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      minzoom: 6,
      filter: ['==', 'class', 'motorway'],
      paint: {
        'line-color': '#966437',
        'line-opacity': 0.28,
        'line-width': ['interpolate', ['linear'], ['zoom'], 6, 0.5, 10, 1.4],
      },
    },
    {
      id: 'road-major',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      minzoom: 8,
      filter: ['in', 'class', 'primary', 'secondary'],
      paint: {
        'line-color': '#966437',
        'line-opacity': 0.2,
        'line-width': ['interpolate', ['linear'], ['zoom'], 8, 0.4, 10, 1],
      },
    },
  ],
};

function initMap() {
  const { locations, trails } = window.__travel;

  const map = new maplibregl.Map({
    container: 'map',
    style: TOPO_STYLE,
    center: [-90, 37],
    zoom: 3.5,
    attributionControl: false,
  });

  map.addControl(
    new maplibregl.NavigationControl({ showCompass: false }),
    'bottom-right'
  );

  map.addControl(
    new maplibregl.AttributionControl({ compact: true }),
    'bottom-left'
  );

  const panel     = document.getElementById('info-panel');
  const nameEl    = document.getElementById('info-name');
  const dateEl    = document.getElementById('info-date');
  const captionEl = document.getElementById('info-caption');
  const closeBtn  = document.getElementById('info-close');

  function showInfo(name, date, caption, accentColor) {
    nameEl.textContent = name;
    dateEl.textContent = date ? 'first visited ' + date : '';
    dateEl.style.display = date ? 'block' : 'none';
    captionEl.textContent = caption || '';
    captionEl.style.display = caption ? 'block' : 'none';
    panel.style.borderLeftColor = accentColor;
    panel.classList.remove('hidden');
  }

  function hideInfo() {
    panel.classList.add('hidden');
  }

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !panel.classList.contains('hidden')) {
      hideInfo();
    }
  });

  var hiddenPinTypes = new Set();
  var hiddenTrailTypes = new Set();
  var suppressMapClick = false;

  function updatePinFilters() {
    var visible = Object.keys(PIN_COLORS).filter(function (t) { return !hiddenPinTypes.has(t); });
    if (map.getLayer('pins-layer')) {
      var pinVisible = visible.filter(function (t) { return t !== 'parks'; });
      map.setFilter('pins-layer', pinVisible.length === 0
        ? ['==', '1', '2']
        : ['in', ['get', 'type'], ['literal', pinVisible]]);
    }
    if (map.getLayer('parks-layer')) {
      var showParks = visible.indexOf('parks') !== -1;
      map.setLayoutProperty('parks-layer', 'visibility', showParks ? 'visible' : 'none');
    }
  }

  function updateTrailFilter() {
    if (!map.getLayer('trails-line')) return;
    var visible = Object.keys(TRAIL_COLORS).filter(function (t) { return !hiddenTrailTypes.has(t); });
    var filter = visible.length === 0
      ? ['==', '1', '2']
      : ['in', ['get', 'type'], ['literal', visible]];
    map.setFilter('trails-line', filter);
    map.setFilter('trails-underline', filter);
  }

  map.on('load', function () {
    // Load WebGL symbol icons (2x retina) for smooth zero-lag panning/zooming
    var pinTypesPresent = [...new Set(locations.map(function (l) { return l.type || 'visited'; }))];
    var imagePromises = pinTypesPresent.map(function (type) {
      var color = pinColor(type);
      var svg = type === 'parks' ? passportStampSvg(color) : pinSvg(color);
      var id = 'marker-' + type;
      return svgToImage(svg).then(function (img) {
        if (!map.hasImage(id)) {
          map.addImage(id, img, { pixelRatio: 2 });
        }
      });
    });

    if (trails.length > 0) {
      map.addSource('trails', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });

      map.addLayer({
        id: 'trails-underline',
        type: 'line',
        source: 'trails',
        layout: { 'line-cap': 'butt' },
        paint: { 'line-color': '#f8f5ea', 'line-width': 8 },
      });

      map.addLayer({
        id: 'trails-line',
        type: 'line',
        source: 'trails',
        layout: { 'line-cap': 'round' },
        paint: {
          'line-color': ['get', 'color'],
          'line-width': 4,
          'line-dasharray': [0, 1.4],
        },
      });

      map.on('click', 'trails-line', function (e) {
        suppressMapClick = true;
        const props = e.features[0].properties;
        showInfo(props.name, props.date, props.caption, props.color);
      });

      ['trails-line', 'trails-underline'].forEach(function (id) {
        map.on('mouseenter', id, function () { map.getCanvas().style.cursor = 'pointer'; });
        map.on('mouseleave', id, function () { map.getCanvas().style.cursor = ''; });
      });

      Promise.all(
        trails.map(function (t) {
          return fetch('/trails/' + t.file)
            .then(function (r) {
              if (!r.ok) throw new Error('Failed to load trail: ' + t.file);
              return r.json();
            })
            .then(function (geojson) {
              const type = t.type || 'hike';
              const color = t.color || trailColor(type);
              const geometry = geojson.features ? geojson.features[0].geometry : geojson.geometry;
              return {
                type: 'Feature',
                properties: { name: t.name, color, type, date: t.date || '', caption: t.caption || '' },
                geometry,
              };
            })
            .catch(function (err) {
              console.warn(err);
              return null;
            });
        })
      ).then(function (results) {
        map.getSource('trails').setData({
          type: 'FeatureCollection',
          features: results.filter(Boolean),
        });
      });
    }

    var pinFeatures = [];
    var parkFeatures = [];
    locations.forEach(function (loc) {
      var type = loc.type || 'visited';
      var feature = {
        type: 'Feature',
        properties: {
          name: loc.name,
          type: type,
          color: pinColor(type),
          icon: 'marker-' + type,
          date: loc.date || '',
          caption: loc.caption || '',
        },
        geometry: {
          type: 'Point',
          coordinates: [loc.lng, loc.lat],
        },
      };
      if (type === 'parks') parkFeatures.push(feature);
      else pinFeatures.push(feature);
    });

    Promise.all(imagePromises).then(function () {
      if (parkFeatures.length > 0) {
        map.addSource('parks', {
          type: 'geojson',
          data: { type: 'FeatureCollection', features: parkFeatures },
        });
        map.addLayer({
          id: 'parks-layer',
          type: 'symbol',
          source: 'parks',
          layout: {
            'icon-image': ['get', 'icon'],
            'icon-anchor': 'center',
            'icon-allow-overlap': true,
            'icon-ignore-placement': true,
          },
        });
      }

      if (pinFeatures.length > 0) {
        map.addSource('pins', {
          type: 'geojson',
          data: { type: 'FeatureCollection', features: pinFeatures },
        });
        map.addLayer({
          id: 'pins-layer',
          type: 'symbol',
          source: 'pins',
          layout: {
            'icon-image': ['get', 'icon'],
            'icon-anchor': 'bottom',
            'icon-allow-overlap': true,
            'icon-ignore-placement': true,
          },
        });
      }

      ['parks-layer', 'pins-layer'].forEach(function (layerId) {
        if (!map.getLayer(layerId)) return;
        map.on('click', layerId, function (e) {
          suppressMapClick = true;
          var props = e.features[0].properties;
          showInfo(props.name, props.date, props.caption, props.color);
        });
        map.on('mouseenter', layerId, function () { map.getCanvas().style.cursor = 'pointer'; });
        map.on('mouseleave', layerId, function () { map.getCanvas().style.cursor = ''; });
      });

      updatePinFilters();
    });
  });

  map.on('click', function () {
    if (suppressMapClick) {
      suppressMapClick = false;
      return;
    }
    hideInfo();
  });
  closeBtn.addEventListener('click', hideInfo);

  // Build legend from types present in data
  var usedPinTypes   = [...new Set(locations.map(function (l) { return l.type || 'visited'; }))];
  var usedTrailTypes = [...new Set(trails.map(function (t) { return t.type || 'hike'; }))];
  var order      = Object.keys(PIN_COLORS);
  var trailOrder = Object.keys(TRAIL_COLORS);

  if (usedPinTypes.length > 1 || usedTrailTypes.length > 0) {
    var legend = document.getElementById('legend');
    var list = document.createElement('div');
    list.className = 'legend-list';

    if (usedPinTypes.length > 1) {
      usedPinTypes.sort(function (a, b) { return order.indexOf(a) - order.indexOf(b); });
      usedPinTypes.forEach(function (type) {
        var color = pinColor(type);
        var labelText = type === 'visited' ? 'visits' : type === 'parks' ? 'national parks' : type;
        var svg = type === 'parks' ? passportStampLegendSvg(color) : pinLegendSvg(color);
        var row = document.createElement('label');
        row.className = 'legend-row';
        var cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = true;
        cb.style.accentColor = color;
        cb.addEventListener('change', function () {
          if (cb.checked) hiddenPinTypes.delete(type);
          else hiddenPinTypes.add(type);
          updatePinFilters();
        });
        var icon = document.createElement('span');
        icon.className = 'legend-icon';
        icon.innerHTML = svg;
        var text = document.createElement('span');
        text.textContent = labelText;
        row.append(cb, icon, text);
        list.appendChild(row);
      });
    }

    usedTrailTypes.sort(function (a, b) { return trailOrder.indexOf(a) - trailOrder.indexOf(b); });
    usedTrailTypes.forEach(function (type) {
      var color = trailColor(type);
      var row = document.createElement('label');
      row.className = 'legend-row';
      var cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = true;
      cb.style.accentColor = color;
      cb.addEventListener('change', function () {
        if (cb.checked) hiddenTrailTypes.delete(type);
        else hiddenTrailTypes.add(type);
        updateTrailFilter();
      });
      var icon = document.createElement('span');
      icon.className = 'legend-icon';
      icon.innerHTML = trailLegendSvg(color);
      var text = document.createElement('span');
      text.textContent = type + 's';
      row.append(cb, icon, text);
      list.appendChild(row);
    });

    legend.appendChild(list);
    legend.classList.remove('hidden');
  }
}

const script = document.createElement('script');
script.src = 'https://cdn.jsdelivr.net/npm/maplibre-gl@4/dist/maplibre-gl.min.js';
script.onload = initMap;
document.head.appendChild(script);
