// src/App.jsx

import React, { useRef, useEffect, useState } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css'; // Import Mapbox CSS

// --- PASTE YOUR MAPBOX TOKEN HERE ---
mapboxgl.accessToken = import.meta.env.VITE_MAPBOX_API_KEY;

function App() {
  // Create "refs" to hold the map container element and the map instance
  const mapContainer = useRef(null);
  const map = useRef(null);

  // Set the initial state of the map
  const [lng, setLng] = useState(78.4867);   // Hyderabad longitude
  const [lat, setLat] = useState(17.3850);   // Hyderabad latitude
  const [zoom, setZoom] = useState(11);      // Initial zoom level

  // This useEffect hook runs once when the component mounts
  useEffect(() => {
    // If the map is already initialized, don't do anything
    if (map.current) return; 

    // Create the new map instance
    map.current = new mapboxgl.Map({
      container: mapContainer.current, // Attach to the <div ref={mapContainer}>
      style: 'mapbox://styles/mapbox/dark-v11', // Dark mode style
      center: [lng, lat],
      zoom: zoom
    });
  }, [lng, lat, zoom]); // Re-run if these change (they won't for now)

  return (
  <div>
    {/* The map container element */}
    <div 
      ref={mapContainer} 
      className="map-container"
      style={{ 
        position: 'absolute', 
        top: 0, 
        bottom: 0, 
        width: '100%' 
      }} // <-- ADD THIS INLINE STYLE
    />
  </div>
  );
}

export default App;