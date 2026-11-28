# GTFS Metro Visualizer

An interactive station map of Hyderabad Metro built with React, Mapbox GL JS, and SQLite. Explore all three lines and 57 stations, view scheduled departures, and watch trains move through the timetable.

![Hyderabad Metro map with three colored lines, directional trains, station search, and timetable replay](docs/screenshots/hyderabad-metro-redacted.png)

*Network overview with directional trains, line filters, station search, and replay.*

<details>
<summary>Ameerpet interchange and upcoming departures</summary>

![Ameerpet station selected on the map with scheduled Red and Blue line departures by destination](docs/screenshots/station-departures-redacted.png)

</details>

<details>
<summary>Help walkthrough</summary>

![The walkthrough highlights replay and explains the time slider, Now button, and train toggle](docs/screenshots/walkthrough-redacted.png)

</details>

## Run locally

Use Node.js 22.12 or later and a [public Mapbox access token](https://docs.mapbox.com/mapbox-gl-js/guides/get-started/use-with-npm/).

Copy [`web/.env.example`](web/.env.example) to `web/.env.local` and set `VITE_MAPBOX_API_KEY` to your public token. Git ignores the local file. Vite reads the token at startup and exposes it to the browser.

**Windows.** Double-click [Start GTFS Metro.cmd](Start%20GTFS%20Metro.cmd) in File Explorer. The launcher installs missing web dependencies and opens the map in your default browser. Keep the launcher window open while using the app.

**Terminal.** From the repository root, install the dependencies and start Vite, then open the URL it prints.

```sh
npm --prefix web ci
npm --prefix web run dev
```

The repository includes the SQLite snapshot. For a production build or a lint check, run these commands from the repository root.

```sh
npm --prefix web run build
npm --prefix web run lint
```

## Explore the map

Filter by line to focus a corridor. Select a station to see upcoming departures in IST or a train to see its direction and next stop.

Drag the timetable slider to jump to a time, use **Play** to replay at 60× speed, or select **Now** to return to the current time. **Show trains** is on by default and remembers your preference. Train positions are estimated from the published GTFS timetable. The clock only shows the date when the daily schedules differ. The bundled feed has distinct weekday, Saturday, and Sunday schedules.

The walkthrough opens the first time the map finishes loading for a browser profile at the app's address. Use **Help** in the header to open it again.

## How it works

1. **Import.** The Node.js importer streams nine GTFS CSV files into SQLite within a transaction and creates five indexes for trip, stop-time, route ID, and shape lookups.
2. **Draw the network.** The browser loads the SQLite snapshot with sql.js (WebAssembly) and sends route shapes, route colors, and parent station locations to Mapbox. The station view uses platform schedules to group upcoming departures by line and destination.
3. **Query the timetable.** SQLite joins platforms, stop times, trips, and the service calendar to find departures and active trains in Hyderabad time. The map interpolates estimated positions along route shapes. Trips scheduled past midnight use the service day when they started.

## Repository layout

| Path | Purpose |
| --- | --- |
| [`web/`](web/) | React and Vite frontend, with the app entry in `src/App.jsx` |
| [`web/src/metro/`](web/src/metro/) | Network data, schedule queries, map layers, and controls |
| [`web/public/gtfs.db`](web/public/gtfs.db) | SQLite snapshot served to the browser |
| [`ingest/`](ingest/) | Node.js importer and SQLite schema |
| [`ingest/feed/`](ingest/feed/) | Hyderabad Metro GTFS source files |
| [`docs/screenshots/`](docs/screenshots/) | Screenshots of the running map |

## Rebuild the database

```sh
npm --prefix ingest ci
npm --prefix ingest run build-db
```

The importer replaces `web/public/gtfs.db` after all tables and indexes are written. The nine imported tables are `agency`, `calendar`, `fare_attributes`, `fare_rules`, `routes`, `shapes`, `stop_times`, `stops`, and `trips`. The source feed also includes the publisher metadata in `feed_info.txt`.

## Data attribution

Contains data provided by Hyderabad Metro Rail Ltd. The bundled feed identifies Open Data Telangana as its publisher. [HMRL open data](https://hmrl.co.in/open-data/) · [Open Data Telangana](https://data.telangana.gov.in/)
