// Import the necessary libraries
import { parse } from 'csv-parse'; // The parser
import fs from 'fs';             // Node.js file system module
import path from 'path';         // Node.js path module

// --- Configuration ---

// Get the path to the GTFS data directory
// process.cwd() is your current working directory (the 'scripts' folder)
const gtfsDir = path.join(process.cwd(), 'gtfs-data');

// File we want to read
const filename = 'stops.txt';
const filePath = path.join(gtfsDir, filename);

// An array to hold all our stop objects
const stops = [];

// --- The Parser ---

// Create a parser instance
const parser = parse({
  columns: true, // Treat the first row as headers (e.g., stop_id, stop_name)
  trim: true,    // Trim whitespace from values
});

// --- Event Listeners ---

// This event fires for each row of data (each stop)
parser.on('readable', () => {
  let record;
  while ((record = parser.read()) !== null) {
    // 'record' is now a nice JSON object, e.g.:
    // { stop_id: 'JBS', stop_name: 'JBS Parade Ground', stop_lat: '17.448', ... }
    stops.push(record);
  }
});

// This event fires when the file is done being read
parser.on('end', () => {
  console.log(`Successfully parsed ${filename}!`);
  console.log(`Found ${stops.length} total stops.`);
  
  // Let's look at the first 5 stops to check our work
  console.log('--- First 5 Stops ---');
  console.log(stops.slice(0, 5));
  
  // Next, we would save this data to a new JSON file
  // For now, we're just logging it.
});

// This event fires if there's an error
parser.on('error', (err) => {
  console.error(`Error parsing ${filename}:`, err.message);
});

// --- Start the Process ---

console.log(`Reading from ${filePath}...`);

// Create a read stream (the best way to read large files)
// and "pipe" it into our parser.
fs.createReadStream(filePath).pipe(parser);