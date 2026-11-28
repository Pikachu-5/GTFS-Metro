import { useCallback, useEffect, useMemo, useState } from 'react';
import { openGtfsDatabase } from './metro/database.js';
import { featureCollection, loadNetwork } from './metro/network.js';
import { getStationDepartures, getTrainPositions } from './metro/schedule.js';
import { useTimetable } from './metro/useTimetable.js';
import MetroMap from './metro/MetroMap.jsx';
import NetworkPanel, { LinePicker } from './metro/NetworkPanel.jsx';
import Timetable from './metro/Timetable.jsx';

const emptyTrains = featureCollection([]);

export default function App() {
  const [network, setNetwork] = useState(null);
  const [error, setError] = useState('');
  const [routeId, setRouteId] = useState(null);
  const [selection, setSelection] = useState(null);
  const [target, setTarget] = useState(null);
  const timetable = useTimetable(network);
  const { date, seconds } = timetable.clock;
  const stationId = selection?.kind === 'station' ? selection.id : null;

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

  const trains = useMemo(() => network ? getTrainPositions(network, { date, seconds }) : emptyTrains,
    [network, date, seconds]);
  const departures = useMemo(() => network && stationId
    ? getStationDepartures(network, stationId, { date, seconds }) : null,
    [network, stationId, date, seconds]);
  const selectedTrain = selection?.kind === 'train'
    ? trains.features.find(({ properties }) => properties.id === selection.id) : null;

  const select = useCallback((kind, id, coordinates) => {
    setSelection({ kind, id });
    if (coordinates) setTarget({ kind, coordinates });
  }, []);

  function changeRoute(id) {
    setRouteId(id);
    setSelection(null);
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
        <div className="schedule-status">
          <span aria-hidden="true" />
          <div><strong>Schedule estimate</strong><small>Hyderabad time</small></div>
        </div>
      </header>
      <main className="workspace">
        <LinePicker routes={network?.routes ?? []} routeId={routeId} onChange={changeRoute} />
        <section className="map-workspace" aria-label="Hyderabad Metro map and replay">
          <MetroMap network={network} trains={trains}
            routeId={selectedTrain?.properties.routeId ?? routeId} selection={selection}
            target={target} onSelect={select} dataError={error} />
          <Timetable timetable={timetable} disabled={!network} />
        </section>
        <NetworkPanel network={network} trains={trains} routeId={routeId}
          selection={selection} selectedTrain={selectedTrain} departures={departures} serviceDate={date}
          onSelect={select} onClose={() => setSelection(null)} />
      </main>
    </div>
  );
}
