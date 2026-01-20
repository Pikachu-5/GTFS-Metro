import { useEffect, useRef, useState } from 'react';
import { clockLabel, dateLabel, SECONDS_PER_DAY } from './schedule.js';

function LineBadge({ route }) {
  return (
    <span className="line-badge" style={{ '--line-color': route.color }} title={`${route.name} Line`}>
      <i aria-hidden="true" />{route.code}
    </span>
  );
}

export function LinePicker({ routes, routeId, onChange }) {
  return (
    <div className="line-picker" role="group" aria-label="Filter by line" data-tour="lines">
      <span className="line-picker-label" aria-hidden="true">Lines</span>
      <button type="button" className="line-button" aria-pressed={!routeId} onClick={() => onChange(null)}>
        All<span className="all-lines-label"> lines</span>
      </button>
      {routes.map((route) => (
        <button
          key={route.id} type="button" className="line-button"
          aria-pressed={route.id === routeId} title={`${route.origin} – ${route.destination}`}
          onClick={() => onChange(route.id === routeId ? null : route.id)}
        >
          <LineBadge route={route} /><span>{route.name}</span>
        </button>
      ))}
    </div>
  );
}

function StationSearch({ query, onSearch }) {
  const input = useRef(null);
  return (
    <div className="station-search">
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
        <circle cx="10.5" cy="10.5" r="5.5" /><path d="m15 15 4 4" strokeLinecap="round" />
      </svg>
      <input ref={input} type="search" aria-label="Search stations" placeholder="Search stations"
        value={query} onChange={(event) => onSearch(event.target.value)} />
      {query && (
        <button type="button" aria-label="Clear station search" onClick={() => { onSearch(''); input.current.focus(); }}>
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
            <path d="m6 6 12 12M18 6 6 18" strokeLinecap="round" />
          </svg>
        </button>
      )}
    </div>
  );
}

function StationDetails({ station, departures, serviceDate, scheduleTime, onScheduleTime, routesById, title }) {
  const { groups, date } = departures;
  return (
    <>
      <h2 className="detail-title" tabIndex={-1} ref={title} data-tour="stations">{station.name}</h2>
      <div className="detail-meta">
        {station.interchange && <span>Interchange</span>}
        {station.routeIds.map((id) => <LineBadge key={id} route={routesById.get(id)} />)}
      </div>
      <h3 className="departures-title">Next departures <small>IST</small></h3>
      <details className="time-picker" key={station.id}>
        <summary>{scheduleTime ? `From ${scheduleTime} IST` : 'View another time'}</summary>
        <div className="time-picker-controls">
          <input type="time" aria-label="Schedule time in IST" value={scheduleTime}
            onChange={(event) => onScheduleTime(event.target.value)} />
          <button type="button" onClick={() => onScheduleTime('')} disabled={!scheduleTime}>Use current time</button>
        </div>
      </details>
      {groups.length > 0 && date !== serviceDate && (
        <p className="departure-date">{dateLabel({ date, seconds: 0 })}</p>
      )}
      {!groups.length && <p className="panel-message">No upcoming departures in the timetable.</p>}
      <ul className="departure-list">
        {groups.map((group) => (
          <li key={group.key}>
            <div className="departure-direction">
              <LineBadge route={routesById.get(group.routeId)} />
              <strong>Toward {group.destination}</strong>
            </div>
            <div className="departure-times">
              {group.times.map((seconds, index) => (
                <time key={index} dateTime={clockLabel(seconds)}>
                  {clockLabel(seconds)}{seconds >= SECONDS_PER_DAY && <sup aria-label="next day">+1</sup>}
                </time>
              ))}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

function TrainDetails({ train, network, title, onSelect }) {
  if (!train) {
    return (
      <>
        <h2 className="detail-title" tabIndex={-1} ref={title} data-tour="stations">Train details</h2>
        <p className="panel-message">This train has no scheduled position at the selected time.</p>
      </>
    );
  }
  const { routeId, destination, nextStationId, arrivalTime } = train.properties;
  const route = network.routesById.get(routeId);
  const next = network.stationsById.get(nextStationId);
  return (
    <>
      <h2 className="detail-title" tabIndex={-1} ref={title} data-tour="stations">Toward {destination}</h2>
      <div className="detail-meta"><LineBadge route={route} /><span>{route.name} Line</span></div>
      <dl className="train-details">
        <div>
          <dt>Next station</dt>
          <dd>{next && <button type="button" onClick={() => onSelect(next.id, next.coordinates)}>{next.name}</button>}</dd>
        </div>
        <div>
          <dt>Scheduled arrival</dt>
          <dd>{clockLabel(arrivalTime)} IST{arrivalTime >= SECONDS_PER_DAY && ' · next day'}</dd>
        </div>
      </dl>
    </>
  );
}

export default function NetworkPanel({
  network, routeId, stationId, trainId, train, departures, serviceDate, scheduleTime,
  onScheduleTime, onSelect, onClose,
}) {
  const [query, setQuery] = useState('');
  const title = useRef(null);
  const wasSelected = useRef(false);
  const station = network?.stationsById.get(stationId);
  const selectionId = stationId ?? trainId;

  useEffect(() => {
    if (selectionId || wasSelected.current) title.current?.focus();
    wasSelected.current = Boolean(selectionId);
  }, [selectionId]);

  const search = query.trim().toLowerCase();
  const stations = (network?.stations ?? []).filter((item) => (
    (!routeId || item.routeIds.includes(routeId)) && item.name.toLowerCase().includes(search)
  )).sort((a, b) => Number(b.interchange) - Number(a.interchange) || a.name.localeCompare(b.name));

  return (
    <aside className="network-panel" aria-label="Station directory">
      {station || trainId ? (
        <>
          <button className="back-button" type="button" onClick={onClose}>
            <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M19 12H5m7-7-7 7 7 7" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            All stations
          </button>
          <div className="panel-scroll detail-scroll">
            {station ? (
              <StationDetails station={station} departures={departures} serviceDate={serviceDate}
                scheduleTime={scheduleTime} onScheduleTime={onScheduleTime} routesById={network.routesById} title={title} />
            ) : <TrainDetails train={train} network={network} title={title} onSelect={onSelect} />}
          </div>
        </>
      ) : (
        <>
          <div className="station-tools" data-tour="stations">
            <div className="panel-heading">
              <h2 tabIndex={-1} ref={title}>Stations</h2>
              {network && <span>{stations.length}</span>}
            </div>
            <StationSearch query={query} onSearch={setQuery} />
          </div>
          <div className="panel-scroll">
            {stations.length ? (
              <ul className="network-list">
                {stations.map((item) => (
                  <li key={item.id}>
                    <button type="button" onClick={() => onSelect(item.id, item.coordinates)}>
                      <span className={item.interchange ? 'list-marker list-interchange' : 'list-marker'} aria-hidden="true" />
                      <strong>{item.name}</strong>
                      <span className="row-lines">
                        {item.routeIds.map((id) => <LineBadge key={id} route={network.routesById.get(id)} />)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="panel-message" role="status">
                {network ? 'No stations match your search.' : 'Station data will appear when the timetable loads.'}
              </p>
            )}
          </div>
        </>
      )}
    </aside>
  );
}
