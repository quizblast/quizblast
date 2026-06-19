const { v4: uuidv4 } = require('uuid');
const gameState = require('./models/GameState');
const gameLogic = require('./game-logic');
const validation = require('./utils/validation');
const { ValidationError, RoomError, AuthenticationError } = require('./utils/error-handler');
const logger = require('./utils/logger');
const config = require('./config');
const Room = require('./models/Room');
const { runAsync, getAsync, allAsync } = require('./db');

const socketSessions = {}; // Track socket session metadata
let networkSyncInterval = null;

const generateRoomCode = () => {
  return Math.random().toString(36).substr(2, config.ROOM_CODE_LENGTH).toUpperCase();
};

const registerHandlers = (io, socket) => {
  socketSessions[socket.id] = { playerId: null, roomCode: null };

  // CREATE_ROOM: Host initializes a new game
  socket.on('create_room', async (data) => {
    try {
      const { name, mode } = data;

      if (!validation.playerName(name)) {
        throw new ValidationError('Invalid player name');
      }
      if (!validation.gameMode(mode)) {
        throw new ValidationError('Invalid game mode');
      }

      const playerId = uuidv4();
      let roomCode = generateRoomCode();
      while (gameState.getRoom(roomCode)) {
        roomCode = generateRoomCode();
      }

      const room = gameState.createRoom(roomCode, mode, playerId);
      room.addPlayer(playerId, name, socket.id);
      gameState.addPlayerToRoom(playerId, roomCode);

      socketSessions[socket.id].playerId = playerId;
      socketSessions[socket.id].roomCode = roomCode;

      socket.join(roomCode);

      logger.info(`Room created: ${roomCode} (mode: ${mode}, host: ${playerId})`);

      io.to(roomCode).emit('room_update', {
        code: roomCode,
        mode: room.mode,
        hostId: room.hostId,
        players: room.getPlayers()
      });
    } catch (err) {
      logger.error('Error creating room:', err);
      socket.emit('error_msg', err.message || 'Failed to create room');
    }
  });

  // JOIN_ROOM: Player joins existing game
  socket.on('join_room', async (data) => {
    try {
      const { code, name } = data;

      if (!validation.roomCode(code)) {
        throw new ValidationError('Invalid room code format');
      }
      if (!validation.playerName(name)) {
        throw new ValidationError('Invalid player name');
      }

      const room = gameState.getRoom(code);
      if (!room) {
        throw new RoomError('Room not found', 'ROOM_NOT_FOUND');
      }
      if (room.state !== 'lobby') {
        throw new RoomError('Game has already started', 'GAME_STARTED');
      }
      if (room.getPlayerCount() >= config.MAX_PLAYERS_PER_ROOM) {
        throw new RoomError('Room is full', 'ROOM_FULL');
      }

      const playerId = uuidv4();
      room.addPlayer(playerId, name, socket.id);
      gameState.addPlayerToRoom(playerId, code);

      socketSessions[socket.id].playerId = playerId;
      socketSessions[socket.id].roomCode = code;

      socket.join(code);

      logger.info(`Player joined room: ${code} (player: ${playerId})`);

      io.to(code).emit('room_update', {
        code: room.code,
        mode: room.mode,
        hostId: room.hostId,
        players: room.getPlayers()
      });
    } catch (err) {
      logger.error('Error joining room:', err);
      socket.emit('error_msg', err.message || 'Failed to join room');
    }
  });

  // START_GAME: Host launches the match
  socket.on('start_game', async (data) => {
    try {
      const { roomCode } = socketSessions[socket.id];
      const room = gameState.getRoom(roomCode);

      if (!room) {
        throw new RoomError('Room not found');
      }
      if (room.hostId !== socketSessions[socket.id].playerId) {
        throw new AuthenticationError('Only host can start game');
      }
      if (room.getPlayerCount() < config.MIN_PLAYERS_TO_START) {
        throw new ValidationError(`Need at least ${config.MIN_PLAYERS_TO_START} player(s) to start`);
      }

      room.state = 'active';
      room.startedAt = Date.now();
      room.blocks = gameLogic.generateBlocks();
      room.currentQuestionIndex = 0;

      logger.info(`Game started in room: ${roomCode}`);

      io.to(roomCode).emit('game_started', {
        mode: room.mode,
        blocks: room.blocks
      });

      // Send first question
      await sendNextQuestion(io, roomCode, room);
    } catch (err) {
      logger.error('Error starting game:', err);
      socket.emit('error_msg', err.message || 'Failed to start game');
    }
  });

  // SUBMIT_ANSWER: Player submits answer
  socket.on('submit_answer', async (data) => {
    try {
      const { answerIdx } = data;
      const { playerId, roomCode } = socketSessions[socket.id];
      const room = gameState.getRoom(roomCode);

      if (!room || room.state !== 'active') {
        throw new RoomError('Game is not active');
      }

      const question = await gameLogic.getQuestion(room.currentQuestionIndex);
      if (!question) {
        throw new ValidationError('Question not found');
      }

      if (!validation.answerIndex(answerIdx, question.answers.length)) {
        throw new ValidationError('Invalid answer index');
      }

      const isCorrect = gameLogic.validateAnswer(question, answerIdx);
      if (isCorrect) {
        const points = gameLogic.getCorrectAnswerPoints(question.difficulty);
        room.updatePlayerScore(playerId, points);
      }

      socket.emit('answer_result', { correct: isCorrect });
      io.to(roomCode).emit('score_sync', room.getPlayers());
    } catch (err) {
      logger.error('Error submitting answer:', err);
      socket.emit('error_msg', err.message || 'Failed to submit answer');
    }
  });

  // NEXT_QUESTION_REQ: Host requests next question
  socket.on('next_question_req', async (data) => {
    try {
      const { roomCode } = socketSessions[socket.id];
      const room = gameState.getRoom(roomCode);

      if (!room) {
        throw new RoomError('Room not found');
      }
      if (room.hostId !== socketSessions[socket.id].playerId) {
        throw new AuthenticationError('Only host can advance questions');
      }

      room.currentQuestionIndex++;
      await sendNextQuestion(io, roomCode, room);
    } catch (err) {
      logger.error('Error requesting next question:', err);
      socket.emit('error_msg', err.message || 'Failed to get next question');
    }
  });

  // MOVE: Player position update
  socket.on('move', async (data) => {
    try {
      const { x, y } = data;
      const { playerId, roomCode } = socketSessions[socket.id];
      const room = gameState.getRoom(roomCode);

      if (!room || room.state !== 'active') return;

      if (!validation.coordinates(x, y)) {
        logger.warn(`Invalid coordinates from ${playerId}: ${x}, ${y}`);
        return;
      }

      room.updatePlayerPosition(playerId, x, y);
      socket.to(roomCode).emit('peer_moved', { id: playerId, x, y });
    } catch (err) {
      logger.error('Error processing move:', err);
    }
  });

  // BREAK_BLOCK: Player collides with block
  socket.on('break_block', async (data) => {
    try {
      const { id } = data;
      const { playerId, roomCode } = socketSessions[socket.id];
      const room = gameState.getRoom(roomCode);

      if (!room || room.state !== 'active') return;

      if (!validation.blockId(id)) {
        logger.warn(`Invalid block ID from ${playerId}: ${id}`);
        return;
      }

      const blockExists = room.blocks.some(b => b.id === id);
      if (!blockExists) return;

      room.blocks = room.blocks.filter(b => b.id !== id);
      room.updatePlayerScore(playerId, gameLogic.getBlockPoints);

      io.to(roomCode).emit('block_destroyed', {
        id,
        players: room.getPlayers()
      });
    } catch (err) {
      logger.error('Error breaking block:', err);
    }
  });

  // DISCONNECT: Handle player disconnection
  socket.on('disconnect', async () => {
    try {
      const { playerId, roomCode } = socketSessions[socket.id];
      if (!roomCode) return;

      const room = gameState.getRoom(roomCode);
      if (!room) return;

      room.removePlayer(playerId);
      gameState.removePlayerFromRoom(playerId);

      logger.info(`Player disconnected from room: ${roomCode} (player: ${playerId})`);

      // Host migration
      if (room.hostId === playerId) {
        const newHostId = gameLogic.migrateHost(room);
        if (newHostId) {
          io.to(roomCode).emit('host_migrated', newHostId);
          logger.info(`Host migrated in room ${roomCode} to ${newHostId}`);
        } else {
          // No players left, end game
          gameState.removeRoom(roomCode);
          io.to(roomCode).emit('room_closed', { reason: 'Host disconnected with no players' });
          logger.info(`Room deleted: ${roomCode}`);
          return;
        }
      }

      if (room.getPlayerCount() > 0) {
        io.to(roomCode).emit('room_update', {
          code: room.code,
          mode: room.mode,
          hostId: room.hostId,
          players: room.getPlayers()
        });
      }
    } catch (err) {
      logger.error('Error handling disconnect:', err);
    } finally {
      delete socketSessions[socket.id];
    }
  });
};

const sendNextQuestion = async (io, roomCode, room) => {
  try {
    const questions = await gameLogic.loadQuestions();
    if (room.currentQuestionIndex >= questions.length) {
      // Game ended
      room.state = 'ended';
      room.endedAt = Date.now();
      io.to(roomCode).emit('match_ended', room.getRankings());
      
      // Clean up room after a delay
      setTimeout(() => {
        gameState.removeRoom(roomCode);
      }, 5000);
      return;
    }

    const question = questions[room.currentQuestionIndex];
    io.to(roomCode).emit('next_question', {
      qIndex: room.currentQuestionIndex,
      question: question.question,
      answers: question.answers
    });
  } catch (err) {
    logger.error('Error sending question:', err);
  }
};

module.exports = {
  registerHandlers
};
