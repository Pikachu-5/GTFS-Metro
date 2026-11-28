import { useEffect, useRef, useState } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { addMetroLayers, mapLayers, updateMetroFocus, updateTrains } from './layers.js';

const mapboxToken = import.meta.env.VITE_MAPBOX_API_KEY?.trim();
const hitLayers = [mapLayers.trains, mapLayers.station, mapLayers.interchange,
  mapLayers.majorLabels, mapLayers.localLabels];

function fitNetwork(map, stations) {
  const bounds = new mapboxgl.LngLatBounds();
  for (const { coordinates } of stations) bounds.extend(coordinates);
  const compact = map.getContainer().clientWidth < 550;
  map.fitBounds(bounds, {
    padding: compact
      ? { top: 38, bottom: 60, left: 36, right: 36 }
      : { top: 85, bottom: 95, left: 100, right: 100 },
    maxZoom: 12.65,
    duration: 0,
    retainPadding: false,
  });
}

export default function MetroMap({ network, trains, routeId, selection, target, onSelect, dataError }) {
  const container = useRef(null);
  const [map, setMap] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!mapboxToken || !network) return;
    let instance;
    try {
      instance = new mapboxgl.Map({
        container: container.current, accessToken: mapboxToken,
        style: 'mapbox://styles/mapbox/dark-v11',
        center: [78.467, 17.422], zoom: 11.3,
        pitchWithRotate: false,
        customAttribution: 'Contains data provided by Hyderabad Metro Rail Ltd.',
      });
    } catch {
      setError('The map could not start. Check that WebGL is available.');
      return;
    }
    instance.addControl(new mapboxgl.NavigationControl({ showCompass: false }), 'top-right');
    const observer = new ResizeObserver(() => instance.resize());
    observer.observe(container.current);
    instance.on('error', ({ error }) => {
      if (error?.status === 401 || error?.status === 403) {
        setError('Mapbox rejected the request. Check the public token and its allowed URLs.');
      } else {
        console.error('Mapbox error:', error?.message);
      }
    });
    instance.once('load', () => {
      try {
        addMetroLayers(instance, network);
        fitNetwork(instance, network.stations);
        instance.on('mousemove', (event) => {
          instance.getCanvas().style.cursor = instance.queryRenderedFeatures(event.point, {
            layers: hitLayers,
          }).length ? 'pointer' : '';
        });
        instance.on('click', (event) => {
          const [feature] = instance.queryRenderedFeatures(event.point, { layers: hitLayers });
          if (feature) onSelect(feature.layer.id === mapLayers.trains ? 'train' : 'station', feature.properties.id);
        });
        setMap(instance);
      } catch (error) {
        console.error('Metro map error:', error);
        setError('The metro layers could not load. Reload the page to try again.');
      }
    });
    return () => {
      observer.disconnect();
      instance.remove();
    };
  }, [network, onSelect]);

  useEffect(() => {
    if (map) updateTrains(map, trains);
  }, [map, trains]);

  useEffect(() => {
    if (map) updateMetroFocus(map, routeId, selection);
  }, [map, routeId, selection]);

  useEffect(() => {
    if (!map || !target) return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    map.easeTo({
      center: target.coordinates,
      zoom: Math.max(map.getZoom(), target.kind === 'station' ? 13.15 : 12.65),
      duration: reducedMotion ? 0 : 500,
    });
  }, [map, target]);

  const mapError = dataError || (mapboxToken ? error : 'Set VITE_MAPBOX_API_KEY in web/.env.local and restart Vite.');
  return (
    <div className="map-stage">
      <div ref={container} className="map-container" hidden={Boolean(mapError)} />
      {mapError && <p className="map-message" role="alert">{mapError}</p>}
      {!map && !mapError && <p className="map-message" role="status">Loading the metro map…</p>}
      {map && !mapError && (
        <>
          <button className="map-reset" type="button" onClick={() => fitNetwork(map, network.stations)}>
            Reset view
          </button>
          <div className="map-key" aria-label="Map legend">
            <span><i className="key-station" /> Station</span>
            <span><i className="key-station key-interchange" /> Interchange</span>
            <span><i className="key-train" /> Train</span>
          </div>
        </>
      )}
    </div>
  );
}
