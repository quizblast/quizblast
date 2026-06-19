const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
require('dotenv').config();

const config = require('./config');
const logger = require('./utils/logger');
const socketHandlers = require('./socket-handlers');
const { initializeDatabase } = require('./db');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' },
  transports: ['websocket', 'polling']
});

// Middleware
app.use(express.static(path.join(__dirname, '../public')));
app.use(express.json());

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Serve index.html for all routes
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/index.html'));
});

// Error handling middleware
app.use((err, req, res, next) => {
  logger.error('Express error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

// Socket.IO connection handler
io.on('connection', (socket) => {
  logger.info(`Client connected: ${socket.id}`);
  
  try {
    socketHandlers.registerHandlers(io, socket);
  } catch (err) {
    logger.error(`Error registering handlers for ${socket.id}:`, err);
    socket.emit('error_msg', 'Failed to establish game connection');
  }

  socket.on('disconnect', () => {
    logger.info(`Client disconnected: ${socket.id}`);
  });
});

// Initialize and start server
const PORT = config.PORT;
const HOST = config.HOST;

initializeDatabase()
  .then(() => {
    server.listen(PORT, HOST, () => {
      logger.info(`🚀 QuizBlast Arena active on http://${HOST}:${PORT}`);
    });
  })
  .catch((err) => {
    logger.error('Failed to initialize database:', err);
    process.exit(1);
  });

// Graceful shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down gracefully...');
  server.close(() => {
    logger.info('Server closed');
    process.exit(0);
  });
});

module.exports = { app, server, io };
