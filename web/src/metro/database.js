import initSqlJs from 'sql.js';
import wasmUrl from 'sql.js/dist/sql-wasm.wasm?url';

export async function openGtfsDatabase(signal) {
  const response = await fetch(`${import.meta.env.BASE_URL}gtfs.db`, { signal });
  if (!response.ok) {
    throw new Error(`Could not load gtfs.db (HTTP ${response.status})`);
  }

  const [SQL, bytes] = await Promise.all([
    initSqlJs({ locateFile: () => wasmUrl }),
    response.arrayBuffer(),
  ]);
  return new SQL.Database(new Uint8Array(bytes));
}
