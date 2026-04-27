import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';
import { DB_PATH } from '../config';

let db: Database.Database;

function getDb(): Database.Database {
  if (db) return db;

  db = new Database(DB_PATH);

  // Read and execute schema
  const schemaPath = path.resolve(__dirname, 'schema.sql');
  const schema = fs.readFileSync(schemaPath, 'utf-8');
  db.exec(schema);

  return db;
}

export { getDb };
export default getDb();
