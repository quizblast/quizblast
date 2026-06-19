const { v4: uuidv4 } = require('uuid');

class Room {
  constructor(code, mode, hostId) {
    this.id = uuidv4();
    this.code = code;
    this.mode = mode;
    this.hostId = hostId;
    this.state = 'lobby'; // lobby, active, ended
    this.players = {};
    this.currentQuestionIndex = 0;
    this.blocks = [];
    this.createdAt = Date.now();
    this.startedAt = null;
    this.endedAt = null;
  }

  addPlayer(playerId, playerName, socketId) {
    this.players[playerId] = {
      id: playerId,
      name: playerName,
      socketId: socketId,
      score: 0,
      x: 1200,
      y: 900,
      joinedAt: Date.now()
    };
  }

  removePlayer(playerId) {
    delete this.players[playerId];
  }

  updatePlayerPosition(playerId, x, y) {
    if (this.players[playerId]) {
      this.players[playerId].x = x;
      this.players[playerId].y = y;
    }
  }

  updatePlayerScore(playerId, points) {
    if (this.players[playerId]) {
      this.players[playerId].score += points;
    }
  }

  getPlayers() {
    return Object.values(this.players);
  }

  getPlayerCount() {
    return Object.keys(this.players).length;
  }

  hasPlayer(playerId) {
    return playerId in this.players;
  }

  getRankings() {
    return this.getPlayers()
      .sort((a, b) => b.score - a.score)
      .map((player, index) => ({
        ...player,
        rank: index + 1
      }));
  }
}

module.exports = Room;
