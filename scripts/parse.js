// Import the necessary libraries
import { parse } from 'csv-parse';
import fs from 'fs';
import path from 'path';
import sqlite3 from 'sqlite3'; // <-- NEW: Import the sqlite library

// --- Configuration ---
const gtfsDir = path.join(process.cwd(), 'gtfs-data');
const dbFilePath = path.join(process.cwd(), 'gtfs.db'); // <-- NEW: Path for our database

// A list of the files we want to import and their table definitions
const filesToImport = [
  {
    filename: 'agency.txt',
    create_sql: `
      CREATE TABLE IF NOT EXISTS agency (
        agency_id TEXT,
        agency_name TEXT,
        agency_url TEXT,
        agency_timezone TEXT,
        agency_lang TEXT,
        agency_phone TEXT,
        agency_fare_url TEXT,
        agency_email TEXT
      );
    `
  },

  {
    filename: 'calendar.txt',
    create_sql: `
      CREATE TABLE IF NOT EXISTS calendar (
        service_id TEXT PRIMARY KEY,
        monday INTEGER,
        tuesday INTEGER,
        wednesday INTEGER,
        thursday INTEGER,
        friday INTEGER,
        saturday INTEGER,
        sunday INTEGER,
        start_date TEXT,
        end_date TEXT
      );
    `
  },

  {
    filename: 'fare_attributes.txt',
    create_sql: `
      CREATE TABLE IF NOT EXISTS fare_attributes (
        fare_id TEXT PRIMARY KEY,
        price REAL,
        currency_type TEXT,
        payment_method INTEGER,
        transfers INTEGER,
        agency_id TEXT
      );
    `
  },

  {
    filename: 'fare_rules.txt',
    create_sql: `
      CREATE TABLE IF NOT EXISTS fare_rules (
        origin_id TEXT,
        destination_id TEXT,
        fare_id TEXT
        /* FIX: Removed a trailing comma from the line above */
      );
    `
  },

  {
    filename: 'routes.txt',
    create_sql: `
      CREATE TABLE IF NOT EXISTS routes (
        route_id TEXT PRIMARY KEY,
        agency_id TEXT,
        route_short_name TEXT,
        route_long_name TEXT,
        route_type INTEGER,
        route_color TEXT,
        route_text_color TEXT, 
        /* FIX: Added a missing comma on the line above */
        route_sort_order INTEGER
      );
    `
  },

  {
  filename: 'shapes.txt',
  create_sql: `
    CREATE TABLE IF NOT EXISTS shapes (
      shape_id TEXT,
      shape_pt_lat REAL,
      shape_pt_lon REAL,
      shape_pt_sequence INTEGER,
      shape_dist_traveled REAL  
    );
  `
  },

  {
    filename: 'stop_times.txt',
    create_sql: `
      CREATE TABLE IF NOT EXISTS stop_times (
        trip_id TEXT,
        stop_sequence INTEGER,
        stop_id TEXT,
        arrival_time TEXT,
        departure_time TEXT,
        timepoint TEXT,
        shape_dist_traveled REAL
      );
    `
  },
  
  {
    filename: 'stops.txt',
    create_sql: `
      CREATE TABLE IF NOT EXISTS stops (
        stop_id TEXT PRIMARY KEY,
        stop_name TEXT,
        stop_lat REAL,
        stop_lon REAL,
        zone_id TEXT,
        location_type INTEGER,
        parent_station TEXT,
        /* FIX: Added a missing comma on the line above */
        platform_code INTEGER
      );
    `
  },

  {
    filename: 'trips.txt',
    create_sql: `
      CREATE TABLE IF NOT EXISTS trips (
        service_id TEXT,
        route_id TEXT,
        trip_id TEXT PRIMARY KEY,
        direction_id INTEGER,
        trip_headsign TEXT,
        block_id TEXT,
        shape_id TEXT
      );
    `
  },
  
];

// --- Database Setup ---

// Delete the old database file if it exists, so we start fresh
if (fs.existsSync(dbFilePath)) {
  fs.unlinkSync(dbFilePath);
  console.log(`Deleted old database file: ${dbFilePath}`);
}

// Initialize the database
// This creates a new 'gtfs.db' file
const db = new sqlite3.Database(dbFilePath, (err) => {
  if (err) {
    return console.error('Error opening database:', err.message);
  }
  console.log(`Connected to new SQLite database: ${dbFilePath}`);
});

