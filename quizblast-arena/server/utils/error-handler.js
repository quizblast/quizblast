class GameError extends Error {
  constructor(message, code = 'GAME_ERROR') {
    super(message);
    this.name = 'GameError';
    this.code = code;
  }
}

class ValidationError extends GameError {
  constructor(message) {
    super(message, 'VALIDATION_ERROR');
    this.name = 'ValidationError';
  }
}

class RoomError extends GameError {
  constructor(message, code = 'ROOM_ERROR') {
    super(message, code);
    this.name = 'RoomError';
  }
}

class AuthenticationError extends GameError {
  constructor(message) {
    super(message, 'AUTH_ERROR');
    this.name = 'AuthenticationError';
  }
}

module.exports = {
  GameError,
  ValidationError,
  RoomError,
  AuthenticationError
};
