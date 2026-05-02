/* ═══════════════════════════════════════════════════════════════════════════
   connection.js — SQLite database connection + initialization
   Migrates existing users.json data into the database on first run.
   ═══════════════════════════════════════════════════════════════════════════ */

import Database from 'better-sqlite3';
import { readFileSync, existsSync, renameSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DB_PATH = process.env.DATABASE_PATH || join(__dirname, 'tagforge.db');
const SCHEMA_PATH = join(__dirname, 'schema.sql');
const USERS_JSON_PATH = join(__dirname, '..', 'data', 'users.json');

let db;

/**
 * Initialize the database: create tables, migrate existing data.
 */
export function initDB() {
  db = new Database(DB_PATH);

  // Enable WAL mode for better concurrent read performance
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  // Run schema
  const schema = readFileSync(SCHEMA_PATH, 'utf-8');
  db.exec(schema);

  // Migrate users.json → users table (one-time)
  migrateUsersJson();

  console.log('  → DB:      SQLite initialized at', DB_PATH);
  return db;
}

/**
 * Get the database instance.
 */
export function getDB() {
  if (!db) throw new Error('Database not initialized. Call initDB() first.');
  return db;
}

/**
 * Migrate existing users from server/data/users.json into SQLite.
 * Renames the file to users.json.migrated after import.
 */
function migrateUsersJson() {
  if (!existsSync(USERS_JSON_PATH)) return;

  try {
    const raw = readFileSync(USERS_JSON_PATH, 'utf-8');
    const users = JSON.parse(raw);

    if (!Array.isArray(users) || users.length === 0) return;

    const insert = db.prepare(
      `INSERT OR IGNORE INTO users (id, email, password, created_at) VALUES (?, ?, ?, ?)`
    );

    const tx = db.transaction(() => {
      for (const u of users) {
        insert.run(u.id, u.email, u.password, u.createdAt || new Date().toISOString());
      }
    });

    tx();

    // Rename the file so migration doesn't run again
    renameSync(USERS_JSON_PATH, USERS_JSON_PATH + '.migrated');
    console.log(`  → Migrated ${users.length} user(s) from users.json → SQLite`);
  } catch (err) {
    console.warn('  ⚠ users.json migration skipped:', err.message);
  }
}
