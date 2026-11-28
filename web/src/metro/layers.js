import { featureCollection } from './network.js';

export const mapLayers = {
  routes: 'metro-routes',
  station: 'metro-stations',
  interchange: 'metro-interchange',
  majorLabels: 'metro-major-labels',
  localLabels: 'metro-local-labels',
  stationFocus: 'metro-station-focus',
  trainFocus: 'metro-train-focus',
  trains: 'metro-trains',
};

const stationInk = '#15252c';
const stationWhite = '#f3f6ef';
const sourceIds = { routes: 'routes', stations: 'stations', trains: 'trains' };
const noSelection = ['==', ['get', 'id'], ''];

function addTrainSprite(map, id, color) {
  const canvas = document.createElement('canvas');
  canvas.width = 48;
  canvas.height = 72;
  const context = canvas.getContext('2d');
  context.scale(2, 2);
  context.beginPath();
  context.moveTo(12, 2.5);
  context.bezierCurveTo(17, 2.5, 20, 7, 20, 12);
  context.lineTo(20, 27);
  context.quadraticCurveTo(20, 32, 15, 32);
  context.lineTo(9, 32);
  context.quadraticCurveTo(4, 32, 4, 27);
  context.lineTo(4, 12);
  context.bezierCurveTo(4, 7, 7, 2.5, 12, 2.5);
  context.closePath();
  context.strokeStyle = stationInk;
  context.lineWidth = 6;
  context.stroke();
  context.fillStyle = color;
  context.fill();
  context.strokeStyle = stationWhite;
  context.lineWidth = 2;
  context.stroke();

  context.beginPath();
  context.roundRect(7, 11, 10, 6, 2);
  context.fillStyle = stationInk;
  context.fill();
  context.beginPath();
  context.moveTo(9, 9);
  context.lineTo(12, 6);
  context.lineTo(15, 9);
  context.strokeStyle = stationWhite;
  context.lineWidth = 1.5;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.stroke();
  context.fillStyle = stationWhite;
  context.fillRect(8, 25, 8, 1.5);
  map.addImage(`train-${id}`, context.getImageData(0, 0, canvas.width, canvas.height), { pixelRatio: 2 });
}

export function addMetroLayers(map, network) {
  for (const layer of map.getStyle().layers) {
    if (layer.type === 'symbol' && /road-label|poi-label|transit-label|airport-label/.test(layer.id)) {
      map.setLayoutProperty(layer.id, 'visibility', 'none');
    }
  }
  map.addSource(sourceIds.routes, { type: 'geojson', data: network.routeGeoJson });
  map.addSource(sourceIds.stations, { type: 'geojson', data: network.stationGeoJson });
  map.addSource(sourceIds.trains, { type: 'geojson', data: featureCollection([]) });
  for (const route of network.routes) addTrainSprite(map, route.id, route.color);

  const routeLayout = { 'line-join': 'round', 'line-cap': 'round' };
  map.addLayer({
    id: 'metro-track-outline', type: 'line', source: sourceIds.routes, layout: routeLayout,
    paint: { 'line-color': stationInk, 'line-width': ['interpolate', ['linear'], ['zoom'], 9, 6, 15, 11] },
  });
  map.addLayer({
    id: mapLayers.routes, type: 'line', source: sourceIds.routes, layout: routeLayout,
    paint: {
      'line-color': ['get', 'color'],
      'line-width': ['interpolate', ['linear'], ['zoom'], 9, 3, 15, 6],
    },
  });
  map.addLayer({
    id: mapLayers.stationFocus, type: 'circle', source: sourceIds.stations, filter: noSelection,
    paint: { 'circle-radius': 13, 'circle-color': stationInk, 'circle-stroke-width': 2, 'circle-stroke-color': '#f2cc81' },
  });
  map.addLayer({
    id: mapLayers.interchange, type: 'circle', source: sourceIds.stations,
    filter: ['==', ['get', 'interchange'], true],
    paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 9, 6.5, 15, 9.5],
      'circle-color': stationInk, 'circle-stroke-color': stationWhite, 'circle-stroke-width': 1.5,
    },
  });
  map.addLayer({
    id: mapLayers.station, type: 'circle', source: sourceIds.stations,
    paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 9, 2.3, 15, 4],
      'circle-color': stationInk, 'circle-stroke-color': stationWhite, 'circle-stroke-width': 1.4,
    },
  });
  for (const [id, major, minzoom] of [[mapLayers.majorLabels, true, 9], [mapLayers.localLabels, false, 12.7]]) {
    map.addLayer({
      id, type: 'symbol', source: sourceIds.stations, minzoom,
      filter: ['==', ['get', 'major'], major],
      layout: {
        'text-field': ['get', 'name'],
        'text-font': ['DIN Pro Medium', 'Arial Unicode MS Regular'],
        'text-size': major ? 12 : 11,
        'text-variable-anchor': ['top', 'bottom', 'right', 'left'],
        'text-radial-offset': major ? 0.9 : 0.7,
        'text-max-width': 12,
      },
      paint: { 'text-color': stationWhite, 'text-halo-color': stationInk, 'text-halo-width': 1.5 },
    });
  }
  map.addLayer({
    id: mapLayers.trainFocus, type: 'circle', source: sourceIds.trains, filter: noSelection,
    paint: {
      'circle-radius': 16, 'circle-color': stationInk, 'circle-opacity': 0.86,
      'circle-stroke-width': 2, 'circle-stroke-color': '#f2cc81',
    },
  });
  map.addLayer({
    id: mapLayers.trains, type: 'symbol', source: sourceIds.trains,
    layout: {
      'icon-image': ['image', ['concat', 'train-', ['get', 'routeId']]],
      'icon-rotate': ['get', 'bearing'],
      'icon-rotation-alignment': 'map',
      'icon-size': ['interpolate', ['linear'], ['zoom'], 9, 0.46, 12, 0.7, 15, 1.06],
      'icon-allow-overlap': true,
      'icon-ignore-placement': true,
    },
  });
}

export function updateMetroFocus(map, routeId, selection) {
  const routeOpacity = routeId ? ['case', ['==', ['get', 'routeId'], routeId], 1, 0.23] : 1;
  const stationOpacity = routeId ? ['case', ['in', routeId, ['get', 'routeIds']], 1, 0.27] : 1;
  map.setPaintProperty(mapLayers.routes, 'line-opacity', routeOpacity);
  map.setPaintProperty(mapLayers.trains, 'icon-opacity', routeOpacity);
  for (const layer of [mapLayers.interchange, mapLayers.station]) {
    map.setPaintProperty(layer, 'circle-opacity', stationOpacity);
    map.setPaintProperty(layer, 'circle-stroke-opacity', stationOpacity);
  }
  for (const layer of [mapLayers.majorLabels, mapLayers.localLabels]) {
    map.setPaintProperty(layer, 'text-opacity', stationOpacity);
  }
  map.setFilter(mapLayers.stationFocus, selection?.kind === 'station'
    ? ['==', ['get', 'id'], selection.id] : noSelection);
  map.setFilter(mapLayers.trainFocus, selection?.kind === 'train'
    ? ['==', ['get', 'id'], selection.id] : noSelection);
}

export function updateTrains(map, trains) {
  map.getSource(sourceIds.trains).setData(trains);
}
