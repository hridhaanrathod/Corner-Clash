(function () {
  const { ROSTER, getWrestler } = window.WrestlingRoster;
  const Engine = window.WrestlingEngine;
  const AudioFX = window.WrestlingAudio;
  const Renderer = window.WrestlingRenderer3D || window.WrestlingRenderer;

  // DOM refs
  const menuView = document.getElementById('menu-view');
  const arenaView = document.getElementById('arena-view');
  const rosterGrid = document.getElementById('roster-grid');
  const rosterTitle = document.getElementById('roster-title');
  const slotToggle = document.getElementById('slot-toggle');
  const cpuOpponentSelect = document.getElementById('cpu-opponent');
  const cpuDifficultySelect = document.getElementById('cpu-difficulty');
  const matchLengthSelect = document.getElementById('match-length-select');
  const onlineServerUrlInput = document.getElementById('online-server-url');
  const cpuMatchupEl = document.getElementById('cpu-matchup');
  const localMatchupEl = document.getElementById('local-matchup');

  const modeTabs = Array.from(document.querySelectorAll('.mode-tab'));
  const modePanels = {
    cpu: document.getElementById('panel-cpu'),
    local: document.getElementById('panel-local'),
    online: document.getElementById('panel-online')
  };

  // Online UI
  const onlineStatusEl = document.getElementById('online-status');
  const onlineConnectBox = document.getElementById('online-connect-box');
  const onlineLobbyBox = document.getElementById('online-lobby-box');
  const onlineNameInput = document.getElementById('online-name');
  const joinCodeInput = document.getElementById('join-code-input');
  const lobbyRoomCodeEl = document.getElementById('lobby-room-code');
  const lobbyPlayersEl = document.getElementById('lobby-players');
  const btnToggleReady = document.getElementById('btn-toggle-ready');
  const btnCopyInvite = document.getElementById('btn-copy-invite');

  // HUD & Result UI
  const canvas = document.getElementById('arena-canvas');
  const renderer = new Renderer(canvas);
  const hudP1Name = document.getElementById('hud-p1-name');
  const hudP2Name = document.getElementById('hud-p2-name');
  const hudP1Avatar = document.getElementById('hud-p1-avatar');
  const hudP2Avatar = document.getElementById('hud-p2-avatar');
  const hudP1HpText = document.getElementById('hud-p1-hp-text');
  const hudP2HpText = document.getElementById('hud-p2-hp-text');
  const hudP1Hp = document.getElementById('hud-p1-hp');
  const hudP2Hp = document.getElementById('hud-p2-hp');
  const hudP1Stamina = document.getElementById('hud-p1-stamina');
  const hudP2Stamina = document.getElementById('hud-p2-stamina');
  const hudP1Hype = document.getElementById('hud-p1-hype');
  const hudP2Hype = document.getElementById('hud-p2-hype');
  const hudP1HypeLabel = document.getElementById('hud-p1-hype-label');
  const hudP2HypeLabel = document.getElementById('hud-p2-hype-label');
  const hudModeBadge = document.getElementById('hud-mode-badge');
  const hudTimer = document.getElementById('hud-timer');
  const controlsHintEl = document.getElementById('controls-hint');
  const ringCoachText = document.getElementById('ring-coach-text');

  const resultOverlay = document.getElementById('result-overlay');
  const resultMethod = document.getElementById('result-method');
  const resultWinner = document.getElementById('result-winner');
  const resultTime = document.getElementById('result-time');
  const resultStats = document.getElementById('result-stats');
  const rematchStatus = document.getElementById('rematch-status');
  const btnRematch = document.getElementById('btn-rematch');

  // Modals / Header buttons
  const controlsModal = document.getElementById('controls-modal');
  const guideStartFooter = document.getElementById('guide-start-footer');
  const chkSkipGuide = document.getElementById('chk-skip-guide');
  const btnGuideProceed = document.getElementById('btn-guide-proceed');
  const btnMute = document.getElementById('btn-mute');

  const GUIDE_STORAGE_KEY = 'gwf_ring_guide_skip';

  // App state
  const appState = {
    activeMode: 'cpu',
    pickingSlot: 0,
    picks: ['undertaker', 'roman'],
    inArena: false,
    matchState: null,
    rafId: null,
    lastFrameTime: 0,
    accumulator: 0,
    resultShown: false,
    pendingMatchLaunch: null,
    keysDown: new Set(),
    touchActions: { strike: false, grapple: false, heavy: false, block: false, taunt: false },
    online: {
      ws: null,
      connected: false,
      roomCode: null,
      mySlot: 0,
      ready: false,
      lobby: null,
      lastSentInputJson: ''
    }
  };

  function setOnlineStatus(msg, isError = false) {
    onlineStatusEl.textContent = msg;
    onlineStatusEl.classList.toggle('error', isError);
  }

  function formatClock(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }

  function renderRoster() {
    rosterGrid.innerHTML = '';
    const isOnline = appState.activeMode === 'online';
    const myOnlineSlot = appState.online.mySlot;

    ROSTER.forEach((w) => {
      const card = document.createElement('div');
      card.className = 'wrestler-card';

      const p1Picked = appState.picks[0] === w.id;
      const p2Picked = appState.picks[1] === w.id;

      let badgeHtml = '';
      if (isOnline) {
        const slotPick = appState.online.roomCode ? appState.picks[myOnlineSlot] : appState.picks[0];
        if (slotPick === w.id) {
          card.classList.add(myOnlineSlot === 1 && appState.online.roomCode ? 'selected-p2' : 'selected-p1');
          badgeHtml = '<span class="pick-badge pick-p1">YOU</span>';
        }
      } else {
        const p2Label = appState.activeMode === 'cpu' ? 'CPU' : 'P2';
        if (p1Picked && p2Picked) {
          card.classList.add('selected-both');
          badgeHtml = `<span class="pick-badge pick-both">P1 &amp; ${p2Label}</span>`;
        } else if (p1Picked) {
          card.classList.add('selected-p1');
          badgeHtml = '<span class="pick-badge pick-p1">P1</span>';
        } else if (p2Picked) {
          card.classList.add('selected-p2');
          badgeHtml = `<span class="pick-badge pick-p2">${p2Label}</span>`;
        }
      }

      card.innerHTML = `
        ${badgeHtml}
        <div class="wrestler-top">
          <span class="name-with-avatar">
            <span class="wrestler-name" style="color:${w.primaryColor}">${w.name}</span>
            <img class="avatar-inline avatar-card" src="${w.image}" alt="${w.name}" style="border-color:${w.primaryColor}" />
          </span>
          <span class="wrestler-style">${w.weightClass}</span>
        </div>
        <div class="wrestler-nick">${w.nickname} • ${w.style}</div>
        <div class="stat-row">
          <span>Power</span>
          <div class="stat-bar"><div class="stat-fill" style="width:${w.stats.power}%;background:${w.primaryColor}"></div></div>
        </div>
        <div class="stat-row">
          <span>Speed</span>
          <div class="stat-bar"><div class="stat-fill" style="width:${w.stats.speed}%;background:#00e5ff"></div></div>
        </div>
        <div class="stat-row">
          <span>Tech</span>
          <div class="stat-bar"><div class="stat-fill" style="width:${w.stats.technique}%;background:#ffe600"></div></div>
        </div>
        <div class="wrestler-moves">
          <div><strong>Sig:</strong> ${w.signatureName}</div>
          <div><strong>Finisher:</strong> ${w.finisherName}</div>
        </div>
      `;

      card.addEventListener('click', () => {
        if (appState.activeMode === 'online') {
          const targetSlot = appState.online.roomCode ? appState.online.mySlot : 0;
          appState.picks[targetSlot] = w.id;
          if (appState.online.roomCode) {
            sendWS({ type: 'update_lobby', wrestlerId: w.id, ready: false });
            appState.online.ready = false;
            btnToggleReady.textContent = 'READY UP';
          }
        } else {
          appState.picks[appState.pickingSlot] = w.id;
          if (appState.activeMode === 'cpu' && appState.pickingSlot === 1) {
            cpuOpponentSelect.value = w.id;
          }
        }
        renderRoster();
        renderMatchupPreviews();
      });

      rosterGrid.appendChild(card);
    });
  }

  function renderMatchupPreviews() {
    const p1 = getWrestler(appState.picks[0]);
    const p2 = getWrestler(appState.picks[1]);

    cpuMatchupEl.innerHTML = `
      <div class="matchup-side">
        <span class="name-with-avatar">
          <strong style="color:${p1.primaryColor}">${p1.name}</strong>
          <img class="avatar-inline avatar-sm" src="${p1.image}" alt="${p1.name}" style="border-color:${p1.primaryColor}" />
        </span>
        <span>${p1.weightClass} • YOU</span>
      </div>
      <div class="vs-pill">VS</div>
      <div class="matchup-side right">
        <span class="name-with-avatar">
          <strong style="color:${p2.primaryColor}">${p2.name}</strong>
          <img class="avatar-inline avatar-sm" src="${p2.image}" alt="${p2.name}" style="border-color:${p2.primaryColor}" />
        </span>
        <span>${p2.weightClass} • CPU</span>
      </div>
    `;

    localMatchupEl.innerHTML = `
      <div class="matchup-side">
        <span class="name-with-avatar">
          <strong style="color:${p1.primaryColor}">${p1.name}</strong>
          <img class="avatar-inline avatar-sm" src="${p1.image}" alt="${p1.name}" style="border-color:${p1.primaryColor}" />
        </span>
        <span>Player 1 (WASD)</span>
      </div>
      <div class="vs-pill">VS</div>
      <div class="matchup-side right">
        <span class="name-with-avatar">
          <strong style="color:${p2.primaryColor}">${p2.name}</strong>
          <img class="avatar-inline avatar-sm" src="${p2.image}" alt="${p2.name}" style="border-color:${p2.primaryColor}" />
        </span>
        <span>Player 2 (Arrows)</span>
      </div>
    `;
  }

  function populateCpuSelect() {
    cpuOpponentSelect.innerHTML = '';
    ROSTER.forEach((w) => {
      const opt = document.createElement('option');
      opt.value = w.id;
      opt.textContent = `${w.name} (${w.weightClass})`;
      cpuOpponentSelect.appendChild(opt);
    });
    cpuOpponentSelect.value = appState.picks[1];
  }

  function switchMode(mode) {
    appState.activeMode = mode;
    modeTabs.forEach((t) => t.classList.toggle('active', t.dataset.mode === mode));
    Object.entries(modePanels).forEach(([k, el]) => {
      el.classList.toggle('hidden', k !== mode);
    });

    slotToggle.classList.toggle('hidden', mode === 'online');
    rosterTitle.textContent = mode === 'online'
      ? `Pick Your Online Superstar (${ROSTER.length} Available)`
      : `Select Superstars (${ROSTER.length} Available)`;

    renderRoster();
    renderMatchupPreviews();
  }

  function readSinglePlayerInput() {
    const k = appState.keysDown;
    const t = appState.touchActions;
    return {
      left: k.has('KeyA') || k.has('ArrowLeft'),
      right: k.has('KeyD') || k.has('ArrowRight'),
      up: k.has('KeyW') || k.has('ArrowUp'),
      down: k.has('KeyS') || k.has('ArrowDown'),
      strike: k.has('KeyF') || k.has('KeyJ') || t.strike,
      grapple: k.has('KeyG') || k.has('KeyK') || t.grapple,
      heavy: k.has('KeyH') || k.has('KeyL') || t.heavy,
      block: k.has('KeyR') || k.has('KeyI') || k.has('Space') || t.block,
      taunt: k.has('KeyT') || k.has('KeyU') || t.taunt
    };
  }

  function readLocalInputs() {
    const k = appState.keysDown;
    return [
      {
        left: k.has('KeyA'),
        right: k.has('KeyD'),
        up: k.has('KeyW'),
        down: k.has('KeyS'),
        strike: k.has('KeyF'),
        grapple: k.has('KeyG'),
        heavy: k.has('KeyH'),
        block: k.has('KeyR'),
        taunt: k.has('KeyT')
      },
      {
        left: k.has('ArrowLeft'),
        right: k.has('ArrowRight'),
        up: k.has('ArrowUp'),
        down: k.has('ArrowDown'),
        strike: k.has('KeyJ'),
        grapple: k.has('KeyK'),
        heavy: k.has('KeyL'),
        block: k.has('KeyI'),
        taunt: k.has('KeyU')
      }
    ];
  }

  function updateCoachTip(state) {
    const mySlot = appState.activeMode === 'online' ? appState.online.mySlot : 0;
    const me = state.fighters[mySlot];
    const opp = state.fighters[1 - mySlot];

    if (state.phase === 'INTRO') {
      ringCoachText.textContent = 'Get ready! Use WASD/Arrows to move, F to Strike, G to Grapple, R/Space to Block or Dash.';
      return;
    }
    if (state.phase === 'FINISHED') {
      ringCoachText.textContent = 'Match complete! Check the stats or hit REMATCH.';
      return;
    }
    if (me.state === 'PINNED') {
      ringCoachText.textContent = 'YOU ARE PINNED! Rapidly mash F, G, H, or R/Space to Kick Out before 3!';
      return;
    }
    if (me.state === 'IN_SUBMISSION') {
      ringCoachText.textContent = 'TRAPPED IN SUBMISSION! Mash F, G, H, or R/Space to break the hold!';
      return;
    }
    if (me.state === 'GRAPPLE_HOLD') {
      ringCoachText.textContent = 'LOCKED UP! Press F = Body Slam | G + Left/Right = Irish Whip | H = Signature Move!';
      return;
    }
    if (me.state === 'TURNBUCKLE') {
      ringCoachText.textContent = 'ON THE TOP ROPE! Press F or H to launch a high-impact Diving Splash!';
      return;
    }
    if (opp.state === 'KNOCKDOWN') {
      ringCoachText.textContent = 'OPPONENT DOWN! Close in: G = Pin (1-2-3!) | F = Elbow Drop | H = Submission Hold!';
      return;
    }
    if (me.hype >= 100) {
      ringCoachText.textContent = `100% HYPE READY! Get close to ${opp.name} and press H to unleash ${me.finisherName}!`;
      return;
    }
    if (Math.abs(me.x) > 278 && Math.abs(me.y) > 86) {
      ringCoachText.textContent = 'AT THE CORNER POST! Press H to climb the Top Rope!';
      return;
    }
    ringCoachText.textContent = 'Mix F Strikes, G Grapples, R/Space Dash + F Clotheslines, and T Taunts (+Hype)!';
  }

  function updateHUD(state) {
    const p1 = state.fighters[0];
    const p2 = state.fighters[1];
    const w1 = getWrestler(p1.profileId);
    const w2 = getWrestler(p2.profileId);

    hudP1Name.textContent = p1.name;
    hudP2Name.textContent = p2.name;
    if (hudP1Avatar.dataset.id !== p1.profileId) {
      hudP1Avatar.dataset.id = p1.profileId;
      hudP1Avatar.src = w1.image;
      hudP1Avatar.alt = p1.name;
      hudP1Avatar.style.borderColor = w1.primaryColor;
    }
    if (hudP2Avatar.dataset.id !== p2.profileId) {
      hudP2Avatar.dataset.id = p2.profileId;
      hudP2Avatar.src = w2.image;
      hudP2Avatar.alt = p2.name;
      hudP2Avatar.style.borderColor = w2.primaryColor;
    }
    hudP1HpText.textContent = `${Math.max(0, Math.round(p1.hp))} / ${p1.maxHp}`;
    hudP2HpText.textContent = `${Math.max(0, Math.round(p2.hp))} / ${p2.maxHp}`;
    hudP1Hp.style.width = `${Math.max(0, (p1.hp / p1.maxHp) * 100)}%`;
    hudP2Hp.style.width = `${Math.max(0, (p2.hp / p2.maxHp) * 100)}%`;
    hudP1Stamina.style.width = `${Math.max(0, p1.stamina)}%`;
    hudP2Stamina.style.width = `${Math.max(0, p2.stamina)}%`;

    const h1 = Math.round(p1.hype);
    const h2 = Math.round(p2.hype);
    hudP1Hype.style.width = `${h1}%`;
    hudP2Hype.style.width = `${h2}%`;
    hudP1HypeLabel.textContent = h1 >= 100 ? 'FINISHER READY! (H)' : `HYPE ${h1}%`;
    hudP2HypeLabel.textContent = h2 >= 100 ? 'FINISHER READY!' : `HYPE ${h2}%`;
    hudP1Hype.parentElement.classList.toggle('finisher-ready', h1 >= 100);
    hudP2Hype.parentElement.classList.toggle('finisher-ready', h2 >= 100);

    hudTimer.textContent = formatClock(state.matchTime);
    updateCoachTip(state);
  }

  function showResult(state) {
    if (appState.resultShown) return;
    appState.resultShown = true;
    const winner = state.fighters[state.winnerSlot];
    const winProfile = getWrestler(winner.profileId);
    resultMethod.textContent = state.winMethod === 'PINFALL'
      ? 'VICTORY BY 1-2-3 PINFALL'
      : state.winMethod === 'SUBMISSION'
        ? 'VICTORY BY SUBMISSION'
        : 'VICTORY BY KNOCKOUT';
    resultWinner.innerHTML = `
      <span class="name-with-avatar">
        <span>${winner.name} WINS!</span>
        <img class="avatar-inline avatar-lg" src="${winProfile.image}" alt="${winner.name}" style="border-color:${winProfile.primaryColor}" />
      </span>
    `;
    resultWinner.style.color = winProfile.primaryColor;
    resultTime.textContent = `Match Time: ${formatClock(state.matchTime)}`;
    rematchStatus.textContent = '';
    btnRematch.disabled = false;
    btnRematch.textContent = 'REMATCH';

    const f0 = state.fighters[0];
    const f1 = state.fighters[1];
    const w0 = getWrestler(f0.profileId);
    const w1 = getWrestler(f1.profileId);
    resultStats.innerHTML = `
      <div class="stat-box">
        <strong style="color:var(--cyan)" class="name-with-avatar">${f0.name} <img class="avatar-inline avatar-sm" src="${w0.image}" alt="${f0.name}" style="border-color:${w0.primaryColor}" /></strong>
        <div>Strikes: ${f0.stats.strikesLanded}</div>
        <div>Grapples: ${f0.stats.grapplesLanded}</div>
        <div>Reversals: ${f0.stats.reversals}</div>
        <div>Near Falls: ${f0.stats.nearFalls}</div>
      </div>
      <div class="stat-box">
        <strong style="color:var(--pink)" class="name-with-avatar">${f1.name} <img class="avatar-inline avatar-sm" src="${w1.image}" alt="${f1.name}" style="border-color:${w1.primaryColor}" /></strong>
        <div>Strikes: ${f1.stats.strikesLanded}</div>
        <div>Grapples: ${f1.stats.grapplesLanded}</div>
        <div>Reversals: ${f1.stats.reversals}</div>
        <div>Near Falls: ${f1.stats.nearFalls}</div>
      </div>
    `;
    resultOverlay.classList.remove('hidden');
  }

  function enterArena(modeLabel, initialState) {
    appState.inArena = true;
    appState.resultShown = false;
    appState.matchState = initialState;
    appState.accumulator = 0;
    appState.lastFrameTime = performance.now();

    renderer.resetFX();
    resultOverlay.classList.add('hidden');
    menuView.classList.add('hidden');
    arenaView.classList.remove('hidden');
    hudModeBadge.textContent = modeLabel;

    if (appState.activeMode === 'local') {
      controlsHintEl.innerHTML = `
        <span><strong style="color:var(--cyan)">P1:</strong> WASD + F/G/H/R/T</span>
        <span><strong style="color:var(--pink)">P2:</strong> Arrows + J/K/L/I/U</span>
      `;
    } else {
      controlsHintEl.innerHTML = `
        <span><strong>Move:</strong> WASD / Arrows</span>
        <span><strong>Strike:</strong> F / J</span>
        <span><strong>Grapple / Pin:</strong> G / K</span>
        <span><strong>Heavy / Climb / Finisher:</strong> H / L</span>
        <span><strong>Block / Dash:</strong> R / Space</span>
        <span><strong>Taunt:</strong> T</span>
      `;
    }

    updateHUD(initialState);
    if (appState.rafId) cancelAnimationFrame(appState.rafId);
    appState.rafId = requestAnimationFrame(gameLoop);
  }

  function exitArena() {
    appState.inArena = false;
    if (appState.rafId) {
      cancelAnimationFrame(appState.rafId);
      appState.rafId = null;
    }
    if (appState.activeMode === 'online' && appState.online.roomCode) {
      sendWS({ type: 'leave_room' });
      resetOnlineLobbyUI();
    }
    arenaView.classList.add('hidden');
    menuView.classList.remove('hidden');
  }

  function startOfflineMatch(mode) {
    AudioFX.ensureContext();
    const state = Engine.createMatchState({
      mode,
      difficulty: cpuDifficultySelect.value,
      matchLength: matchLengthSelect.value,
      p1Id: appState.picks[0],
      p2Id: appState.picks[1]
    });
    const lenLabel = matchLengthSelect.value === 'ironman' ? 'IRON MAN' : matchLengthSelect.value === 'standard' ? 'STANDARD' : 'CHAMPIONSHIP';
    const label = mode === 'cpu' ? `VS CPU • ${lenLabel}` : `LOCAL 2P • ${lenLabel}`;
    enterArena(label, state);
  }

  function launchWithFirstMatchGuide(launchFn) {
    let skipGuide = false;
    try {
      skipGuide = localStorage.getItem(GUIDE_STORAGE_KEY) === '1';
    } catch {
      skipGuide = false;
    }

    if (skipGuide) {
      launchFn();
      return;
    }

    appState.pendingMatchLaunch = launchFn;
    guideStartFooter.classList.remove('hidden');
    controlsModal.classList.remove('hidden');
  }

  function gameLoop(now) {
    if (!appState.inArena || !appState.matchState) return;
    const frameDt = Math.min(0.08, (now - appState.lastFrameTime) / 1000);
    appState.lastFrameTime = now;

    if (appState.activeMode === 'online') {
      sendOnlineInputIfChanged();
      renderer.updateFX(frameDt);
      renderer.render(appState.matchState);
      updateHUD(appState.matchState);
      if (appState.matchState.phase === 'FINISHED') {
        showResult(appState.matchState);
      }
    } else {
      appState.accumulator += frameDt;
      while (appState.accumulator >= Engine.FIXED_DT) {
        const inputs = appState.activeMode === 'local'
          ? readLocalInputs()
          : [readSinglePlayerInput(), Engine.emptyInput()];

        Engine.stepMatch(appState.matchState, inputs, Engine.FIXED_DT);
        if (appState.matchState.events.length > 0) {
          AudioFX.handleEvents(appState.matchState.events);
          renderer.ingestEvents(appState.matchState.events);
        }
        appState.accumulator -= Engine.FIXED_DT;
      }

      renderer.updateFX(frameDt);
      renderer.render(appState.matchState);
      updateHUD(appState.matchState);
      if (appState.matchState.phase === 'FINISHED') {
        showResult(appState.matchState);
      }
    }

    appState.rafId = requestAnimationFrame(gameLoop);
  }

  // WebSocket Multiplayer
  function resolveWsUrl() {
    const custom = onlineServerUrlInput ? onlineServerUrlInput.value.trim() : '';
    if (custom) {
      if (custom.startsWith('ws://') || custom.startsWith('wss://')) return custom;
      if (custom.startsWith('https://')) return custom.replace('https://', 'wss://');
      if (custom.startsWith('http://')) return custom.replace('http://', 'ws://');
      return `wss://${custom}`;
    }
    if (window.location.protocol === 'file:') return null;
    if (window.location.hostname.endsWith('github.io')) return null;
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${window.location.host}`;
  }

  function ensureWS(onReady) {
    const wsUrl = resolveWsUrl();
    if (!wsUrl) {
      setOnlineStatus('Static host detected — VS CPU & Local 2P are playable! Enter a live WebSocket server URL (e.g. Render) above for Online Multiplayer.', true);
      return;
    }

    if (appState.online.ws && appState.online.ws.readyState === WebSocket.OPEN) {
      onReady();
      return;
    }
    if (appState.online.ws && appState.online.ws.readyState === WebSocket.CONNECTING) {
      appState.online.ws.addEventListener('open', onReady, { once: true });
      return;
    }

    const ws = new WebSocket(wsUrl);
    appState.online.ws = ws;
    setOnlineStatus('Connecting to multiplayer server...');

    ws.addEventListener('open', () => {
      appState.online.connected = true;
      setOnlineStatus('Connected to Corner Clash Online Server');
      onReady();
    });

    ws.addEventListener('message', (ev) => {
      let msg;
      try {
        msg = JSON.parse(ev.data);
      } catch {
        return;
      }
      handleWSMessage(msg);
    });

    ws.addEventListener('close', () => {
      appState.online.connected = false;
      setOnlineStatus('Disconnected from server.', true);
      if (appState.inArena && appState.activeMode === 'online') {
        exitArena();
      }
      resetOnlineLobbyUI();
    });

    ws.addEventListener('error', () => {
      setOnlineStatus('WebSocket connection error.', true);
    });
  }

  function sendWS(payload) {
    const ws = appState.online.ws;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }

  function sendOnlineInputIfChanged() {
    if (!appState.online.connected || !appState.matchState || appState.matchState.phase === 'FINISHED') return;
    const input = readSinglePlayerInput();
    const json = JSON.stringify(input);
    if (json !== appState.online.lastSentInputJson) {
      appState.online.lastSentInputJson = json;
      sendWS({ type: 'input', input });
    }
  }

  function resetOnlineLobbyUI() {
    appState.online.roomCode = null;
    appState.online.ready = false;
    appState.online.lobby = null;
    onlineConnectBox.classList.remove('hidden');
    onlineLobbyBox.classList.add('hidden');
    btnToggleReady.textContent = 'READY UP';
    renderRoster();
  }

  function renderOnlineLobby(lobby) {
    appState.online.lobby = lobby;
    onlineConnectBox.classList.add('hidden');
    onlineLobbyBox.classList.remove('hidden');
    lobbyRoomCodeEl.textContent = lobby.code;

    lobbyPlayersEl.innerHTML = '';
    lobby.players.forEach((p, idx) => {
      const row = document.createElement('div');
      row.className = 'lobby-player';
      if (!p) {
        row.innerHTML = `
          <div>
            <strong>Corner ${idx + 1}</strong>
            <div style="font-size:0.78rem;color:var(--muted)">Waiting for challenger to join...</div>
          </div>
          <span class="ready-tag ready-no">EMPTY</span>
        `;
      } else {
        const w = getWrestler(p.wrestlerId);
        const isMe = idx === appState.online.mySlot;
        row.innerHTML = `
          <div>
            <strong style="color:${idx === 0 ? 'var(--cyan)' : 'var(--pink)'}">${p.name} ${isMe ? '(YOU)' : ''}</strong>
            <div class="name-with-avatar" style="font-size:0.78rem;color:var(--muted);margin-top:3px;">
              <span>${w.name}</span>
              <img class="avatar-inline avatar-sm" src="${w.image}" alt="${w.name}" style="border-color:${w.primaryColor}" />
              <span>• ${w.weightClass}</span>
            </div>
          </div>
          <span class="ready-tag ${p.ready ? 'ready-yes' : 'ready-no'}">${p.ready ? 'READY' : 'PICKING'}</span>
        `;
      }
      lobbyPlayersEl.appendChild(row);
    });

    if (lobby.status === 'FINISHED' && appState.resultShown) {
      const oppSlot = 1 - appState.online.mySlot;
      const opp = lobby.players[oppSlot];
      const me = lobby.players[appState.online.mySlot];
      if (opp && opp.rematch && (!me || !me.rematch)) {
        rematchStatus.textContent = `${opp.name} wants a rematch!`;
      } else if (me && me.rematch && opp && !opp.rematch) {
        rematchStatus.textContent = `Waiting for ${opp.name} to accept rematch...`;
      }
    }
  }

  function handleWSMessage(msg) {
    switch (msg.type) {
      case 'error':
        setOnlineStatus(msg.message, true);
        break;

      case 'room_joined':
        appState.online.roomCode = msg.code;
        appState.online.mySlot = msg.slot;
        appState.online.ready = false;
        setOnlineStatus(`Joined room ${msg.code} as Player ${msg.slot + 1}`);
        renderRoster();
        break;

      case 'slot_assigned':
        appState.online.mySlot = msg.slot;
        renderRoster();
        break;

      case 'room_update':
        renderOnlineLobby(msg);
        break;

      case 'opponent_left':
        setOnlineStatus(msg.message, true);
        if (appState.inArena) {
          arenaView.classList.add('hidden');
          menuView.classList.remove('hidden');
          appState.inArena = false;
          if (appState.rafId) {
            cancelAnimationFrame(appState.rafId);
            appState.rafId = null;
          }
        }
        break;

      case 'match_start':
        AudioFX.ensureContext();
        controlsModal.classList.add('hidden');
        appState.online.lastSentInputJson = '';
        enterArena(`ONLINE • ROOM ${msg.code} (YOU: P${appState.online.mySlot + 1})`, msg.state);
        break;

      case 'state':
        if (!appState.inArena) return;
        appState.matchState = msg.state;
        if (msg.state.events && msg.state.events.length > 0) {
          AudioFX.handleEvents(msg.state.events);
          renderer.ingestEvents(msg.state.events);
        }
        break;

      default:
        break;
    }
  }

  // Event listeners
  modeTabs.forEach((tab) => {
    tab.addEventListener('click', () => switchMode(tab.dataset.mode));
  });

  slotToggle.querySelectorAll('.slot-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      appState.pickingSlot = Number(btn.dataset.slot);
      slotToggle.querySelectorAll('.slot-btn').forEach((b) => b.classList.toggle('active', b === btn));
    });
  });

  cpuOpponentSelect.addEventListener('change', () => {
    appState.picks[1] = cpuOpponentSelect.value;
    renderRoster();
    renderMatchupPreviews();
  });

  document.getElementById('btn-start-cpu').addEventListener('click', () => {
    launchWithFirstMatchGuide(() => startOfflineMatch('cpu'));
  });
  document.getElementById('btn-start-local').addEventListener('click', () => {
    launchWithFirstMatchGuide(() => startOfflineMatch('local'));
  });

  btnGuideProceed.addEventListener('click', () => {
    if (chkSkipGuide.checked) {
      try {
        localStorage.setItem(GUIDE_STORAGE_KEY, '1');
      } catch {}
    }
    controlsModal.classList.add('hidden');
    guideStartFooter.classList.add('hidden');
    const fn = appState.pendingMatchLaunch;
    appState.pendingMatchLaunch = null;
    if (fn) fn();
  });

  document.getElementById('btn-exit-match').addEventListener('click', exitArena);
  document.getElementById('btn-back-menu').addEventListener('click', exitArena);

  btnRematch.addEventListener('click', () => {
    if (appState.activeMode === 'online') {
      btnRematch.disabled = true;
      btnRematch.textContent = 'REMATCH REQUESTED';
      sendWS({ type: 'rematch' });
    } else {
      startOfflineMatch(appState.activeMode);
    }
  });

  // Online buttons
  document.getElementById('btn-create-room').addEventListener('click', () => {
    const name = onlineNameInput.value.trim() || 'Player 1';
    const wrestlerId = appState.picks[0];
    ensureWS(() => sendWS({ type: 'create_room', name, wrestlerId, isPublic: false, matchLength: matchLengthSelect.value }));
  });

  document.getElementById('btn-quick-match').addEventListener('click', () => {
    const name = onlineNameInput.value.trim() || 'Challenger';
    const wrestlerId = appState.picks[0];
    ensureWS(() => sendWS({ type: 'quick_match', name, wrestlerId, matchLength: matchLengthSelect.value }));
  });

  document.getElementById('btn-join-room').addEventListener('click', () => {
    const code = joinCodeInput.value.trim().toUpperCase();
    if (code.length !== 4) {
      setOnlineStatus('Enter a 4-character room code.', true);
      return;
    }
    const name = onlineNameInput.value.trim() || 'Player 2';
    const wrestlerId = appState.picks[0];
    ensureWS(() => sendWS({ type: 'join_room', code, name, wrestlerId }));
  });

  btnToggleReady.addEventListener('click', () => {
    appState.online.ready = !appState.online.ready;
    btnToggleReady.textContent = appState.online.ready ? 'WAITING FOR OPPONENT...' : 'READY UP';
    sendWS({
      type: 'update_lobby',
      wrestlerId: appState.picks[appState.online.mySlot],
      ready: appState.online.ready
    });
  });

  document.getElementById('btn-leave-room').addEventListener('click', () => {
    sendWS({ type: 'leave_room' });
    resetOnlineLobbyUI();
    setOnlineStatus('Left room.');
  });

  btnCopyInvite.addEventListener('click', () => {
    if (!appState.online.roomCode) return;
    const url = `${window.location.origin}/?room=${appState.online.roomCode}`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(url).then(() => {
        btnCopyInvite.textContent = 'Copied!';
        setTimeout(() => {
          btnCopyInvite.textContent = 'Copy Invite Link';
        }, 1600);
      }).catch(() => {});
    }
  });

  // Modal & Mute
  btnMute.addEventListener('click', () => {
    const muted = AudioFX.toggleMute();
    btnMute.textContent = muted ? 'SFX: OFF' : 'SFX: ON';
  });

  document.getElementById('btn-controls').addEventListener('click', () => {
    appState.pendingMatchLaunch = null;
    guideStartFooter.classList.add('hidden');
    controlsModal.classList.remove('hidden');
  });
  document.getElementById('btn-close-modal').addEventListener('click', () => {
    appState.pendingMatchLaunch = null;
    controlsModal.classList.add('hidden');
    guideStartFooter.classList.add('hidden');
  });
  controlsModal.addEventListener('click', (e) => {
    if (e.target === controlsModal) {
      appState.pendingMatchLaunch = null;
      controlsModal.classList.add('hidden');
      guideStartFooter.classList.add('hidden');
    }
  });

  // Keyboard listeners
  const GAME_KEYS = new Set([
    'KeyW', 'KeyA', 'KeyS', 'KeyD',
    'KeyF', 'KeyG', 'KeyH', 'KeyR', 'KeyT',
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
    'KeyJ', 'KeyK', 'KeyL', 'KeyI', 'KeyU', 'Space'
  ]);

  window.addEventListener('keydown', (e) => {
    if (appState.inArena && GAME_KEYS.has(e.code)) {
      e.preventDefault();
    }
    if (!appState.keysDown.has(e.code)) {
      appState.keysDown.add(e.code);
      if (appState.inArena && appState.activeMode === 'online') {
        sendOnlineInputIfChanged();
      }
    }
  });

  window.addEventListener('keyup', (e) => {
    if (appState.keysDown.has(e.code)) {
      appState.keysDown.delete(e.code);
      if (appState.inArena && appState.activeMode === 'online') {
        sendOnlineInputIfChanged();
      }
    }
  });

  window.addEventListener('blur', () => {
    appState.keysDown.clear();
    if (appState.inArena && appState.activeMode === 'online') {
      sendOnlineInputIfChanged();
    }
  });

  // On-screen buttons
  document.querySelectorAll('.pad-btn').forEach((btn) => {
    const action = btn.dataset.action;
    const setVal = (val) => {
      appState.touchActions[action] = val;
      if (appState.inArena && appState.activeMode === 'online') {
        sendOnlineInputIfChanged();
      }
    };
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      setVal(true);
    });
    btn.addEventListener('pointerup', () => setVal(false));
    btn.addEventListener('pointerleave', () => setVal(false));
    btn.addEventListener('pointercancel', () => setVal(false));
  });

  // Init
  populateCpuSelect();
  renderRoster();
  renderMatchupPreviews();

  const params = new URLSearchParams(window.location.search);
  const inviteRoom = params.get('room');
  if (inviteRoom && inviteRoom.trim().length === 4) {
    switchMode('online');
    joinCodeInput.value = inviteRoom.trim().toUpperCase();
    setOnlineStatus(`Ready to join invited room ${joinCodeInput.value}`);
  }
}());
