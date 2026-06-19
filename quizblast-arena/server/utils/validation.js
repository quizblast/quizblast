const validator = require('validator');
const config = require('../config');

const validation = {
  playerName: (name) => {
    if (typeof name !== 'string') return false;
    const trimmed = name.trim();
    if (trimmed.length < config.MIN_PLAYER_NAME_LENGTH || trimmed.length > config.MAX_PLAYER_NAME_LENGTH) {
      return false;
    }
    // Only alphanumeric, spaces, and common punctuation
    return /^[a-zA-Z0-9\s\-_'.]+$/.test(trimmed);
  },

  roomCode: (code) => {
    if (typeof code !== 'string') return false;
    return /^[A-Z0-9]{6}$/.test(code);
  },

  gameMode: (mode) => {
    const validModes = ['lucky-blocks', 'classic'];
    return validModes.includes(mode);
  },

  answerIndex: (idx, totalAnswers) => {
    return Number.isInteger(idx) && idx >= 0 && idx < totalAnswers;
  },

  coordinates: (x, y) => {
    return (
      typeof x === 'number' && typeof y === 'number' &&
      x >= 0 && x <= 2400 && y >= 0 && y <= 1800
    );
  },

  blockId: (id) => {
    return Number.isInteger(id) && id >= 0;
  }
};

module.exports = validation;
