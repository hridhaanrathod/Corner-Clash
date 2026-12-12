const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');
const Engine = require('./public/shared/engine');
const Roster = require('./public/shared/roster');

const PORT = Number(process.env.PORT) || 3080;
const PUBLIC_DIR = path.join(__dirname, 'public');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.ico': 'image/x-icon'
};

const rooms = new Map();

function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  do {
    code = '';
    for (let i = 0; i < 4; i += 1) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
  } while (rooms.has(code));
  return code;
}

function sendJson(ws, payload) {
  if (ws && ws.readyState === 1) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastRoom(room, payload) {
  const raw = JSON.stringify(payload);
  for (const player of room.players) {
    if (player && player.ws && player.ws.readyState === 1) {
      player.ws.send(raw);
    }
  }
}

function serializeLobby(room) {
  return {
    type: 'room_update',
    code: room.code,
    isPublic: room.isPublic,
    status: room.status,
    players: room.players.map((p, idx) =>
      p
        ? {
            slot: idx,
            name: p.name,
            wrestlerId: p.wrestlerId,
            ready: p.ready,
            rematch: p.rematch
          }
        : null
    )
  };
}

function sanitizeInput(raw) {
  return {
    left: Boolean(raw && raw.left),
    right: Boolean(raw && raw.right),
    up: Boolean(raw && raw.up),
    down: Boolean(raw && raw.down),
    strike: Boolean(raw && raw.strike),
    grapple: Boolean(raw && raw.grapple),
    heavy: Boolean(raw && raw.heavy),
    block: Boolean(raw && raw.block),
    taunt: Boolean(raw && raw.taunt)
  };
}

function compactState(state) {
  return {
    phase: state.phase,
    phaseTimer: Number(state.phaseTimer.toFixed(2)),
    matchTime: Number(state.matchTime.toFixed(2)),
    hitStop: Number(state.hitStop.toFixed(3)),
    cameraShake: Number(state.cameraShake.toFixed(2)),
    cameraZoom: Number(state.cameraZoom.toFixed(3)),
    flashAlpha: Number(state.flashAlpha.toFixed(3)),
    winnerSlot: state.winnerSlot,
    winMethod: state.winMethod,
    callout: state.callout,
    ropes: state.ropes,
    referee: {
      x: Number(state.referee.x.toFixed(1)),
      y: Number(state.referee.y.toFixed(1)),
      facing: state.referee.facing,
      state: state.referee.state,
      count: state.referee.count
    },
    fighters: state.fighters.map((f) => ({
      slot: f.slot,
      profileId: f.profileId,
      name: f.name,
      primaryColor: f.primaryColor,
      secondaryColor: f.secondaryColor,
      skinColor: f.skinColor,
      trimColor: f.trimColor,
      pyroColor: f.pyroColor,
      heightScale: f.heightScale,
      bulkScale: f.bulkScale,
      mask: f.mask,
      hp: Math.round(f.hp),
      maxHp: f.maxHp,
      stamina: Math.round(f.stamina),
      exhausted: f.exhausted,
      hype: Math.round(f.hype),
      x: Number(f.x.toFixed(1)),
      y: Number(f.y.toFixed(1)),
      z: Number(f.z.toFixed(1)),
      vx: Number(f.vx.toFixed(1)),
      vy: Number(f.vy.toFixed(1)),
      facing: f.facing,
      state: f.state,
      stateTimer: Number(f.stateTimer.toFixed(3)),
      stateDuration: Number(f.stateDuration.toFixed(3)),
      animTime: Number(f.animTime.toFixed(3)),
      comboStep: f.comboStep,
      invulnTimer: Number(f.invulnTimer.toFixed(2)),
      parryTimer: Number(f.parryTimer.toFixed(2)),
      activeMove: f.activeMove,
      slamStyle: f.slamStyle,
      slamImpactTime: f.slamImpactTime,
      hitDealt: f.hitDealt,
      kickOutProgress: Math.round(f.kickOutProgress),
      submissionEscape: Math.round(f.submissionEscape || 0),
      koDanger: f.koDanger,
      stats: f.stats
    })),
    events: state.events
  };
}

function startRoomMatch(room) {
  if (!room.players[0] || !room.players[1]) return;
  room.status = 'FIGHTING';
  room.players[0].ready = true;
  room.players[1].ready = true;
  room.players[0].rematch = false;
  room.players[1].rematch = false;

  room.inputs = [Engine.emptyInput(), Engine.emptyInput()];
  room.tapLatch = [Engine.emptyInput(), Engine.emptyInput()];
  room.matchState = Engine.createMatchState({
    mode: 'online',
    matchLength: room.matchLength || 'championship',
    introDuration: 3.8,
    p1Id: room.players[0].wrestlerId,
    p2Id: room.players[1].wrestlerId
  });

  broadcastRoom(room, {
    type: 'match_start',
    code: room.code,
    players: room.players.map((p, idx) => ({
      slot: idx,
      name: p.name,
      wrestlerId: p.wrestlerId
    })),
    state: compactState(room.matchState)
  });

  if (room.tickInterval) clearInterval(room.tickInterval);
  const SUBSTEPS = 2;
  room.tickInterval = setInterval(() => {
    if (!room.matchState || room.status !== 'FIGHTING') return;

    const aggregatedEvents = [];
    for (let s = 0; s < SUBSTEPS; s += 1) {
      const stepInputs = [0, 1].map((slot) => {
        const base = room.inputs[slot];
        const latch = room.tapLatch[slot];
        return {
          left: base.left,
          right: base.right,
          up: base.up,
          down: base.down,
          strike: base.strike || latch.strike,
          grapple: base.grapple || latch.grapple,
          heavy: base.heavy || latch.heavy,
          block: base.block || latch.block
        };
      });
      // Clear tap latches after first substep consumes them
      room.tapLatch[0] = Engine.emptyInput();
      room.tapLatch[1] = Engine.emptyInput();

      Engine.stepMatch(room.matchState, stepInputs, Engine.FIXED_DT);
      if (room.matchState.events.length > 0) {
        aggregatedEvents.push(...room.matchState.events);
      }
    }

    const snap = compactState(room.matchState);
    snap.events = aggregatedEvents;
    broadcastRoom(room, { type: 'state', state: snap });

    if (room.matchState.phase === 'FINISHED') {
      room.status = 'FINISHED';
      clearInterval(room.tickInterval);
      room.tickInterval = null;
      broadcastRoom(room, serializeLobby(room));
    }
  }, 33);
}

function cleanupClientFromRoom(ws) {
  const code = ws.roomCode;
  if (!code) return;
  const room = rooms.get(code);
  ws.roomCode = null;
  if (!room) return;

  const slot = ws.playerSlot;
  ws.playerSlot = null;

  if (room.tickInterval) {
    clearInterval(room.tickInterval);
    room.tickInterval = null;
  }

  room.players[slot] = null;
  const otherSlot = slot === 0 ? 1 : 0;
  const other = room.players[otherSlot];

  if (!other) {
    rooms.delete(code);
    return;
  }

  // Promote remaining player to slot 0 if needed or keep waiting in lobby
  if (slot === 0 && other) {
    room.players[0] = other;
    room.players[1] = null;
    other.ws.playerSlot = 0;
    sendJson(other.ws, { type: 'slot_assigned', slot: 0 });
  }

  room.status = 'LOBBY';
  room.matchState = null;
  if (room.players[0]) {
    room.players[0].ready = false;
    room.players[0].rematch = false;
  }
  broadcastRoom(room, {
    type: 'opponent_left',
    message: 'Opponent disconnected. Waiting for a challenger...'
  });
  broadcastRoom(room, serializeLobby(room));
}

const server = http.createServer((req, res) => {
  const reqUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

  if (reqUrl.pathname === '/api/themes') {
    const themesDir = path.join(PUBLIC_DIR, 'assets', 'themes');
    const found = {};
    if (fs.existsSync(themesDir)) {
      for (const file of fs.readdirSync(themesDir)) {
        const ext = path.extname(file).toLowerCase();
        if (['.mp3', '.ogg', '.wav'].includes(ext)) {
          const id = path.basename(file, ext).toLowerCase();
          found[id] = `./assets/themes/${file}`;
        }
      }
    }
    res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
    res.end(JSON.stringify({ themes: found }));
    return;
  }

  if (reqUrl.pathname === '/api/health') {
    const publicRooms = Array.from(rooms.values())
      .filter((r) => r.isPublic && r.status === 'LOBBY' && r.players[0] && !r.players[1])
      .map((r) => ({ code: r.code, host: r.players[0].name, wrestlerId: r.players[0].wrestlerId }));
    res.writeHead(200, {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*'
    });
    res.end(JSON.stringify({ ok: true, activeRooms: rooms.size, openPublicRooms: publicRooms }));
    return;
  }

  if (reqUrl.pathname.startsWith('/vendor/three/')) {
    const sub = path.normalize(reqUrl.pathname.slice('/vendor/three/'.length)).replace(/^(\.\.[/\\])+/, '');
    const threePath = path.join(__dirname, 'node_modules', 'three', 'build', sub);
    if (!threePath.startsWith(path.join(__dirname, 'node_modules', 'three', 'build'))) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }
    fs.readFile(threePath, (err, content) => {
      if (err) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8' });
      res.end(content);
    });
    return;
  }

  let filePath = reqUrl.pathname === '/' ? '/index.html' : reqUrl.pathname;
  filePath = path.normalize(filePath).replace(/^(\.\.[/\\])+/, '');
  const absPath = path.join(PUBLIC_DIR, filePath);

  if (!absPath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.readFile(absPath, (err, content) => {
    if (err) {
      if (err.code === 'ENOENT') {
        res.writeHead(404);
        res.end('Not found');
      } else {
        res.writeHead(500);
        res.end('Server error');
      }
      return;
    }
    const ext = path.extname(absPath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    res.end(content);
  });
});

const wss = new WebSocketServer({ server });

wss.on('connection', (ws) => {
  ws.isAlive = true;
  ws.on('pong', () => {
    ws.isAlive = true;
  });

  ws.on('message', (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return;
    }

    switch (msg.type) {
      case 'create_room': {
        cleanupClientFromRoom(ws);
        const code = generateRoomCode();
        const wrestlerId = Roster.getWrestler(msg.wrestlerId).id;
        const name = String(msg.name || 'Player 1').trim().slice(0, 18) || 'Player 1';
        const room = {
          code,
          isPublic: Boolean(msg.isPublic),
          matchLength: ['standard', 'championship', 'ironman'].includes(msg.matchLength) ? msg.matchLength : 'championship',
          status: 'LOBBY',
          players: [
            { ws, name, wrestlerId, ready: false, rematch: false },
            null
          ],
          inputs: [Engine.emptyInput(), Engine.emptyInput()],
          tapLatch: [Engine.emptyInput(), Engine.emptyInput()],
          matchState: null,
          tickInterval: null
        };
        rooms.set(code, room);
        ws.roomCode = code;
        ws.playerSlot = 0;
        sendJson(ws, { type: 'room_joined', code, slot: 0 });
        broadcastRoom(room, serializeLobby(room));
        break;
      }

      case 'join_room': {
        cleanupClientFromRoom(ws);
        const code = String(msg.code || '').trim().toUpperCase();
        const room = rooms.get(code);
        if (!room) {
          sendJson(ws, { type: 'error', message: `Room "${code}" not found.` });
          return;
        }
        if (room.players[0] && room.players[1]) {
          sendJson(ws, { type: 'error', message: `Room "${code}" is already full.` });
          return;
        }
        const slot = room.players[0] ? 1 : 0;
        const wrestlerId = Roster.getWrestler(msg.wrestlerId).id;
        const name = String(msg.name || `Player ${slot + 1}`).trim().slice(0, 18) || `Player ${slot + 1}`;
        room.players[slot] = { ws, name, wrestlerId, ready: false, rematch: false };
        ws.roomCode = code;
        ws.playerSlot = slot;
        sendJson(ws, { type: 'room_joined', code, slot });
        broadcastRoom(room, serializeLobby(room));
        break;
      }

      case 'quick_match': {
        cleanupClientFromRoom(ws);
        const openRoom = Array.from(rooms.values()).find(
          (r) => r.isPublic && r.status === 'LOBBY' && r.players[0] && !r.players[1]
        );
        const wrestlerId = Roster.getWrestler(msg.wrestlerId).id;
        const name = String(msg.name || 'Challenger').trim().slice(0, 18) || 'Challenger';

        if (openRoom) {
          openRoom.players[1] = { ws, name, wrestlerId, ready: false, rematch: false };
          ws.roomCode = openRoom.code;
          ws.playerSlot = 1;
          sendJson(ws, { type: 'room_joined', code: openRoom.code, slot: 1 });
          broadcastRoom(openRoom, serializeLobby(openRoom));
        } else {
          const code = generateRoomCode();
          const room = {
            code,
            isPublic: true,
            matchLength: ['standard', 'championship', 'ironman'].includes(msg.matchLength) ? msg.matchLength : 'championship',
            status: 'LOBBY',
            players: [
              { ws, name, wrestlerId, ready: false, rematch: false },
              null
            ],
            inputs: [Engine.emptyInput(), Engine.emptyInput()],
            tapLatch: [Engine.emptyInput(), Engine.emptyInput()],
            matchState: null,
            tickInterval: null
          };
          rooms.set(code, room);
          ws.roomCode = code;
          ws.playerSlot = 0;
          sendJson(ws, { type: 'room_joined', code, slot: 0 });
          broadcastRoom(room, serializeLobby(room));
        }
        break;
      }

      case 'update_lobby': {
        const room = rooms.get(ws.roomCode);
        if (!room || room.status !== 'LOBBY') return;
        const player = room.players[ws.playerSlot];
        if (!player) return;
        if (msg.wrestlerId) player.wrestlerId = Roster.getWrestler(msg.wrestlerId).id;
        if (typeof msg.ready === 'boolean') player.ready = msg.ready;
        if (typeof msg.name === 'string' && msg.name.trim()) {
          player.name = msg.name.trim().slice(0, 18);
        }
        broadcastRoom(room, serializeLobby(room));

        if (room.players[0] && room.players[1] && room.players[0].ready && room.players[1].ready) {
          startRoomMatch(room);
        }
        break;
      }

      case 'input': {
        const room = rooms.get(ws.roomCode);
        if (!room || room.status !== 'FIGHTING') return;
        const slot = ws.playerSlot;
        if (slot !== 0 && slot !== 1) return;
        const nextInput = sanitizeInput(msg.input);
        const prev = room.inputs[slot];
        for (const key of Engine.ACTION_KEYS) {
          if (nextInput[key] && !prev[key]) {
            room.tapLatch[slot][key] = true;
          }
        }
        room.inputs[slot] = nextInput;
        break;
      }

      case 'rematch': {
        const room = rooms.get(ws.roomCode);
        if (!room || room.status !== 'FINISHED') return;
        const player = room.players[ws.playerSlot];
        if (!player) return;
        player.rematch = true;
        broadcastRoom(room, serializeLobby(room));
        if (room.players[0] && room.players[1] && room.players[0].rematch && room.players[1].rematch) {
          startRoomMatch(room);
        }
        break;
      }

      case 'leave_room': {
        cleanupClientFromRoom(ws);
        break;
      }

      default:
        break;
    }
  });

  ws.on('close', () => {
    cleanupClientFromRoom(ws);
  });
});

// Keepalive ping
const heartbeat = setInterval(() => {
  wss.clients.forEach((ws) => {
    if (!ws.isAlive) return ws.terminate();
    ws.isAlive = false;
    ws.ping();
  });
}, 25000);

wss.on('close', () => clearInterval(heartbeat));

server.listen(PORT, () => {
  console.log(`Corner Clash server running on http://localhost:${PORT}`);
});
