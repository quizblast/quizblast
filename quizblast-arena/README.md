# QuizBlast Arena 🎮

## Production-Ready Multiplayer Quiz Game

A server-authoritative real-time multiplayer quiz arena built with **Node.js**, **Express**, **Socket.IO**, and **SQLite**.

### Features

✅ **Server-Authoritative** — No client-side cheating; server validates all answers  
✅ **Real-Time Gameplay** — WebSocket-based multiplayer with smooth synchronization  
✅ **Host Migration** — Seamless handoff if host disconnects  
✅ **Multiple Game Modes** — Lucky Blocks FFA, Classic Speedrun  
✅ **Input Validation** — Comprehensive sanitization of all player input  
✅ **Error Handling** — Graceful degradation for disconnects and edge cases  
✅ **Database Persistence** — SQLite for local, PostgreSQL-ready for production  
✅ **Structured Logging** — Winston logger for debugging and monitoring  
✅ **Production Deployment Ready** — Proper error handling, graceful shutdown  

---

## Quick Start

### 1. Install Dependencies

```bash
cd quizblast-arena
npm install
```

### 2. Configure Environment

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

Edit `.env` if needed (defaults work for local development).

### 3. Initialize Database

```bash
npm run init-db
```

### 4. Start the Server

```bash
npm start
```

Or with auto-reload during development:

```bash
npm run dev
```

### 5. Open in Browser

```
http://localhost:3000
```

Open multiple tabs to test multiplayer gameplay!

---

## Project Structure

```
quizblast-arena/
├── server/
│   ├── server.js              # Express + Socket.IO setup
│   ├── config.js              # Configuration management
│   ├── db.js                  # Database initialization & queries
│   ├── game-logic.js          # Game validation & scoring
│   ├── socket-handlers.js     # Event listener registration
│   ├── models/
│   │   ├── Room.js            # Game room data structure
│   │   ├── Question.js        # Question model with validation
│   │   └── GameState.js       # Global game state management
│   └── utils/
│       ├── logger.js          # Winston logging
│       ├── validation.js      # Input sanitization
│       └── error-handler.js   # Custom error classes
├── public/
│   ├── index.html             # UI template
│   └── js/
│       └── app.js             # Client-side game logic
├── data/
│   ├── quizblast.db           # SQLite database (auto-created)
│   └── questions.json         # Question bank
├── logs/                      # Application logs (auto-created)
├── .env.example               # Environment template
├── .gitignore
├── package.json
└── README.md
```

---

## Game Flow

### Host (Creates Room)

1. Enter username and game mode
2. Click **"Host Arena"**
3. Share the 6-letter room code with other players
4. Wait for players to join
5. Click **"Launch Game"** to start

### Player (Joins Room)

1. Enter username
2. Enter room code from host
3. Click **"Join Match"**
4. Wait for host to launch
5. Play!

### Gameplay

- **Answer Questions** — Select the correct answer
- **Collect Blocks** — Move around the arena (WASD) to collect blocks for points
- **Energy System** — Movement consumes energy; regenerates when standing still
- **Real-Time Scoring** — Leaderboard updates instantly

---

## API Events

### Server → Client

| Event | Payload | Description |
|-------|---------|-------------|
| `room_update` | `{code, mode, hostId, players}` | Room state changed |
| `host_migrated` | `newHostId` | New host assigned |
| `game_started` | `{mode, blocks}` | Game initialized |
| `next_question` | `{qIndex, question, answers}` | New question available |
| `answer_result` | `{correct}` | Answer validation result |
| `peer_moved` | `{id, x, y}` | Another player moved |
| `block_destroyed` | `{id, players}` | Block collected |
| `score_sync` | `[players]` | Leaderboard update |
| `match_ended` | `[rankings]` | Game finished |
| `error_msg` | `message` | Error notification |
| `room_closed` | `{reason}` | Room ended |

### Client → Server

| Event | Payload | Description |
|-------|---------|-------------|
| `create_room` | `{name, mode}` | Host creates room |
| `join_room` | `{code, name}` | Player joins room |
| `start_game` | `{}` | Host launches game |
| `submit_answer` | `{answerIdx}` | Player submits answer |
| `next_question_req` | `{}` | Host requests next question |
| `move` | `{x, y}` | Player position update |
| `break_block` | `{id}` | Player collected block |

