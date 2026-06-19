class GameState {
  constructor() {
    this.rooms = {};
    this.playerToRoom = {}; // Maps playerId to roomCode
  }

  createRoom(code, mode, hostId) {
    const Room = require('./Room');
    const room = new Room(code, mode, hostId);
    this.rooms[code] = room;
    return room;
  }

  getRoom(code) {
    return this.rooms[code];
  }

  removeRoom(code) {
    if (this.rooms[code]) {
      const room = this.rooms[code];
      Object.keys(room.players).forEach(playerId => {
        delete this.playerToRoom[playerId];
      });
      delete this.rooms[code];
      return true;
    }
    return false;
  }

  addPlayerToRoom(playerId, roomCode) {
    this.playerToRoom[playerId] = roomCode;
  }

  removePlayerFromRoom(playerId) {
    delete this.playerToRoom[playerId];
  }

  getPlayerRoom(playerId) {
    const roomCode = this.playerToRoom[playerId];
    return roomCode ? this.rooms[roomCode] : null;
  }

  getRoomCount() {
    return Object.keys(this.rooms).length;
  }

  getActiveRoomCount() {
    return Object.values(this.rooms).filter(r => r.state === 'active').length;
  }

  getAllRooms() {
    return Object.values(this.rooms);
  }
}

module.exports = new GameState();
