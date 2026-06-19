require('dotenv').config();

const config = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: parseInt(process.env.PORT || '3000', 10),
  HOST: process.env.HOST || 'localhost',
  
  // Database
  DB_TYPE: process.env.DB_TYPE || 'sqlite',
  DB_PATH: process.env.DB_PATH || './data/quizblast.db',
  DB_URL: process.env.DATABASE_URL,
  
  // Game
  QUESTION_TIMEOUT: parseInt(process.env.QUESTION_TIMEOUT || '30000', 10),
  MAX_PLAYERS_PER_ROOM: parseInt(process.env.MAX_PLAYERS_PER_ROOM || '8', 10),
  MIN_PLAYERS_TO_START: parseInt(process.env.MIN_PLAYERS_TO_START || '1', 10),
  NETWORK_SYNC_INTERVAL: 100, // ms
  
  // Logging
  LOG_LEVEL: process.env.LOG_LEVEL || 'info',
  
  // Validation
  MAX_PLAYER_NAME_LENGTH: 32,
  MIN_PLAYER_NAME_LENGTH: 1,
  ROOM_CODE_LENGTH: 6,
};

module.exports = config;
