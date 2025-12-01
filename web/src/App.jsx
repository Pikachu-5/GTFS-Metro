// src/App.jsx

import React, { useRef, useEffect, useState } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import initSqlJs from 'sql.js';

// --- PASTE YOUR MAPBOX TOKEN HERE ---
mapboxgl.accessToken = import.meta.env.VITE_MAPBOX_API_KEY;

const sqlJsConfig = {
  locateFile: (file) => `https://sql.js.org/dist/${file}`,
};

function App() {
  const mapContainer = useRef(null);
  const map = useRef(null);
  const [lng, setLng] = useState(78.4867);
  const [lat, setLat] = useState(17.3850);
  const [zoom, setZoom] = useState(11);
  
  const [db, setDb] = useState(null);
  const [routeShapes, setRouteShapes] = useState(null);

  // --- EFFECT 1: Load the Database ---
  useEffect(() => {
    async function loadDb() {
      try {
        console.log("Loading database...");
        const SQL = await initSqlJs(sqlJsConfig);
        const response = await fetch('/gtfs.db');
        const dbBuffer = await response.arrayBuffer();
        const database = new SQL.Database(new Uint8Array(dbBuffer));
        setDb(database);
        console.log("Database loaded successfully!");
      } catch (err) {
        console.error("Error loading database:", err);
      }
    }
    loadDb();
  }, []);


  useEffect(() => {

    if (map.current && db) {
      console.log("Map and DB are ready. Querying for route shapes...");
      
      try {
        const query = `
          SELECT 
            shape_id, 
            shape_pt_lat, 
            shape_pt_lon, 
            shape_pt_sequence 
          FROM shapes 
          ORDER BY shape_id, shape_pt_sequence;
        `;
        const results = db.exec(query);
        
        // --- THIS IS THE FIX ---
        if (results && results.length > 0 && results[0].values) {
          const shapesGeoJSON = processShapes(results[0].values);
          setRouteShapes(shapesGeoJSON); // Save the GeoJSON to state
        } else {
          console.warn("No route shapes found in the database!");
        }

      } catch (err) {
        console.error("Error querying shapes:", err);
      }
    }
  }, [db, map.current]);

  // --- EFFECT 3: Draw the routes on the map ---
  useEffect(() => {
    // Wait until the map AND the route data are ready
    if (map.current && routeShapes) {
      
      // Wait for the map to be fully loaded before adding sources
      map.current.on('load', () => {

        // --- THIS IS THE FIX
        // Check if the source already exists before adding it
        if (!map.current.getSource('metro-routes')) {
          console.log("Drawing route shapes on map...");
          
          map.current.addSource('metro-routes', {
            type: 'geojson',
            data: routeShapes,
          });
          
          map.current.addLayer({
            id: 'metro-routes-layer',
            type: 'line',
            source: 'metro-routes',
            layout: {
              'line-join': 'round',
              'line-cap': 'round',
            },
            paint: {
              // Let's make the lines stand out. Red/Blue/Green later.
              'line-color': '#00BFFF', // Deep sky blue
              'line-width': 5,
              'line-opacity': 0.8
            },
          });
        }
      });
    }
  }, [routeShapes, map.current]); // Re-run if the shapes or map changes

  // --- Map Initialization Effect ---
  useEffect(() => {
    if (map.current) return;
    
    map.current = new mapboxgl.Map({
      container: mapContainer.current,
      style: 'mapbox://styles/mapbox/dark-v11',
      center: [lng, lat],
      zoom: zoom,
    });

  }, [lng, lat, zoom]);

  // --- Helper Function: Process Shapes ---
  function processShapes(rows) {
    const features = [];
    let currentShapeId = null;
    let currentCoordinates = [];

    rows.forEach((row) => {
      const shapeId = row[0];
      const lat = row[1];
      const lon = row[2];
      
      if (shapeId !== currentShapeId) {
        if (currentShapeId !== null) {
          features.push({
            type: 'Feature',
            geometry: {
              type: 'LineString',
              coordinates: currentCoordinates,
            },
            properties: {
              shape_id: currentShapeId,
            },
          });
        }
        currentShapeId = shapeId;
        currentCoordinates = [];
      }
      
      // GeoJSON is [longitude, latitude]
      currentCoordinates.push([lon, lat]);
    });
    
    // Add the very last shape
    if (currentCoordinates.length > 0) {
      features.push({
        type: 'Feature',
        geometry: {
          type: 'LineString',
          coordinates: currentCoordinates,
        },
        properties: {
          shape_id: currentShapeId,
        },
      });
    }

    return {
      type: 'FeatureCollection',
      features: features,
    };
  }

  // --- The Rendered Component ---
  return (
    <div>
      <div ref={mapContainer} className="map-container" />
    </div>
  );
}

export default App;