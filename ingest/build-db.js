import { parse } from 'csv-parse';
import { createReadStream } from 'node:fs';
import { mkdtemp, rename, rm } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import sqlite3 from 'sqlite3';
import { indexes, tables } from './schema.js';

const feedDir = fileURLToPath(new URL('./feed/', import.meta.url));
const outputPath = process.argv[2]
  ? resolve(process.argv[2])
  : fileURLToPath(new URL('../web/public/gtfs.db', import.meta.url));

function run(db, sql, values = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, values, (error) => error ? reject(error) : resolve());
  });
}

async function importTable(db, { filename, createSql }) {
  const table = filename.slice(0, -4);
  await run(db, createSql);

  let rowCount = 0;
  let insertSql;
  await pipeline(
    createReadStream(join(feedDir, filename)),
    parse({ columns: true, trim: true, bom: true }),
    async (records) => {
      for await (const record of records) {
        if (!insertSql) {
          const keys = Object.keys(record);
          const columns = keys.map((key) => `"${key.replaceAll('"', '""')}"`);
          const placeholders = keys.map(() => '?');
          insertSql = `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${placeholders.join(', ')})`;
        }
        await run(db, insertSql, Object.values(record));
        rowCount++;
      }
    },
  );
  console.log(`Imported ${rowCount} rows into ${table}.`);
}

async function writeDatabase(filePath) {
  const db = await new Promise((resolve, reject) => {
    const database = new sqlite3.Database(filePath, (error) => {
      if (error) reject(error);
      else resolve(database);
    });
  });

  try {
    await run(db, 'BEGIN TRANSACTION');
    for (const table of tables) {
      await importTable(db, table);
    }
    for (const sql of indexes) {
      await run(db, sql);
    }
    await run(db, 'COMMIT');
  } finally {
    await new Promise((resolve, reject) => {
      db.close((error) => error ? reject(error) : resolve());
    });
  }
}

async function buildDatabase() {
  const tempDir = await mkdtemp(join(dirname(outputPath), '.gtfs-build-'));
  const tempFile = join(tempDir, 'gtfs.db');

  try {
    await writeDatabase(tempFile);
    await rename(tempFile, outputPath);
    console.log(`Wrote ${outputPath} with ${tables.length} tables and ${indexes.length} indexes.`);
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
}

buildDatabase().catch((error) => {
  console.error('GTFS import failed:', error.message);
  process.exitCode = 1;
});