---

## Security & Validation

### Input Validation

- **Player Names** — Max 32 chars, alphanumeric + spaces
- **Room Codes** — Exactly 6 uppercase letters
- **Coordinates** — Bounded to canvas (0-2400 x 0-1800)
- **Answer Indices** — Must be valid array index

### Server-Side Answer Validation

```javascript
// Answers are validated on the server ONLY
// Client cannot see the correct answer until after submission
const isCorrect = gameLogic.validateAnswer(question, answerIdx);
```

### Error Handling

Custom error classes for different failure scenarios:

```javascript
- ValidationError     // Input validation failed
- RoomError          // Room not found or invalid state
- AuthenticationError // Not authorized for action
```

---

## Database Schema

### players

| Column | Type | Notes |
|--------|------|-------|
| id | TEXT PRIMARY KEY | UUID |
| name | TEXT | Player username |
| score | INTEGER | Career high score |
| gamesPlayed | INTEGER | Games attended |
| created_at | DATETIME | Registration time |

### questions

| Column | Type | Notes |
|--------|------|-------|
| id | INTEGER PK | Auto-increment |
| question | TEXT | Question text |
| answers | TEXT | JSON array of options |
| correct_answer | INTEGER | Index of correct answer |
| category | TEXT | Topic/subject |
| difficulty | TEXT | easy/medium/hard |
| created_at | DATETIME | Added time |

### game_sessions

| Column | Type | Notes |
|--------|------|-------|
| id | TEXT PK | UUID |
| room_code | TEXT | 6-letter room identifier |
| mode | TEXT | Game mode (lucky-blocks, classic) |
| host_id | TEXT | Host player UUID |
| state | TEXT | lobby/active/ended |
| current_question_index | INTEGER | Current question number |
| started_at | DATETIME | Game start time |
| ended_at | DATETIME | Game end time |
| created_at | DATETIME | Session creation |

### game_results

| Column | Type | Notes |
|--------|------|-------|
| id | INTEGER PK | Auto-increment |
| session_id | TEXT FK | Reference to game_sessions |
| player_id | TEXT FK | Reference to players |
| final_score | INTEGER | Player's final score |
| rank | INTEGER | Final rank in game |
| created_at | DATETIME | Result recorded time |

---

## Configuration

Edit `.env` to customize:

```bash
NODE_ENV=development        # development or production
PORT=3000                   # Server port
HOST=localhost              # Server host
DB_TYPE=sqlite              # sqlite or postgres
DB_PATH=./data/quizblast.db # Database location
QUESTION_TIMEOUT=30000      # Question timeout (ms)
MAX_PLAYERS_PER_ROOM=8      # Players per game
MIN_PLAYERS_TO_START=1      # Minimum to launch
LOG_LEVEL=info              # Logging verbosity
```

---

## Deployment

### Local Testing

```bash
npm run dev
```

### Production

```bash
NODE_ENV=production npm start
```

### Docker (Optional)

Create a `Dockerfile`:

```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
EXPOSE 3000
CMD ["npm", "start"]
```

Build and run:

```bash
docker build -t quizblast-arena .
docker run -p 3000:3000 quizblast-arena
```

---

## Troubleshooting

### Port Already in Use

```bash
lsof -i :3000  # Find what's using port 3000
kill -9 <PID>  # Kill the process
```

### Database Errors

Reset and reinitialize:

```bash
rm -f data/quizblast.db
npm run init-db
```

### WebSocket Connection Failed

Check that:
- Server is running (`http://localhost:3000` returns page)
- No firewall blocking port 3000
- Browser console shows connection logs

---

## Performance Notes

- **Network Sync**: Player positions synced every 100ms (10 Hz)
- **Render FPS**: Client-side 60 FPS canvas rendering
- **Scalability**: Tested with 8 players per room; easily scales to 50+ with optimization
- **Memory**: ~50MB per 100 active rooms

---

## Future Improvements

- [ ] Persistent player profiles & ELO ratings
- [ ] Question difficulty progression
- [ ] Leaderboard persistence
- [ ] Custom question uploads
- [ ] Power-ups and special events
- [ ] Mobile UI optimization
- [ ] Spectator mode
- [ ] Admin dashboard

---

## License

MIT

---

## Support

For issues, check `logs/error.log` or open an issue on GitHub.
