const { allAsync } = require('./db');
const config = require('./config');
const logger = require('./utils/logger');
const Question = require('./models/Question');

const QUESTION_BANK = [
  { question: 'What is the powerhouse of the cell?', answers: ['Nucleus', 'Mitochondria', 'Ribosome', 'Membrane'], correct_answer: 1, category: 'Biology', difficulty: 'easy' },
  { question: 'What is 8 × 7?', answers: ['54', '56', '62', '48'], correct_answer: 1, category: 'Math', difficulty: 'easy' },
  { question: "Which element's chemical symbol is O?", answers: ['Osmium', 'Oganesson', 'Oxygen', 'Gold'], correct_answer: 2, category: 'Chemistry', difficulty: 'easy' },
  { question: 'How many continents are there?', answers: ['5', '6', '7', '8'], correct_answer: 2, category: 'Geography', difficulty: 'easy' },
  { question: 'What is the capital of France?', answers: ['London', 'Berlin', 'Paris', 'Madrid'], correct_answer: 2, category: 'Geography', difficulty: 'easy' },
  { question: 'What is the largest planet in our solar system?', answers: ['Saturn', 'Jupiter', 'Neptune', 'Uranus'], correct_answer: 1, category: 'Space', difficulty: 'easy' },
  { question: 'Who wrote Romeo and Juliet?', answers: ['Jane Austen', 'William Shakespeare', 'Charles Dickens', 'Mark Twain'], correct_answer: 1, category: 'Literature', difficulty: 'medium' },
  { question: 'What year did the Titanic sink?', answers: ['1912', '1915', '1920', '1905'], correct_answer: 0, category: 'History', difficulty: 'medium' }
];

let cachedQuestions = null;

const loadQuestions = async () => {
  try {
    if (!cachedQuestions) {
      cachedQuestions = QUESTION_BANK.map(q => new Question(q));
      logger.info(`Loaded ${cachedQuestions.length} questions from bank`);
    }
    return cachedQuestions;
  } catch (err) {
    logger.error('Error loading questions:', err);
    return QUESTION_BANK.map(q => new Question(q));
  }
};

const getQuestion = async (index) => {
  const questions = await loadQuestions();
  if (index >= 0 && index < questions.length) {
    return questions[index];
  }
  return null;
};

const validateAnswer = (question, answerIndex) => {
  if (!question) return false;
  return question.checkAnswer(answerIndex);
};

const generateBlocks = (count = 40) => {
  return Array.from({ length: count }, (_, i) => ({
    id: i,
    x: 100 + Math.random() * 2200,
    y: 100 + Math.random() * 1600
  }));
};

const calculateBlockCollision = (playerX, playerY, blockX, blockY, radius = 25) => {
  const distance = Math.hypot(playerX - blockX, playerY - blockY);
  return distance < radius;
};

const getCorrectAnswerPoints = (difficulty = 'easy') => {
  const points = {
    easy: 100,
    medium: 150,
    hard: 200
  };
  return points[difficulty] || 100;
};

const getBlockPoints = 50;

const migrateHost = (room) => {
  if (!room) return null;
  const remainingPlayerIds = Object.keys(room.players);
  if (remainingPlayerIds.length > 0) {
    room.hostId = remainingPlayerIds[0];
    return room.hostId;
  }
  return null;
};

module.exports = {
  loadQuestions,
  getQuestion,
  validateAnswer,
  generateBlocks,
  calculateBlockCollision,
  getCorrectAnswerPoints,
  getBlockPoints,
  migrateHost
};
