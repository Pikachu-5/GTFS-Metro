export function featureCollection(features) {
  return { type: 'FeatureCollection', features };
}

export function rows(db, sql, params = []) {
  return db.exec(sql, params)[0]?.values ?? [];
}

function timetableVariesByDay(db) {
  const services = rows(db, `
    SELECT service.service_id, service.start_date, service.end_date, COUNT(trip.trip_id),
           service.sunday, service.monday, service.tuesday, service.wednesday,
           service.thursday, service.friday, service.saturday
    FROM calendar AS service JOIN trips AS trip ON service.service_id = trip.service_id
    GROUP BY service.service_id
  `).map(([id, start, end, count, ...days]) => ({ id, start, end, count, days }));
  if (new Set(services.map(({ start, end }) => `${start}/${end}`)).size > 1) return true;
  const byDay = Array.from({ length: 7 }, (_, day) => services.filter(({ days }) => days[day]));
  const counts = byDay.map((day) => day.reduce((total, { count }) => total + count, 0));
  if (new Set(counts).size > 1) return true;
  if (new Set(byDay.map((day) => JSON.stringify(day.map(({ id }) => id)))).size === 1) return false;

  // Service IDs alone can differ even when two days have identical trips and stop times.
  const trips = new Map();
  for (const [tripId, serviceId, routeId, destination, ...stop] of rows(db, `
    SELECT trip.trip_id, trip.service_id, trip.route_id, trip.trip_headsign,
           times.stop_id, times.arrival_time, times.departure_time
    FROM trips AS trip JOIN stop_times AS times ON trip.trip_id = times.trip_id
    ORDER BY trip.trip_id, times.stop_sequence
  `)) {
    if (!trips.has(tripId)) trips.set(tripId, { serviceId, pattern: [routeId, destination] });
    trips.get(tripId).pattern.push(stop);
  }
  const patterns = new Map(services.map(({ id }) => [id, []]));
  for (const { serviceId, pattern } of trips.values()) patterns.get(serviceId)?.push(JSON.stringify(pattern));
  const dayPatterns = byDay.map((day) => JSON.stringify(day.flatMap(({ id }) => patterns.get(id)).sort()));
  return new Set(dayPatterns).size > 1;
}

export function loadNetwork(db) {
  const routes = rows(db, `
    SELECT route_id, route_short_name, route_color, route_long_name
    FROM routes ORDER BY route_sort_order, route_id
  `).map(([id, shortName, color, longName]) => {
    const [code, name] = shortName.split('_');
    const [origin, destination] = longName.split(' - ');
    return { id, code, name: name[0] + name.slice(1).toLowerCase(), color: `#${color}`, origin, destination };
  });
  const routesById = new Map(routes.map((route) => [route.id, route]));
  const shapes = new Map();
  const routeFeatures = [];
  for (const [shapeId, longitude, latitude, distance] of rows(db, `
    SELECT shape_id, shape_pt_lon, shape_pt_lat, shape_dist_traveled
    FROM shapes ORDER BY shape_id, shape_pt_sequence
  `)) {
    if (!shapes.has(shapeId)) shapes.set(shapeId, []);
    shapes.get(shapeId).push({ coordinates: [longitude, latitude], distance });
  }
  for (const [routeId, shapeId] of rows(db, 'SELECT DISTINCT route_id, shape_id FROM trips')) {
    const points = shapes.get(shapeId);
    if (!points || points.length < 2) continue;
    routeFeatures.push({
      type: 'Feature',
      geometry: { type: 'LineString', coordinates: points.map(({ coordinates }) => coordinates) },
      properties: { routeId, color: routesById.get(routeId).color },
    });
  }

  const stationsById = new Map(rows(db, `
    SELECT stop_id, stop_name, stop_lon, stop_lat FROM stops WHERE location_type = 1
  `).map(([id, name, longitude, latitude]) => [
    id, { id, name, coordinates: [longitude, latitude], routeIds: [], terminals: [] },
  ]));
  for (const [stationId, routeId, terminal] of rows(db, `
    WITH trip_ends AS (
      SELECT trip_id, MIN(stop_sequence) AS origin, MAX(stop_sequence) AS destination
      FROM stop_times GROUP BY trip_id
    ), route_spans AS (
      SELECT trip.route_id, MAX(ends.destination - ends.origin) AS longest
      FROM trip_ends AS ends JOIN trips AS trip ON ends.trip_id = trip.trip_id
      GROUP BY trip.route_id
    )
    SELECT platform.parent_station, trip.route_id,
           MAX(times.stop_sequence IN (ends.origin, ends.destination)
               AND ends.destination - ends.origin = spans.longest)
    FROM stop_times AS times
    JOIN stops AS platform ON times.stop_id = platform.stop_id
    JOIN trips AS trip ON times.trip_id = trip.trip_id
    JOIN trip_ends AS ends ON times.trip_id = ends.trip_id
    JOIN route_spans AS spans ON trip.route_id = spans.route_id
    GROUP BY platform.parent_station, trip.route_id
  `)) {
    const station = stationsById.get(stationId);
    if (!station) continue;
    station.routeIds.push(routeId);
    if (terminal) station.terminals.push(routeId);
  }

  const stations = Array.from(stationsById.values());
  for (const station of stations) {
    station.interchange = station.routeIds.length > 1;
  }
  const stationFeatures = stations.map((station) => ({
    type: 'Feature',
    geometry: { type: 'Point', coordinates: station.coordinates },
    properties: {
      id: station.id,
      name: station.name,
      routeIds: station.routeIds,
      interchange: station.interchange,
      major: station.interchange || station.terminals.length > 0,
    },
  }));
  const [[firstDeparture, lastArrival]] = rows(db, `
    SELECT MIN(departure_time), MAX(arrival_time) FROM stop_times
  `);
  const [[firstDate, lastDate]] = rows(db, `
    SELECT MIN(start_date), MAX(end_date) FROM calendar
  `);
  const lateServices = rows(db, `
    SELECT service.start_date, service.end_date, MAX(times.arrival_time),
           service.sunday, service.monday, service.tuesday, service.wednesday,
           service.thursday, service.friday, service.saturday
    FROM stop_times AS times
    JOIN trips AS trip ON times.trip_id = trip.trip_id
    JOIN calendar AS service ON trip.service_id = service.service_id
    WHERE times.arrival_time >= '24:00:00'
    GROUP BY service.service_id
  `).map(([start, end, lastArrival, ...days]) => ({ start, end, lastArrival, days }));

  return {
    db, routes, routesById, stations, stationsById, shapes, firstDeparture, lastArrival,
    firstDate, lastDate, lateServices, showScheduleDate: timetableVariesByDay(db),
    routeGeoJson: featureCollection(routeFeatures),
    stationGeoJson: featureCollection(stationFeatures),
  };
}
