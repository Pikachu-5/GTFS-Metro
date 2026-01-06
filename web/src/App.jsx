import { useCallback, useEffect, useMemo, useState } from 'react';
import { openGtfsDatabase } from './metro/database.js';
import { loadNetwork } from './metro/network.js';
import { getLiveClock, getStationDepartures, secondsFromTime } from './metro/schedule.js';
import MetroMap from './metro/MetroMap.jsx';
import NetworkPanel, { LinePicker } from './metro/NetworkPanel.jsx';

export default function App() {
  const [network, setNetwork] = useState(null);
  const [error, setError] = useState('');
  const [routeId, setRouteId] = useState(null);
  const [stationId, setStationId] = useState(null);
  const [target, setTarget] = useState(null);
  const [now, setNow] = useState(() => new Date());
  const [scheduleTime, setScheduleTime] = useState('');
  const clock = scheduleTime
    ? { ...getLiveClock(now, null), seconds: secondsFromTime(`${scheduleTime}:00`) }
    : getLiveClock(now, network);
  const { date, seconds } = clock;

  useEffect(() => {
    const controller = new AbortController();
    let database;
    async function load() {
      try {
        const loaded = await openGtfsDatabase(controller.signal);
        if (controller.signal.aborted) {
          loaded.close();
          return;
        }
        database = loaded;
        setNetwork(loadNetwork(database));
      } catch (error) {
        if (controller.signal.aborted) return;
        console.error('Metro data error:', error);
        setError('The timetable could not load. Check that gtfs.db is being served, then reload.');
      }
    }
    load();
    return () => {
      controller.abort();
      database?.close();
    };
  }, []);

  useEffect(() => {
    if (!stationId || scheduleTime) return;
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, [stationId, scheduleTime]);

  const departures = useMemo(() => network && stationId
    ? getStationDepartures(network, stationId, { date, seconds }) : null,
    [network, stationId, date, seconds]);
  const select = useCallback((id, coordinates) => {
    setStationId(id);
    setNow(new Date());
    if (coordinates) setTarget(coordinates);
  }, []);

  function changeRoute(id) {
    setRouteId(id);
    setStationId(null);
  }

  function changeScheduleTime(value) {
    setNow(new Date());
    setScheduleTime(value);
  }

  return (
    <div className="metro-app">
      <header className="app-header">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.8">
              <rect x="8" y="5" width="16" height="19" rx="4" />
              <path d="M8 14h16m-12 4h1m6 0h1m-8.5 6-3 4m11-4 3 4M16 5v9" strokeLinecap="round" />
            </svg>
          </div>
          <h1>Hyderabad Metro</h1>
        </div>
        <span className="header-label">Timetable in IST</span>
      </header>
      <main className="workspace">
        <section className="map-workspace" aria-label="Hyderabad Metro map">
          <LinePicker routes={network?.routes ?? []} routeId={routeId} onChange={changeRoute} />
          <MetroMap network={network} routeId={routeId} stationId={stationId}
            target={target} onSelect={select} dataError={error} />
        </section>
        <NetworkPanel network={network} routeId={routeId} stationId={stationId}
          departures={departures} serviceDate={date} scheduleTime={scheduleTime}
          onScheduleTime={changeScheduleTime} onSelect={select} onClose={() => setStationId(null)} />
      </main>
    </div>
  );
}
