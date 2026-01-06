export const mapLayers = {
  routes: 'metro-routes',
  station: 'metro-stations',
  interchange: 'metro-interchange',
  majorLabels: 'metro-major-labels',
  localLabels: 'metro-local-labels',
  stationFocus: 'metro-station-focus',
};

const white = '#fffdf8';
const ink = '#1d302d';
const accent = '#23634f';

export function addMetroLayers(map, network) {
  for (const layer of map.getStyle().layers) {
    if (layer.type === 'symbol' && /road-label|poi-label|transit-label|airport-label/.test(layer.id)) {
      map.setLayoutProperty(layer.id, 'visibility', 'none');
    }
  }
  map.addSource('routes', { type: 'geojson', data: network.routeGeoJson });
  map.addSource('stations', { type: 'geojson', data: network.stationGeoJson });

  const routeLayout = { 'line-join': 'round', 'line-cap': 'round' };
  map.addLayer({
    id: 'metro-track-outline', type: 'line', source: 'routes', layout: routeLayout,
    paint: { 'line-color': white, 'line-width': ['interpolate', ['linear'], ['zoom'], 9, 5, 15, 9] },
  });
  map.addLayer({
    id: mapLayers.routes, type: 'line', source: 'routes', layout: routeLayout,
    paint: {
      'line-color': ['get', 'color'],
      'line-width': ['interpolate', ['linear'], ['zoom'], 9, 3, 15, 6],
    },
  });
  map.addLayer({
    id: mapLayers.stationFocus, type: 'circle', source: 'stations',
    filter: ['==', ['get', 'id'], ''],
    paint: {
      'circle-radius': 12, 'circle-color': white,
      'circle-stroke-width': 2, 'circle-stroke-color': accent,
    },
  });
  map.addLayer({
    id: mapLayers.interchange, type: 'circle', source: 'stations',
    filter: ['==', ['get', 'interchange'], true],
    paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 9, 6.5, 15, 9],
      'circle-color': white, 'circle-stroke-color': ink, 'circle-stroke-width': 1.6,
    },
  });
  map.addLayer({
    id: mapLayers.station, type: 'circle', source: 'stations',
    paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 9, 2.4, 15, 4],
      'circle-color': white, 'circle-stroke-color': ink, 'circle-stroke-width': 1.25,
    },
  });
  for (const [id, major, minzoom] of [[mapLayers.majorLabels, true, 9], [mapLayers.localLabels, false, 12.7]]) {
    map.addLayer({
      id, type: 'symbol', source: 'stations', minzoom,
      filter: ['==', ['get', 'major'], major],
      layout: {
        'text-field': ['get', 'name'],
        'text-font': ['DIN Pro Medium', 'Arial Unicode MS Regular'],
        'text-size': major ? 13 : 11,
        'text-variable-anchor': ['top', 'bottom', 'right', 'left'],
        'text-radial-offset': major ? 0.85 : 0.7,
        'text-max-width': 12,
      },
      paint: { 'text-color': ink, 'text-halo-color': white, 'text-halo-width': 1.5 },
    });
  }
}

export function updateMetroFocus(map, routeId, stationId) {
  const routeOpacity = routeId ? ['case', ['==', ['get', 'routeId'], routeId], 1, 0.23] : 1;
  const stationOpacity = routeId
    ? ['case', ['any', ['==', ['get', 'id'], stationId ?? ''], ['in', routeId, ['get', 'routeIds']]], 1, 0.32]
    : 1;
  map.setPaintProperty(mapLayers.routes, 'line-opacity', routeOpacity);
  for (const layer of [mapLayers.interchange, mapLayers.station]) {
    map.setPaintProperty(layer, 'circle-opacity', stationOpacity);
    map.setPaintProperty(layer, 'circle-stroke-opacity', stationOpacity);
  }
  for (const layer of [mapLayers.majorLabels, mapLayers.localLabels]) {
    map.setPaintProperty(layer, 'text-opacity', stationOpacity);
  }
  map.setFilter(mapLayers.stationFocus, ['==', ['get', 'id'], stationId ?? '']);
}
