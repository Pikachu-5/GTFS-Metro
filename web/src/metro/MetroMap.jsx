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
      : { top: 60, bottom: 85, left: 70, right: 70 },
    maxZoom: 12.65,
    duration: 0,
    retainPadding: false,
  });
}

export default function MetroMap({
  network, trains, showTrains, routeId, stationId, trainId, target, onSelect, onSelectTrain, onReady, dataError,
}) {
  const container = useRef(null);
  const [map, setMap] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!mapboxToken || !network) return;
    let instance;
    try {
      instance = new mapboxgl.Map({
        container: container.current, accessToken: mapboxToken,
        style: 'mapbox://styles/mapbox/light-v11',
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
          const { x, y } = event.point;
          const [feature] = instance.queryRenderedFeatures(event.point, { layers: hitLayers });
          if (feature?.layer.id === mapLayers.trains) {
            onSelectTrain(feature.properties.id);
            return;
          }
          const nearby = feature ?? instance.queryRenderedFeatures(
            [[x - 6, y - 6], [x + 6, y + 6]], { layers: [mapLayers.station, mapLayers.interchange] },
          )[0];
          if (nearby) onSelect(nearby.properties.id);
        });
        setMap(instance);
        instance.once('idle', onReady);
      } catch (error) {
        console.error('Metro map error:', error);
        setError('The metro layers could not load. Reload the page to try again.');
      }
    });
    return () => {
      observer.disconnect();
      instance.remove();
    };
  }, [network, onSelect, onSelectTrain, onReady]);

  useEffect(() => {
    if (map) updateMetroFocus(map, routeId, stationId, trainId);
  }, [map, routeId, stationId, trainId]);

  useEffect(() => {
    if (map) updateTrains(map, trains, showTrains);
  }, [map, trains, showTrains]);

  useEffect(() => {
    if (!map || !target) return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    map.easeTo({
      center: target,
      zoom: Math.max(map.getZoom(), 13.15),
      duration: reducedMotion ? 0 : 500,
    });
  }, [map, target]);

  const mapError = dataError || (mapboxToken ? error : 'Set VITE_MAPBOX_API_KEY in web/.env.local and restart Vite.');
  return (
    <div className="map-stage" data-tour="map">
      <div ref={container} className="map-container" hidden={Boolean(mapError)} />
      {mapError && <p className="map-message" role="alert">{mapError}</p>}
      {!map && !mapError && <p className="map-message" role="status">Loading the metro map…</p>}
      {map && !mapError && (
        <>
          <button className="map-reset" type="button" aria-label="Reset view" title="Reset view"
            onClick={() => fitNetwork(map, network.stations)}>
            <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none"
              stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 4H4v5m11-5h5v5m0 6v5h-5m-11-5v5h5" />
              <circle cx="12" cy="12" r="2" />
            </svg>
          </button>
          <div className="map-key" aria-label="Map legend">
            <span><i className="key-station" /> Station</span>
            <span><i className="key-station key-interchange" /> Interchange</span>
            {showTrains && <span><i className="key-train" /> Train</span>}
          </div>
        </>
      )}
    </div>
  );
}
