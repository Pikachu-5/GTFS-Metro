import { featureCollection, rows } from './network.js';

export const SECONDS_PER_DAY = 86400;
const weekdays = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const weekdayLabel = new Intl.DateTimeFormat('en-IN', {
  weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC',
});
const localClock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
});

function dateAtMidnight(date, offset = 0) {
  return new Date(Date.UTC(+date.slice(0, 4), +date.slice(4, 6) - 1, +date.slice(6, 8) + offset));
}

function serviceDateString(date) {
  return date.toISOString().slice(0, 10).replaceAll('-', '');
}

export function secondsFromTime(time) {
  const [hours, minutes, seconds] = time.split(':').map(Number);
  return hours * 3600 + minutes * 60 + seconds;
}

function gtfsTime(seconds) {
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map((part) => String(part).padStart(2, '0')).join(':');
}

export function clockLabel(seconds) {
  return gtfsTime(seconds % SECONDS_PER_DAY).slice(0, 5);
}

export function dateLabel({ date, seconds }) {
  return weekdayLabel.format(dateAtMidnight(date, Math.floor(seconds / SECONDS_PER_DAY)));
}

export function getLiveClock(now, network) {
  const parts = Object.fromEntries(localClock.formatToParts(now).map(({ type, value }) => [type, value]));
  const date = `${parts.year}${parts.month}${parts.day}`;
  const seconds = secondsFromTime(`${parts.hour}:${parts.minute}:${parts.second}`);
  return serviceClock(date, seconds, network);
}

export function clockAtTimeOfDay(clock, seconds, network) {
  const date = serviceDateString(dateAtMidnight(clock.date, Math.floor(clock.seconds / SECONDS_PER_DAY)));
  return serviceClock(date, seconds, network);
}

function serviceClock(date, seconds, network) {
  // The bundled feed uses 24:xx for the last trains of the preceding service day.
  if (network && seconds <= secondsFromTime(network.lastArrival) - SECONDS_PER_DAY) {
    const previousDay = dateAtMidnight(date, -1);
    const previousDate = serviceDateString(previousDay);
    const hasLateTrains = network.lateServices.some(({ start, end, lastArrival, days }) =>
      days[previousDay.getUTCDay()] && previousDate >= start && previousDate <= end &&
      seconds + SECONDS_PER_DAY < secondsFromTime(lastArrival));
    if (hasLateTrains) return { date: previousDate, seconds: seconds + SECONDS_PER_DAY };
  }
  return { date, seconds };
}

function positionOnShape(points, distance) {
  let low = 0;
  let high = points.length - 1;
  while (high - low > 1) {
    const middle = Math.floor((low + high) / 2);
    if (points[middle].distance <= distance) low = middle;
    else high = middle;
  }
  const from = points[low];
  const to = points[high];
  const span = to.distance - from.distance;
  const progress = span > 0 ? Math.max(0, Math.min(1, (distance - from.distance) / span)) : 0;
  const [lon, lat] = from.coordinates;
  const dx = to.coordinates[0] - lon;
  const dy = to.coordinates[1] - lat;
  const bearing = Math.atan2(dx * Math.cos(lat * Math.PI / 180), dy) * 180 / Math.PI;
  return {
    coordinates: [lon + dx * progress, lat + dy * progress],
    bearing,
  };
}

export function getTrainPositions(network, { date, seconds }) {
  if (date < network.firstDate || date > network.lastDate) return featureCollection([]);
  const weekday = weekdays[dateAtMidnight(date).getUTCDay()];
  const time = gtfsTime(seconds);
  const active = rows(network.db, `
    SELECT trip.trip_id, trip.route_id, trip.shape_id, trip.trip_headsign,
           first.departure_time, first.shape_dist_traveled,
           next.arrival_time, next.shape_dist_traveled, platform.parent_station
    FROM trips AS trip
    JOIN calendar AS service ON trip.service_id = service.service_id
    JOIN stop_times AS first ON trip.trip_id = first.trip_id
    JOIN stop_times AS next
      ON trip.trip_id = next.trip_id AND next.stop_sequence = first.stop_sequence + 1
    JOIN stops AS platform ON next.stop_id = platform.stop_id
    WHERE service.${weekday} = 1 AND ? BETWEEN service.start_date AND service.end_date
      AND first.arrival_time <= ? AND ? < next.arrival_time
  `, [date, time, time]);

  const features = [];
  for (const [id, routeId, shapeId, destination, departure, fromDistance,
    arrival, toDistance, nextStationId] of active) {
    const points = network.shapes.get(shapeId);
    if (!points || points.length < 2) continue;
    const fromTime = secondsFromTime(departure);
    const arrivalTime = secondsFromTime(arrival);
    const duration = arrivalTime - fromTime;
    const progress = duration > 0 ? Math.max(0, (seconds - fromTime) / duration) : 0;
    const distance = fromDistance + progress * (toDistance - fromDistance);
    const { coordinates, bearing } = positionOnShape(points, distance);
    features.push({
      type: 'Feature',
      geometry: { type: 'Point', coordinates },
      properties: { id, routeId, destination, nextStationId, arrivalTime, bearing },
    });
  }
  return featureCollection(features);
}

function departuresOnDay(network, stationId, date, seconds) {
  if (date < network.firstDate || date > network.lastDate) return [];
  const weekday = weekdays[dateAtMidnight(date).getUTCDay()];
  const departures = rows(network.db, `
    SELECT trip.route_id, trip.trip_headsign, times.departure_time
    FROM stops AS platform
    JOIN stop_times AS times ON platform.stop_id = times.stop_id
    JOIN trips AS trip ON times.trip_id = trip.trip_id
    JOIN calendar AS service ON trip.service_id = service.service_id
    JOIN stop_times AS next ON times.trip_id = next.trip_id
      AND next.stop_sequence = times.stop_sequence + 1
    WHERE platform.parent_station = ?
      AND service.${weekday} = 1 AND ? BETWEEN service.start_date AND service.end_date
      AND times.departure_time >= ?
    ORDER BY times.departure_time
  `, [stationId, date, gtfsTime(seconds)]);
  const groups = new Map();
  for (const [routeId, destination, departure] of departures) {
    const key = `${routeId}/${destination}`;
    if (!groups.has(key)) groups.set(key, { key, routeId, destination, times: [] });
    const times = groups.get(key).times;
    if (times.length < 3) times.push(secondsFromTime(departure));
  }
  return Array.from(groups.values());
}

export function getStationDepartures(network, stationId, { date, seconds }) {
  const groups = departuresOnDay(network, stationId, date, seconds);
  if (groups.length) return { groups, date };
  const nextDate = serviceDateString(dateAtMidnight(date, 1));
  return { groups: departuresOnDay(network, stationId, nextDate, 0), date: nextDate };
}
