const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');
const config = require('./config');
const logger = require('./utils/logger');

let db = null;

const initializeDatabase = () => {
  return new Promise((resolve, reject) => {
    const dataDir = path.dirname(config.DB_PATH);
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }

    db = new sqlite3.Database(config.DB_PATH, (err) => {
      if (err) {
        logger.error('Failed to connect to database:', err);
        reject(err);
        return;
      }
      logger.info('Connected to SQLite database');
      createTables().then(resolve).catch(reject);
    });
  });
};

const createTables = () => {
  return new Promise((resolve, reject) => {
    db.serialize(() => {
      // Players table
      db.run(
        `CREATE TABLE IF NOT EXISTS players (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          score INTEGER DEFAULT 0,
          gamesPlayed INTEGER DEFAULT 0,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`,
        (err) => {
          if (err) {
            logger.error('Failed to create players table:', err);
            reject(err);
          }
        }
      );

      // Questions table
      db.run(
        `CREATE TABLE IF NOT EXISTS questions (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          question TEXT NOT NULL,
          answers TEXT NOT NULL,
          correct_answer INTEGER NOT NULL,
          category TEXT,
          difficulty TEXT DEFAULT 'medium',
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`,
        (err) => {
          if (err) {
            logger.error('Failed to create questions table:', err);
            reject(err);
          }
        }
      );

      // Game sessions table
      db.run(
        `CREATE TABLE IF NOT EXISTS game_sessions (
          id TEXT PRIMARY KEY,
          room_code TEXT NOT NULL,
          mode TEXT NOT NULL,
          host_id TEXT NOT NULL,
          state TEXT DEFAULT 'lobby',
          current_question_index INTEGER DEFAULT 0,
          started_at DATETIME,
          ended_at DATETIME,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`,
        (err) => {
          if (err) {
            logger.error('Failed to create game_sessions table:', err);
            reject(err);
          }
        }
      );

      // Game results table
      db.run(
        `CREATE TABLE IF NOT EXISTS game_results (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          session_id TEXT NOT NULL,
          player_id TEXT NOT NULL,
          final_score INTEGER,
          rank INTEGER,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (session_id) REFERENCES game_sessions(id),
          FOREIGN KEY (player_id) REFERENCES players(id)
        )`,
        (err) => {
          if (err) {
            logger.error('Failed to create game_results table:', err);
            reject(err);
          } else {
            logger.info('Database tables initialized');
            resolve();
          }
        }
      );
    });
  });
};

const getDatabase = () => db;

const runAsync = (query, params = []) => {
  return new Promise((resolve, reject) => {
    db.run(query, params, function(err) {
      if (err) reject(err);
      else resolve({ id: this.lastID, changes: this.changes });
    });
  });
};

const getAsync = (query, params = []) => {
  return new Promise((resolve, reject) => {
    db.get(query, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
};

const allAsync = (query, params = []) => {
  return new Promise((resolve, reject) => {
    db.all(query, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows || []);
    });
  });
};

module.exports = {
  initializeDatabase,
  getDatabase,
  runAsync,
  getAsync,
  allAsync
};
