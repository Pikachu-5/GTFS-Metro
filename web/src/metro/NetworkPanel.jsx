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
    <section className="line-picker" aria-labelledby="lines-title">
      <div className="section-header">
        <h2 id="lines-title">Lines</h2>
        <button type="button" className="all-lines" aria-pressed={!routeId} onClick={() => onChange(null)}>
          All lines
        </button>
      </div>
      <div className="line-buttons" role="group" aria-label="Filter by line">
        {routes.map((route) => (
          <button
            key={route.id} type="button" className="line-button"
            aria-pressed={route.id === routeId} style={{ '--line-color': route.color }}
            onClick={() => onChange(route.id === routeId ? null : route.id)}
          >
            <span className="line-code">{route.code}</span>
            <span className="line-description">
              <strong>{route.name} Line</strong>
              <small>{route.origin} – {route.destination}</small>
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}

function StationSearch({ query, onSearch }) {
  const input = useRef(null);
  return (
    <div className="station-search">
      <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
        <circle cx="10.5" cy="10.5" r="5.5" /><path d="m15 15 4 4" strokeLinecap="round" />
      </svg>
      <input
        ref={input} type="text" aria-label="Search stations" placeholder="Search stations"
        value={query} onChange={(event) => onSearch(event.target.value)}
      />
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

function StationDetails({ station, departures, serviceDate, routesById, title }) {
  const { groups, date } = departures;
  return (
    <>
      <h2 className="detail-title" tabIndex={-1} ref={title}>{station.name}</h2>
      <div className="detail-meta">
        {station.interchange && <span>Interchange</span>}
        {station.routeIds.map((id) => <LineBadge key={id} route={routesById.get(id)} />)}
      </div>
      <h3 className="departures-title">Next departures</h3>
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
                <time key={index}>{clockLabel(seconds)}{seconds >= SECONDS_PER_DAY && <sup>+1</sup>}</time>
              ))}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

function TrainDetails({ train, stationsById, routesById, title, onSelect }) {
  if (!train) {
    return (
      <>
        <h2 className="detail-title" tabIndex={-1} ref={title}>Train details</h2>
        <p className="panel-message">This train has no position at the selected time.</p>
      </>
    );
  }
  const { destination, nextStationId, arrivalTime, routeId } = train.properties;
  const nextStation = stationsById.get(nextStationId);
  const route = routesById.get(routeId);
  return (
    <>
      <h2 className="detail-title" tabIndex={-1} ref={title}>Toward {destination}</h2>
      <div className="detail-meta"><LineBadge route={route} /><span>{route.name} Line</span></div>
      <dl className="train-details">
        <div>
          <dt>Next station</dt>
          <dd>
            {nextStation ? (
              <button type="button" onClick={() => onSelect('station', nextStation.id, nextStation.coordinates)}>
                {nextStation.name}
              </button>
            ) : 'Unavailable'}
          </dd>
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
  network, trains, routeId, selection, selectedTrain, departures, serviceDate, onSelect, onClose,
}) {
  const [tab, setTab] = useState('station');
  const [query, setQuery] = useState('');
  const title = useRef(null);
  const wasSelected = useRef(false);
  const station = selection?.kind === 'station' ? network?.stationsById.get(selection.id) : null;
  const trainSelected = selection?.kind === 'train';
  const open = Boolean(station || trainSelected);
  const selectionId = selection?.id;

  useEffect(() => {
    if (selectionId || wasSelected.current) title.current?.focus();
    wasSelected.current = Boolean(selectionId);
  }, [selectionId]);

  if (!network) return null;
  const search = query.trim().toLowerCase();
  const stations = network.stations.filter((item) => (
    (!routeId || item.routeIds.includes(routeId)) && item.name.toLowerCase().includes(search)
  )).sort((a, b) => Number(b.interchange) - Number(a.interchange) || a.name.localeCompare(b.name));
  const visibleTrains = trains.features.filter(({ properties }) => !routeId || properties.routeId === routeId);

  return (
    <aside className="network-panel" aria-label="Network details">
      {open ? (
        <>
          <button className="back-button" type="button" onClick={onClose}>
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M19 12H5m7-7-7 7 7 7" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Back to network
          </button>
          <div className="panel-scroll detail-scroll">
            {station ? (
              <StationDetails station={station} departures={departures} serviceDate={serviceDate}
                routesById={network.routesById} title={title} />
            ) : (
              <TrainDetails train={selectedTrain} stationsById={network.stationsById}
                routesById={network.routesById} title={title} onSelect={onSelect} />
            )}
          </div>
        </>
      ) : (
        <>
          <h2 className="sr-only" tabIndex={-1} ref={title}>Browse the network</h2>
          <div className="network-tabs" role="group" aria-label="Browse the network">
            <button type="button" aria-pressed={tab === 'station'} onClick={() => setTab('station')}>
              Stations <span>{stations.length}</span>
            </button>
            <button type="button" aria-pressed={tab === 'train'} onClick={() => setTab('train')}>
              Trains <span>{visibleTrains.length}</span>
            </button>
          </div>
          {tab === 'station' && <StationSearch query={query} onSearch={setQuery} />}
          <div className="panel-scroll">
            {tab === 'station' ? (
              stations.length ? (
                <ul className="network-list">
                  {stations.map((item) => (
                    <li key={item.id}>
                      <button type="button" onClick={() => onSelect('station', item.id, item.coordinates)}>
                        <span className={item.interchange ? 'list-marker list-interchange' : 'list-marker'} aria-hidden="true" />
                        <strong>{item.name}</strong>
                        <span className="row-lines">
                          {item.routeIds.map((id) => <LineBadge key={id} route={network.routesById.get(id)} />)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : <p className="panel-message">No stations match your search.</p>
            ) : (
              visibleTrains.length ? (
                <ul className="network-list trains-list">
                  {visibleTrains.map(({ geometry, properties }) => {
                    const { id, destination, nextStationId, routeId } = properties;
                    return (
                      <li key={id}>
                        <button type="button" onClick={() => onSelect('train', id, geometry.coordinates)}>
                          <LineBadge route={network.routesById.get(routeId)} />
                          <span>
                            <strong>Toward {destination}</strong>
                            <small>Next {network.stationsById.get(nextStationId)?.name}</small>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ) : <p className="panel-message">No trains are scheduled at this time. Choose a different time on the replay bar.</p>
            )}
          </div>
        </>
      )}
    </aside>
  );
}
