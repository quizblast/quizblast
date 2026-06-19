const socket = io();

let myId = null, isHost = false, localScore = 0, currentMode = 'lucky-blocks';
let localPos = { x: 1200, y: 900, speed: 4.5 }, localEnergy = 100;
let keys = {}, blocks = [], peers = {};
let canvas, ctx, animationFrameId, networkInterval;

canvas = document.getElementById('game-canvas');
ctx = canvas?.getContext('2d');

// Keyboard input
window.addEventListener('keydown', e => {
  if (['w', 'a', 's', 'd'].includes(e.key.toLowerCase())) {
    keys[e.key.toLowerCase()] = true;
  }
});
window.addEventListener('keyup', e => {
  if (['w', 'a', 's', 'd'].includes(e.key.toLowerCase())) {
    keys[e.key.toLowerCase()] = false;
  }
});

// UI Functions
function createArena() {
  const name = document.getElementById('host-name').value.trim();
  if (!name) {
    alert('Please enter a username');
    return;
  }
  const mode = document.getElementById('select-mode').value;
  socket.emit('create_room', { name, mode });
}

function joinArena() {
  const name = document.getElementById('player-name').value.trim();
  const code = document.getElementById('room-code').value.trim().toUpperCase();
  
  if (!name) {
    alert('Please enter a username');
    return;
  }
  if (!code || code.length !== 6) {
    alert('Please enter a valid 6-letter code');
    return;
  }
  
  socket.emit('join_room', { code, name });
}

function launchMatch() {
  socket.emit('start_game', {});
}

// Socket Event Handlers
socket.on('connect', () => {
  console.log('Connected to server');
});

socket.on('disconnect', () => {
  console.log('Disconnected from server');
});

socket.on('room_update', ({ code, mode, hostId, players }) => {
  myId = socket.id;
  isHost = hostId === myId;
  currentMode = mode;
  
  switchView('view-lobby');
  document.getElementById('display-code').innerText = code;
  document.getElementById('lobby-players').innerHTML = players
    .map(p => `<div class="p-2 bg-slate-900 text-slate-300 font-bold text-xs rounded-lg mb-1">👤 ${p.name}</div>`)
    .join('');
  
  if (isHost) {
    document.getElementById('launch-btn').classList.remove('hidden');
    document.getElementById('wait-msg').classList.add('hidden');
  } else {
    document.getElementById('launch-btn').classList.add('hidden');
    document.getElementById('wait-msg').classList.remove('hidden');
  }
});

socket.on('host_migrated', (newHostId) => {
  isHost = newHostId === socket.id;
  if (isHost) {
    console.log('You are now the host');
    document.getElementById('launch-btn').classList.remove('hidden');
    document.getElementById('wait-msg').classList.add('hidden');
  }
});

socket.on('game_started', ({ mode, blocks: initialBlocks }) => {
  currentMode = mode;
  blocks = initialBlocks;
  peers = {};
  switchView('view-gameplay');
  
  const spatial = currentMode === 'lucky-blocks';
  document.getElementById('canvas-box').classList.toggle('hidden', !spatial);
  
  if (spatial) {
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    
    networkInterval = setInterval(() => {
      socket.emit('move', { x: localPos.x, y: localPos.y });
    }, 100);
    
    requestAnimationFrame(renderEngine);
  }
});

socket.on('next_question', ({ qIndex, question, answers }) => {
  document.getElementById('question-display').innerText = question;
  document.getElementById('answers-box').innerHTML = answers
    .map((ans, i) => `
      <button onclick="submitAnswer(${i})" class="w-full p-3.5 bg-slate-800 hover:border-indigo-500 border border-slate-700 rounded-xl text-xs font-bold text-white transition-all">${ans}</button>
    `)
    .join('');
});

function submitAnswer(idx) {
  socket.emit('submit_answer', { answerIdx: idx });
  // Disable buttons while waiting for result
  document.querySelectorAll('#answers-box button').forEach(btn => {
    btn.disabled = true;
    btn.opacity = 0.5;
  });
}

socket.on('answer_result', ({ correct }) => {
  if (correct) {
    localScore += 100;
    localEnergy = Math.min(100, localEnergy + 50);
    document.getElementById('hud-score').innerText = localScore;
  }
  document.getElementById('answers-box').innerHTML = `
    <div class="col-span-2 p-4 text-center font-bold text-xs text-slate-400 animate-pulse">
      ${correct ? '✅ Correct!' : '❌ Incorrect'} Awaiting next question...
    </div>
  `;
  
  // Host advances to next question
  if (isHost) {
    setTimeout(() => socket.emit('next_question_req', {}), 2000);
  }
});

