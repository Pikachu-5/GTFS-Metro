import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { openGtfsDatabase } from './metro/database.js';
import { featureCollection, loadNetwork } from './metro/network.js';
import { clockLabel, getStationDepartures, getTrainPositions, secondsFromTime } from './metro/schedule.js';
import { useTimetable } from './metro/useTimetable.js';
import MetroMap from './metro/MetroMap.jsx';
import NetworkPanel, { LinePicker } from './metro/NetworkPanel.jsx';
import Timetable from './metro/Timetable.jsx';
import Walkthrough from './metro/Walkthrough.jsx';

const walkthroughKey = 'gtfs-metro.walkthrough.v1';
const trainVisibilityKey = 'gtfs-metro.show-trains';
const noTrains = featureCollection([]);

function readPreference(key) {
  for (const storage of ['localStorage', 'sessionStorage']) {
    try {
      const value = window[storage].getItem(key);
      if (value !== null) return value;
    } catch {
      // Another storage scope may still be available.
    }
  }
  return null;
}

function savePreference(key, value) {
  for (const storage of ['localStorage', 'sessionStorage']) {
    try {
      window[storage].setItem(key, value);
      return;
    } catch {
      // Try session storage when persistent storage is unavailable.
    }
  }
}

function rememberWalkthrough() {
  savePreference(walkthroughKey, 'shown');
}

export default function App() {
  const [network, setNetwork] = useState(null);
  const [error, setError] = useState('');
  const [routeId, setRouteId] = useState(null);
  const [stationId, setStationId] = useState(null);
  const [trainId, setTrainId] = useState(null);
  const [target, setTarget] = useState(null);
  const [showTrains, setShowTrains] = useState(() => readPreference(trainVisibilityKey) !== 'off');
  const [showTour, setShowTour] = useState(false);
  const helpButton = useRef(null);
  const timetable = useTimetable(network);
  const { date, seconds } = timetable.clock;
  const scheduleTime = timetable.mode === 'now' ? '' : clockLabel(seconds);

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

  const trains = useMemo(() => network && showTrains
    ? getTrainPositions(network, { date, seconds }) : noTrains,
    [network, showTrains, date, seconds]);
  const departures = useMemo(() => network && stationId
    ? getStationDepartures(network, stationId, { date, seconds }) : null,
    [network, stationId, date, seconds]);
  const select = useCallback((id, coordinates) => {
    setStationId(id);
    setTrainId(null);
    if (coordinates) setTarget(coordinates);
  }, []);

  const selectTrain = useCallback((id) => {
    setTrainId(id);
    setStationId(null);
  }, []);

  const selectedTrain = showTrains && trainId
    ? trains.features.find(({ properties }) => properties.id === trainId) : null;

  const showFirstTour = useCallback(() => {
    if (!readPreference(walkthroughKey)) setShowTour(true);
  }, []);

  function changeRoute(id) {
    setRouteId(id);
    setStationId(null);
    setTrainId(null);
  }

  function changeScheduleTime(value) {
    if (value) timetable.seekStationTime(secondsFromTime(`${value}:00`));
    else timetable.goToNow();
  }

  function changeTrainVisibility(visible) {
    setShowTrains(visible);
    if (!visible) setTrainId(null);
    savePreference(trainVisibilityKey, visible ? 'on' : 'off');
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
        <div className="header-actions">
          <span className="header-label">Timetable in IST</span>
          <button ref={helpButton} className="help-button" type="button"
            aria-label="Help" title="Open the walkthrough" onClick={() => setShowTour(true)}>
            <svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none"
              stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
              <circle cx="12" cy="12" r="9" />
              <path d="M9.7 9.3a2.4 2.4 0 0 1 4.7.5c0 1.8-2.4 2.1-2.4 3.6m0 2.9h.01" />
            </svg>
          </button>
        </div>
      </header>
      <main className="workspace">
        <section className="map-workspace" aria-label="Hyderabad Metro map">
          <LinePicker routes={network?.routes ?? []} routeId={routeId} onChange={changeRoute} />
          <MetroMap network={network} trains={trains} showTrains={showTrains}
            routeId={selectedTrain?.properties.routeId ?? routeId}
            stationId={stationId} trainId={showTrains ? trainId : null}
            target={target} onSelect={select} onSelectTrain={selectTrain} onReady={showFirstTour} dataError={error} />
          <Timetable timetable={timetable} showDate={network?.showScheduleDate}
            showTrains={showTrains} onShowTrains={changeTrainVisibility} disabled={!network} />
        </section>
        <NetworkPanel network={network} routeId={routeId} stationId={stationId}
          trainId={showTrains ? trainId : null} train={selectedTrain}
          departures={departures} serviceDate={date} scheduleTime={scheduleTime}
          onScheduleTime={changeScheduleTime} onSelect={select}
          onClose={() => { setStationId(null); setTrainId(null); }} />
      </main>
      {showTour && (
        <Walkthrough helpButton={helpButton} onShow={rememberWalkthrough} onClose={() => setShowTour(false)} />
      )}
    </div>
  );
}
