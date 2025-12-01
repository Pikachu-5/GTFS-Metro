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

  // --- NEW STATE ---
  // This will hold the GeoJSON for our moving train markers
  const [trainPositions, setTrainPositions] = useState(null);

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
  
  // --- NEW FUNCTION: The "Brains" of the App ---
  // This function gets the current time, queries the DB,
  // and calculates every active train's position.
  async function updateTrainPositions() {
    if (!db) return; // Wait for the DB to be ready

    // 1. Get current time data
    const now = new Date();
    // Get day of the week, e.g., "tuesday" (all lowercase)
    const dayOfWeek = now.toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase();
    // Get time in GTFS format "HH:MM:SS"
    const currentTime = now.toTimeString().split(' ')[0];

    console.log(`Updating train positions for ${dayOfWeek} at ${currentTime}...`);

    try {
      // 2. This is THE query! It joins 4 tables to find all active trains.
      const query = `
        SELECT
          T.trip_id,
          T.shape_id,
          ST1.departure_time,
          ST1.stop_id AS from_stop,
          ST1.shape_dist_traveled AS from_dist,
          ST2.arrival_time,
          ST2.stop_id AS to_stop,
          ST2.shape_dist_traveled AS to_dist
        FROM trips T
        JOIN calendar C ON T.service_id = C.service_id
        JOIN stop_times ST1 ON T.trip_id = ST1.trip_id
        JOIN stop_times ST2 ON T.trip_id = ST2.trip_id 
                          AND ST2.stop_sequence = ST1.stop_sequence + 1
        WHERE
          C.${dayOfWeek} = 1
          AND ? BETWEEN ST1.departure_time AND ST2.arrival_time
      `;
      
      // We pass the currentTime as a parameter to the query
      const results = db.exec(query, [currentTime]);

      if (!results || results.length === 0 || !results[0].values) {
        console.log("No active trains found.");
        return;
      }

      const activeTrips = results[0].values;
      console.log(`Found ${activeTrips.length} active trains.`);

      // 3. Now, we interpolate the position for each train
      const shapeQueries = [];
      const trainFeatures = [];

      for (const trip of activeTrips) {
        const [
          trip_id,
          shape_id,
          from_time,
          from_stop,
          from_dist,
          to_time,
          to_stop,
          to_dist
        ] = trip;

        // Calculate progress
        const segmentTotalTime = parseTime(to_time) - parseTime(from_time);
        const timeElapsed = parseTime(currentTime) - parseTime(from_time);
        let progressPercent = (segmentTotalTime > 0) ? (timeElapsed / segmentTotalTime) : 0;
        
        // Ensure progress is between 0 and 1
        progressPercent = Math.max(0, Math.min(1, progressPercent));

        // Calculate what distance along the *shape* this progress represents
        const travelDist = from_dist + (to_dist - from_dist) * progressPercent;

        // 4. Get the (lat, lon) for this distance along the shape
        // We'll query the 'shapes' table to find the two points
        // that this 'travelDist' is between.
        
        const shapeQuery = `
          SELECT shape_pt_lat, shape_pt_lon FROM shapes
          WHERE shape_id = ? AND shape_dist_traveled <= ?
          ORDER BY shape_dist_traveled DESC
          LIMIT 1
        `;
        
        const posResult = db.exec(shapeQuery, [shape_id, travelDist]);
        
        if (posResult && posResult.length > 0 && posResult[0].values) {
          const [lat, lon] = posResult[0].values[0];
          
          // Add this train's position to our list as GeoJSON
          trainFeatures.push({
            type: 'Feature',
            geometry: {
              type: 'Point',
              coordinates: [lon, lat]
            },
            properties: {
              trip_id: trip_id
            }
          });
        }
      }

      // 5. Update the state with the new GeoJSON
      const newTrainPositions = {
        type: 'FeatureCollection',
        features: trainFeatures
      };
      
      setTrainPositions(newTrainPositions);

    } catch (err) {
      console.error("Error updating train positions:", err);
    }
  }

  // --- NEW HELPER ---
  // Converts "HH:MM:SS" string to total seconds
  function parseTime(timeStr) {
    const [hours, minutes, seconds] = timeStr.split(':').map(Number);
    return hours * 3600 + minutes * 60 + seconds;
  }

  // --- NEW EFFECT: The Timer ---
  // This effect runs once and sets up an interval
  useEffect(() => {
    if (!db) return; // Wait for DB

    // Run the update function immediately on load
    updateTrainPositions();

    // Then, set up a timer to run it every 10 seconds
    const intervalId = setInterval(updateTrainPositions, 1000); // 10000ms = 10s

    // Cleanup function: clear the interval when the component unmounts
    return () => clearInterval(intervalId);
  }, [db]); // This effect depends on the database

  // --- EFFECT 2: Query for Shapes (No changes) ---
  useEffect(() => {
    if (map.current && db) {
      try {
        const query = `
          SELECT shape_id, shape_pt_lat, shape_pt_lon, shape_pt_sequence 
          FROM shapes 
          ORDER BY shape_id, shape_pt_sequence;
        `;
        const results = db.exec(query);
        if (results && results.length > 0 && results[0].values) {
          const shapesGeoJSON = processShapes(results[0].values);
          setRouteShapes(shapesGeoJSON);
        } else {
          console.warn("No route shapes found!");
        }
      } catch (err) {
        console.error("Error querying shapes:", err);
      }
    }
  }, [db, map.current]);

  // --- EFFECT 3: Draw Layers (Modified) ---
  useEffect(() => {
    if (map.current && routeShapes) {
      map.current.on('load', () => {
        // Draw the metro lines
        if (!map.current.getSource('metro-routes')) {
          map.current.addSource('metro-routes', {
            type: 'geojson',
            data: routeShapes,
          });
          map.current.addLayer({
            id: 'metro-routes-layer',
            type: 'line',
            source: 'metro-routes',
            layout: { 'line-join': 'round', 'line-cap': 'round' },
            paint: { 'line-color': '#00BFFF', 'line-width': 5, 'line-opacity': 0.8 },
          });
        }
        
        // --- NEW PART ---
        // Add a source and layer for our train positions
        if (!map.current.getSource('train-positions')) {
          map.current.addSource('train-positions', {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] } // Start empty
          });

          map.current.addLayer({
            id: 'train-positions-layer',
            type: 'circle', // Draw as circles
            source: 'train-positions',
            paint: {
              'circle-radius': 8,
              'circle-color': '#FFFFFF', // White
              'circle-stroke-color': '#000000',
              'circle-stroke-width': 2
            }
          });
        }
      });
    }
  }, [routeShapes, map.current]);

  // --- NEW EFFECT: Animate the Trains ---
  // This effect watches the `trainPositions` state.
  // When it changes, it updates the map source.
  useEffect(() => {
    // Make sure map is loaded and we have new positions
    if (map.current && map.current.isStyleLoaded() && trainPositions) {
      const source = map.current.getSource('train-positions');
      if (source) {
        source.setData(trainPositions); // This is the "animation"
      }
    }
  }, [trainPositions, map.current]);

  // --- Map Initialization Effect (No changes) ---
  useEffect(() => {
    if (map.current) return;
    map.current = new mapboxgl.Map({
      container: mapContainer.current,
      style: 'mapbox://styles/mapbox/dark-v11',
      center: [lng, lat],
      zoom: zoom,
    });
  }, [lng, lat, zoom]);

  // --- Helper Function: Process Shapes (No changes) ---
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
            geometry: { type: 'LineString', coordinates: currentCoordinates },
            properties: { shape_id: currentShapeId },
          });
        }
        currentShapeId = shapeId;
        currentCoordinates = [];
      }
      currentCoordinates.push([lon, lat]);
    });
    if (currentCoordinates.length > 0) {
      features.push({
        type: 'Feature',
        geometry: { type: 'LineString', coordinates: currentCoordinates },
        properties: { shape_id: currentShapeId },
      });
    }
    return { type: 'FeatureCollection', features: features };
  }

  // --- The Rendered Component ---
  return (
    <div>
      {/* We can use the clean div now! */}
      <div ref={mapContainer} className="map-container" />
    </div>
  );
}

export default App;