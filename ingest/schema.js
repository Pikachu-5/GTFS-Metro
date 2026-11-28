export const tables = [
  {
    filename: 'agency.txt',
    createSql: `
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
    createSql: `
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
    createSql: `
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
    createSql: `
      CREATE TABLE IF NOT EXISTS fare_rules (
        origin_id TEXT,
        destination_id TEXT,
        fare_id TEXT
      );
    `
  },

  {
    filename: 'routes.txt',
    createSql: `
      CREATE TABLE IF NOT EXISTS routes (
        route_id TEXT PRIMARY KEY,
        agency_id TEXT,
        route_short_name TEXT,
        route_long_name TEXT,
        route_type INTEGER,
        route_color TEXT,
        route_text_color TEXT,
        route_sort_order INTEGER
      );
    `
  },

  {
    filename: 'shapes.txt',
    createSql: `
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
    createSql: `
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
    createSql: `
      CREATE TABLE IF NOT EXISTS stops (
        stop_id TEXT PRIMARY KEY,
        stop_name TEXT,
        stop_lat REAL,
        stop_lon REAL,
        zone_id TEXT,
        location_type INTEGER,
        parent_station TEXT,
        platform_code INTEGER
      );
    `
  },

  {
    filename: 'trips.txt',
    createSql: `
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

export const indexes = [
  'CREATE INDEX IF NOT EXISTS idx_stop_times_trip_id ON stop_times(trip_id);',
  'CREATE INDEX IF NOT EXISTS idx_stop_times_stop_id ON stop_times(stop_id);',
  'CREATE INDEX IF NOT EXISTS idx_trips_route_id ON trips(route_id);',
  'CREATE INDEX IF NOT EXISTS idx_trips_shape_id ON trips(shape_id);',
  'CREATE INDEX IF NOT EXISTS idx_shapes_shape_id ON shapes(shape_id);',
];