socket.on('peer_moved', ({ id, x, y }) => {
  if (!peers[id]) {
    peers[id] = { x, y, tx: x, ty: y };
  }
  peers[id].tx = x;
  peers[id].ty = y;
});

socket.on('block_destroyed', ({ id, players }) => {
  blocks = blocks.filter(b => b.id !== id);
  const me = players.find(p => p.id === socket.id);
  if (me) {
    localScore = me.score;
    document.getElementById('hud-score').innerText = me.score;
  }
});

socket.on('score_sync', (players) => {
  const me = players.find(p => p.id === socket.id);
  if (me) {
    localScore = me.score;
    document.getElementById('hud-score').innerText = me.score;
  }
});

socket.on('match_ended', (results) => {
  clearInterval(networkInterval);
  cancelAnimationFrame(animationFrameId);
  switchView('view-leaderboard');
  
  const medals = ['🥇', '🥈', '🥉'];
  document.getElementById('podium-results').innerHTML = results
    .map((r, i) => `
      <div class="p-3 bg-slate-900 border border-slate-800 rounded-xl flex justify-between">
        <span class="text-xs font-bold text-white">${medals[i] || '#' + (i + 1)} ${r.name}</span>
        <span class="text-xs font-bold text-indigo-400">${r.score} pts</span>
      </div>
    `)
    .join('');
});

socket.on('error_msg', (msg) => {
  alert(`Error: ${msg}`);
  console.error('Socket error:', msg);
});

socket.on('room_closed', ({ reason }) => {
  alert(`Room closed: ${reason}`);
  location.reload();
});

// Canvas Functions
function resizeCanvas() {
  if (!canvas) return;
  const box = document.getElementById('canvas-box');
  canvas.width = box.clientWidth;
  canvas.height = box.clientHeight;
}

function renderEngine() {
  let moving = false;
  const currentSpd = localEnergy > 0 ? localPos.speed : 1.5;

  if (keys.w) {
    localPos.y -= currentSpd;
    moving = true;
  }
  if (keys.s) {
    localPos.y += currentSpd;
    moving = true;
  }
  if (keys.a) {
    localPos.x -= currentSpd;
    moving = true;
  }
  if (keys.d) {
    localPos.x += currentSpd;
    moving = true;
  }

  // Boundary checking
  localPos.x = Math.max(20, Math.min(2380, localPos.x));
  localPos.y = Math.max(20, Math.min(1780, localPos.y));

  // Energy decay
  if (moving) {
    localEnergy = Math.max(0, localEnergy - 0.15);
    document.getElementById('energy-gauge').style.width = `${localEnergy}%`;
    
    // Block collision detection
    blocks.forEach(b => {
      if (Math.hypot(localPos.x - b.x, localPos.y - b.y) < 25) {
        socket.emit('break_block', { id: b.id });
      }
    });
  } else {
    // Energy regeneration
    localEnergy = Math.min(100, localEnergy + 0.05);
    document.getElementById('energy-gauge').style.width = `${localEnergy}%`;
  }

  // Camera positioning
  let camX = canvas.width / 2 - localPos.x;
  let camY = canvas.height / 2 - localPos.y;

  // Clear canvas
  ctx.fillStyle = '#070a12';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.translate(camX, camY);

  // Draw blocks
  ctx.fillStyle = '#eab308';
  blocks.forEach(b => {
    ctx.fillRect(b.x - 12, b.y - 12, 24, 24);
  });

  // Draw remote players (with LERP interpolation)
  ctx.fillStyle = '#3b82f6';
  Object.keys(peers).forEach(id => {
    const p = peers[id];
    p.x += (p.tx - p.x) * 0.25;
    p.y += (p.ty - p.y) * 0.25;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 14, 0, Math.PI * 2);
    ctx.fill();
  });

  // Draw local player
  ctx.fillStyle = '#6366f1';
  ctx.beginPath();
  ctx.arc(localPos.x, localPos.y, 14, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  animationFrameId = requestAnimationFrame(renderEngine);
}

function switchView(id) {
  ['view-dashboard', 'view-lobby', 'view-gameplay', 'view-leaderboard'].forEach(v => {
    document.getElementById(v).classList.add('hidden');
  });
  document.getElementById(id).classList.remove('hidden');
}

// Initialize
switchView('view-dashboard');