// This function processes a single GTFS file
async function processFile(fileInfo) {
  return new Promise((resolve, reject) => {
    const filePath = path.join(gtfsDir, fileInfo.filename);
    console.log(`--- Processing ${fileInfo.filename} ---`);
    
    // 1. Create the table
    db.run(fileInfo.create_sql, (err) => {
      if (err) {
        return reject(`Error creating table for ${fileInfo.filename}: ${err.message}`);
      }
    });

    // 2. Prepare for bulk data import
    const parser = parse({
      columns: true,
      trim: true,
    });

    let headers = null;
    let placeholders = '';
    let insertSql = '';
    let rowCount = 0;

    // Begin a database "transaction"
    // This is a high-speed way to insert many rows
    db.run('BEGIN TRANSACTION');

    parser.on('readable', () => {
      let record;
      while ((record = parser.read()) !== null) {
        if (!headers) {
          // On the first row, prepare the SQL statement
          headers = Object.keys(record);
          placeholders = headers.map(() => '?').join(', ');
          insertSql = `INSERT INTO ${fileInfo.filename.replace('.txt', '')} (${headers.join(', ')}) VALUES (${placeholders})`;
        }
        
        // Run the INSERT command for this row
        // We use '?' placeholders to prevent SQL injection
        db.run(insertSql, Object.values(record), (err) => {
          if (err) {
            console.warn(`Error inserting row into ${fileInfo.filename}: ${err.message}`);
          }
        });
        rowCount++;
      }
    });

    parser.on('end', () => {
      // "Commit" the transaction to save all the data at once
      db.run('COMMIT', (err) => {
        if (err) {
          return reject(`Error committing transaction for ${fileInfo.filename}: ${err.message}`);
        }
        console.log(`Successfully imported ${rowCount} rows into ${fileInfo.filename.replace('.txt', '')}.`);
        resolve(); // This file is done
      });
    });

    parser.on('error', (err) => {
      db.run('ROLLBACK'); // Roll back changes if there's an error
      reject(`Error parsing ${fileInfo.filename}: ${err.message}`);
    });

    // Start the process
    fs.createReadStream(filePath).pipe(parser);
  });
}

// --- Main Execution ---
async function runImport() {
  console.log('Starting GTFS data import into SQLite...');
  
  // db.serialize() ensures each function runs in order, one after another
  db.serialize(async () => {
    try {
      // Loop through each file and process it one by one
      for (const fileInfo of filesToImport) {
        // We check if the file exists before trying to parse it
        const filePath = path.join(gtfsDir, fileInfo.filename);
        if (fs.existsSync(filePath)) {
          await processFile(fileInfo); // Wait for the file to be fully processed
        } else {
          console.warn(`Skipping ${fileInfo.filename}: File not found.`);
        }
      }
      
      console.log('\n--- All files processed. ---');
      console.log('Creating database indexes for faster queries...');
      
      // --- Create Indexes ---
      // Indexes make our app's queries *much* faster.
      const createIndexes = [
        `CREATE INDEX IF NOT EXISTS idx_stop_times_trip_id ON stop_times(trip_id);`,
        `CREATE INDEX IF NOT EXISTS idx_stop_times_stop_id ON stop_times(stop_id);`,
        `CREATE INDEX IF NOT EXISTS idx_trips_route_id ON trips(route_id);`,
        `CREATE INDEX IF NOT EXISTS idx_trips_shape_id ON trips(shape_id);`,
        `CREATE INDEX IF NOT EXISTS idx_shapes_shape_id ON shapes(shape_id);`
      ];

      for (const sql of createIndexes) {
        await new Promise((resolve, reject) => {
          db.run(sql, (err) => {
            if (err) return reject(err);
            resolve();
          });
        });
      }
      
      console.log('Indexes created successfully.');
      console.log('--- Database import complete! ---');
      console.log(`Your new database file is ready at: ${dbFilePath}`);

    } catch (error) {
      console.error('\nAn error occurred during the import:', error);
    } finally {
      // Close the database connection
      db.close((err) => {
        if (err) {
          return console.error('Error closing database:', err.message);
        }
        console.log('Database connection closed.');
      });
    }
  });
}

// Run the main import function
runImport();