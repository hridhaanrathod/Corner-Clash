(async function () {
  if (window.location.protocol !== 'file:') {
    try {
      await Promise.all([import('./renderer3d.js'), import('./showcase.js')]);
    } catch (err) {
      console.warn('3D module load failed, using 2D renderer fallback:', err);
    }
  } else {
    const notice = document.getElementById('file-mode-notice');
    if (notice) notice.classList.remove('hidden');
  }

  const { ROSTER, getWrestler } = window.WrestlingRoster;
  const Engine = window.WrestlingEngine;
  const AudioFX = window.WrestlingAudio;
  const Renderer = window.WrestlingRenderer3D || window.WrestlingRenderer;
  const Showcase = window.WrestlingShowcase;

  class FallbackShowcase2D {
    constructor(_c3d, cFx) {
      this.canvas = cFx;
      this.ctx = cFx.getContext('2d');
      this.currentId = 'undertaker';
      this.rafId = null;
      this.time = 0;
      this.imgCache = {};
    }
    resize() {
      this.canvas.width = window.innerWidth || 1280;
      this.canvas.height = window.innerHeight || 720;
    }
    setWrestler(id) { this.currentId = id; }
    start() {
      this.resize();
      if (this.rafId) return;
      const tick = () => {
        this.time += 0.016;
        const w = this.canvas.width;
        const h = this.canvas.height;
        const ctx = this.ctx;
        const p = getWrestler(this.currentId);
        ctx.clearRect(0, 0, w, h);
        const grad = ctx.createRadialGradient(w / 2, h * 0.42, 30, w / 2, h * 0.42, h * 0.55);
        grad.addColorStop(0, p.pyroColor || p.primaryColor);
        grad.addColorStop(1, 'rgba(5,7,17,0)');
        ctx.save();
        ctx.globalAlpha = 0.28 + Math.sin(this.time * 3) * 0.08;
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();

        if (!this.imgCache[p.id]) {
          const im = new Image();
          im.src = p.image;
          this.imgCache[p.id] = im;
        }
        const im = this.imgCache[p.id];
        if (im.complete && im.naturalWidth > 0) {
          const sz = Math.min(w * 0.34, h * 0.55);
          const bob = Math.sin(this.time * 2.4) * 8;
          ctx.save();
          ctx.globalAlpha = 0.72;
          ctx.drawImage(im, w / 2 - sz / 2, h * 0.14 + bob, sz, sz);
          ctx.restore();
        }
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    }
    pause() {
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }
  }

  // Screen Views
  const homeView = document.getElementById('home-view');
  const selectView = document.getElementById('select-view');
  const arenaView = document.getElementById('arena-view');

  // Home / Select UI
  const heroModeCards = Array.from(document.querySelectorAll('.hero-mode-card'));
  const selectModePill = document.getElementById('select-mode-pill');
  const slotToggle = document.getElementById('slot-toggle');
  const rosterGrid = document.getElementById('roster-grid');
  const cpuDifficultySelect = document.getElementById('cpu-difficulty');
  const matchLengthSelect = document.getElementById('match-length-select');
  const localLengthSelect = document.getElementById('local-length-select');
  const cpuMatchupEl = document.getElementById('cpu-matchup');
  const localMatchupEl = document.getElementById('local-matchup');

  // Left Spotlight Elements
  const spotWeight = document.getElementById('spot-weight');
  const spotName = document.getElementById('spot-name');
  const spotAvatar = document.getElementById('spot-avatar');
  const spotNick = document.getElementById('spot-nick');
  const spotTaunt = document.getElementById('spot-taunt');
  const spotThemePill = document.getElementById('spot-theme-pill');
  const customThemeInput = document.getElementById('custom-theme-input');
  const spotStats = document.getElementById('spot-stats');
  const spotSig = document.getElementById('spot-sig');
  const spotFin = document.getElementById('spot-fin');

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
  const onlineServerUrlInput = document.getElementById('online-server-url');
  const joinCodeInput = document.getElementById('join-code-input');
  const lobbyRoomCodeEl = document.getElementById('lobby-room-code');
  const lobbyPlayersEl = document.getElementById('lobby-players');
  const btnToggleReady = document.getElementById('btn-toggle-ready');
  const btnCopyInvite = document.getElementById('btn-copy-invite');

  // HUD & Result UI
  const canvas = document.getElementById('arena-canvas');
  const renderer = new Renderer(canvas);
  const showcase = Showcase
    ? new Showcase(document.getElementById('showcase-3d-canvas'), document.getElementById('showcase-fx-canvas'))
    : new FallbackShowcase2D(document.getElementById('showcase-3d-canvas'), document.getElementById('showcase-fx-canvas'));

  const entranceBanner = document.getElementById('entrance-banner');
  const entAvatar = document.getElementById('ent-avatar');
  const entKicker = document.getElementById('ent-kicker');
  const entName = document.getElementById('ent-name');
  const entMeta = document.getElementById('ent-meta');
  const btnSkipEntrance = document.getElementById('btn-skip-entrance');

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

  // Modals / Mute
  const controlsModal = document.getElementById('controls-modal');
  const guideStartFooter = document.getElementById('guide-start-footer');
  const chkSkipGuide = document.getElementById('chk-skip-guide');
  const btnGuideProceed = document.getElementById('btn-guide-proceed');
  const btnMute = document.getElementById('btn-mute');
  const btnHomeMute = document.getElementById('btn-home-mute');

  const GUIDE_STORAGE_KEY = 'gwf_ring_guide_skip';

  const appState = {
    activeMode: 'cpu',
    pickingSlot: 0,
    picks: ['undertaker', 'roman'],
    spotlightId: 'undertaker',
    inArena: false,
    matchState: null,
    entrance: null,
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

  function updateSpotlight(wrestlerId) {
    appState.spotlightId = wrestlerId;
    const w = getWrestler(wrestlerId);
    spotWeight.textContent = w.weightClass.toUpperCase();
    spotName.textContent = w.name;
    spotName.style.color = w.primaryColor;
    spotAvatar.src = w.image;
    spotAvatar.alt = w.name;
    spotAvatar.style.borderColor = w.primaryColor;
    spotNick.textContent = `${w.nickname} • ${w.style}`;
    spotTaunt.textContent = `"${w.tauntLine}"`;
    if (spotThemePill && AudioFX.getThemeTitle) {
      spotThemePill.textContent = `♪ THEME: ${AudioFX.getThemeTitle(w.id)}`;
    }
    spotSig.textContent = w.signatureName;
    spotFin.textContent = w.finisherName;

    spotStats.innerHTML = `
      <div class="stat-row">
        <span>POWER</span>
        <div class="stat-bar"><div class="stat-fill" style="width:${w.stats.power}%;background:${w.primaryColor}"></div></div>
        <span>${w.stats.power}</span>
      </div>
      <div class="stat-row">
        <span>SPEED</span>
        <div class="stat-bar"><div class="stat-fill" style="width:${w.stats.speed}%;background:#00e5ff"></div></div>
        <span>${w.stats.speed}</span>
      </div>
      <div class="stat-row">
        <span>TECH</span>
        <div class="stat-bar"><div class="stat-fill" style="width:${w.stats.technique}%;background:#ffe600"></div></div>
        <span>${w.stats.technique}</span>
      </div>
      <div class="stat-row">
        <span>TOUGH</span>
        <div class="stat-bar"><div class="stat-fill" style="width:${w.stats.toughness}%;background:#38e58d"></div></div>
        <span>${w.stats.toughness}</span>
      </div>
    `;

    if (showcase) {
      showcase.setWrestler(w.id);
    }
  }

  function renderRoster() {
    rosterGrid.innerHTML = '';
    const isOnline = appState.activeMode === 'online';
    const myOnlineSlot = appState.online.mySlot;

    ROSTER.forEach((w) => {
      const tile = document.createElement('div');
      tile.className = 'wrestler-tile';

      const p1Picked = appState.picks[0] === w.id;
      const p2Picked = appState.picks[1] === w.id;

      let badgeHtml = '';
      if (isOnline) {
        const slotPick = appState.online.roomCode ? appState.picks[myOnlineSlot] : appState.picks[0];
        if (slotPick === w.id) {
          tile.classList.add(myOnlineSlot === 1 && appState.online.roomCode ? 'selected-p2' : 'selected-p1');
          badgeHtml = '<span class="pick-badge pick-p1">YOU</span>';
        }
      } else {
        const p2Label = appState.activeMode === 'cpu' ? 'CPU' : 'P2';
        if (p1Picked && p2Picked) {
          tile.classList.add('selected-both');
          badgeHtml = `<span class="pick-badge pick-both">P1 &amp; ${p2Label}</span>`;
        } else if (p1Picked) {
          tile.classList.add('selected-p1');
          badgeHtml = '<span class="pick-badge pick-p1">P1</span>';
        } else if (p2Picked) {
          tile.classList.add('selected-p2');
          badgeHtml = `<span class="pick-badge pick-p2">${p2Label}</span>`;
        }
      }

      tile.innerHTML = `
        ${badgeHtml}
        <img class="tile-photo" src="${w.image}" alt="${w.name}" style="border-color:${w.primaryColor}" />
        <div class="tile-name-row">
          <span class="tile-name" style="color:${w.primaryColor}">${w.name}</span>
          <img class="avatar-inline avatar-xs" src="${w.image}" alt="" style="border-color:${w.primaryColor}" />
        </div>
        <div class="tile-style">${w.weightClass}</div>
      `;

      tile.addEventListener('click', () => {
        AudioFX.ensureContext();
        AudioFX.playSuperstarTheme(w.id);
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
        }
        updateSpotlight(w.id);
        renderRoster();
        renderMatchupPreviews();
      });

      rosterGrid.appendChild(tile);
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
        <span>YOU (P1)</span>
      </div>
      <div class="vs-pill">VS</div>
      <div class="matchup-side right">
        <span class="name-with-avatar">
          <strong style="color:${p2.primaryColor}">${p2.name}</strong>
          <img class="avatar-inline avatar-sm" src="${p2.image}" alt="${p2.name}" style="border-color:${p2.primaryColor}" />
        </span>
        <span>CPU</span>
      </div>
    `;

    localMatchupEl.innerHTML = `
      <div class="matchup-side">
        <span class="name-with-avatar">
          <strong style="color:${p1.primaryColor}">${p1.name}</strong>
          <img class="avatar-inline avatar-sm" src="${p1.image}" alt="${p1.name}" style="border-color:${p1.primaryColor}" />
        </span>
        <span>P1 (WASD)</span>
      </div>
      <div class="vs-pill">VS</div>
      <div class="matchup-side right">
        <span class="name-with-avatar">
          <strong style="color:${p2.primaryColor}">${p2.name}</strong>
          <img class="avatar-inline avatar-sm" src="${p2.image}" alt="${p2.name}" style="border-color:${p2.primaryColor}" />
        </span>
        <span>P2 (Arrows)</span>
      </div>
    `;
  }

  function openSelectScreen(mode) {
    appState.activeMode = mode;
    homeView.classList.add('hidden');
    arenaView.classList.add('hidden');
    selectView.classList.remove('hidden');

    AudioFX.ensureContext();
    AudioFX.playSuperstarTheme(appState.picks[appState.pickingSlot] || appState.picks[0]);

    Object.entries(modePanels).forEach(([k, el]) => {
      el.classList.toggle('hidden', k !== mode);
    });
    slotToggle.classList.toggle('hidden', mode === 'online');

    selectModePill.textContent = mode === 'cpu'
      ? 'PLAY • SOLO VS CPU'
      : mode === 'local'
        ? '2 PLAYERS • COUCH BRAWL'
        : 'ONLINE MULTIPLAYER';

    const p2Btn = slotToggle.querySelector('[data-slot="1"]');
    if (p2Btn) {
      p2Btn.textContent = mode === 'local' ? 'Picking: P2 (Pink)' : 'Picking: CPU Opponent';
    }

    renderRoster();
    renderMatchupPreviews();
    updateSpotlight(appState.picks[appState.pickingSlot] || appState.picks[0]);

    if (showcase) {
      showcase.resize();
      showcase.start();
    }
  }

  function openHomeScreen() {
    if (showcase) showcase.pause();
    AudioFX.uiClick();
    selectView.classList.add('hidden');
    arenaView.classList.add('hidden');
    homeView.classList.remove('hidden');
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
    if (state.entrance && state.entrance.active) {
      const f = state.fighters[state.entrance.slot];
      ringCoachText.textContent = `${f.name} is arriving at the ring! Listen to the crowd roar — press Space to skip.`;
      return;
    }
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

  function beginEntranceSlot(state, slot) {
    const f = state.fighters[slot];
    const profile = getWrestler(f.profileId);
    AudioFX.playSuperstarTheme(f.profileId, true);
    if (AudioFX.startCrowdBed) AudioFX.startCrowdBed(0.11);
    AudioFX.crowdRoar(2.0, 0.28);
    if (renderer.spawnPyro) {
      renderer.spawnPyro(profile.pyroColor || profile.primaryColor);
    }
    const roleLabel = slot === 0 ? 'PLAYER 1' : (state.mode === 'cpu' ? 'CPU CHALLENGER' : 'PLAYER 2');
    entKicker.textContent = `NOW ENTERING • ${roleLabel}`;
    entName.textContent = profile.name;
    entName.style.color = profile.primaryColor;
    entAvatar.src = profile.image;
    entAvatar.alt = profile.name;
    entAvatar.style.borderColor = profile.primaryColor;
    const themeTitle = AudioFX.getThemeTitle ? AudioFX.getThemeTitle(profile.id) : 'Entrance Theme';
    entMeta.textContent = `${profile.nickname} • Finisher: ${profile.finisherName} • ♪ ${themeTitle}`;
    entranceBanner.style.borderColor = profile.primaryColor;
    entranceBanner.classList.remove('hidden');
    btnSkipEntrance.classList.toggle('hidden', state.mode === 'online');
  }

  function finishEntrance() {
    if (!appState.entrance) return;
    appState.entrance = null;
    if (appState.matchState) {
      appState.matchState.entrance = null;
    }
    entranceBanner.classList.add('hidden');
    if (AudioFX.setCrowdBedLevel) AudioFX.setCrowdBedLevel(0.055);
    AudioFX.startMusic('fight');
    AudioFX.bell(1);
    AudioFX.crowdRoar(1.1, 0.22);
  }

  function enterArena(modeLabel, initialState) {
    if (showcase) showcase.pause();
    AudioFX.ensureContext();
    appState.inArena = true;
    appState.resultShown = false;
    appState.matchState = initialState;
    appState.accumulator = 0;
    appState.lastFrameTime = performance.now();

    renderer.resetFX();
    resultOverlay.classList.add('hidden');
    homeView.classList.add('hidden');
    selectView.classList.add('hidden');
    arenaView.classList.remove('hidden');
    hudModeBadge.textContent = modeLabel;

    // Start Pre-Match Entrance with P1 & P2 theme songs and cheering crowd!
    const isOnline = appState.activeMode === 'online';
    appState.entrance = {
      active: true,
      slot: 0,
      timer: 0,
      duration: isOnline ? 3.0 : 4.8,
      onlineMode: isOnline,
      playedSlot0: true,
      playedSlot1: false,
      ringPyroDone: false
    };
    initialState.entrance = { active: true, slot: 0, progress: 0 };
    beginEntranceSlot(initialState, 0);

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
    appState.entrance = null;
    entranceBanner.classList.add('hidden');
    if (AudioFX.stopCrowdBed) AudioFX.stopCrowdBed();
    if (appState.rafId) {
      cancelAnimationFrame(appState.rafId);
      appState.rafId = null;
    }
    if (appState.activeMode === 'online' && appState.online.roomCode) {
      sendWS({ type: 'leave_room' });
      resetOnlineLobbyUI();
    }
    arenaView.classList.add('hidden');
    openSelectScreen(appState.activeMode);
  }

  function startOfflineMatch(mode) {
    AudioFX.ensureContext();
    const lenVal = mode === 'local' ? localLengthSelect.value : matchLengthSelect.value;
    const state = Engine.createMatchState({
      mode,
      difficulty: cpuDifficultySelect.value,
      matchLength: lenVal,
      p1Id: appState.picks[0],
      p2Id: appState.picks[1]
    });
    const lenLabel = lenVal === 'ironman' ? 'IRON MAN' : lenVal === 'standard' ? 'STANDARD' : 'CHAMPIONSHIP';
    const label = mode === 'cpu' ? `VS CPU • ${lenLabel}` : `2 PLAYERS • ${lenLabel}`;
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
      if (appState.matchState.phase === 'INTRO') {
        const rem = Math.max(0, appState.matchState.phaseTimer || 0);
        const slot = rem > 3.0 ? 0 : 1;
        const progress = slot === 0 ? (6.0 - rem) / 3.0 : (3.0 - rem) / 3.0;
        if (slot === 1 && appState.entrance && !appState.entrance.playedSlot1) {
          appState.entrance.playedSlot1 = true;
          appState.entrance.ringPyroDone = false;
          beginEntranceSlot(appState.matchState, 1);
        }
        if (progress >= 0.8 && appState.entrance && !appState.entrance.ringPyroDone) {
          appState.entrance.ringPyroDone = true;
          const f = appState.matchState.fighters[slot];
          if (renderer.spawnPyro) renderer.spawnPyro(f.pyroColor || f.primaryColor);
          AudioFX.crowdRoar(1.4, 0.25);
        }
        appState.matchState.entrance = { active: true, slot, progress };
      } else if (appState.entrance) {
        finishEntrance();
      }
      sendOnlineInputIfChanged();
      renderer.updateFX(frameDt);
      renderer.render(appState.matchState);
      updateHUD(appState.matchState);
      if (appState.matchState.phase === 'FINISHED') {
        showResult(appState.matchState);
      }
    } else if (appState.entrance && appState.entrance.active) {
      // Offline Pre-Match Entrance Sequence (P1 -> P2 -> Bell)
      const ent = appState.entrance;
      ent.timer += frameDt;
      const prog = Math.min(1, ent.timer / ent.duration);
      if (prog >= 0.8 && !ent.ringPyroDone) {
        ent.ringPyroDone = true;
        const f = appState.matchState.fighters[ent.slot];
        if (renderer.spawnPyro) renderer.spawnPyro(f.pyroColor || f.primaryColor);
        AudioFX.crowdRoar(1.5, 0.26);
      }
      if (ent.timer >= ent.duration) {
        if (ent.slot === 0) {
          ent.slot = 1;
          ent.timer = 0;
          ent.ringPyroDone = false;
          beginEntranceSlot(appState.matchState, 1);
        } else {
          finishEntrance();
        }
      }
      if (appState.entrance) {
        appState.matchState.entrance = {
          active: true,
          slot: ent.slot,
          progress: Math.min(1, ent.timer / ent.duration)
        };
      }
      renderer.updateFX(frameDt);
      renderer.render(appState.matchState);
      updateHUD(appState.matchState);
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
      setOnlineStatus('Static host detected — Play & 2 Players work! Enter a live WebSocket server URL (e.g. Render) above for Online Multiplayer.', true);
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
            <div style="font-size:0.76rem;color:var(--muted)">Waiting for challenger...</div>
          </div>
          <span class="ready-tag ready-no">EMPTY</span>
        `;
      } else {
        const w = getWrestler(p.wrestlerId);
        const isMe = idx === appState.online.mySlot;
        row.innerHTML = `
          <div>
            <strong style="color:${idx === 0 ? 'var(--cyan)' : 'var(--pink)'}">${p.name} ${isMe ? '(YOU)' : ''}</strong>
            <div class="name-with-avatar" style="font-size:0.76rem;color:var(--muted);margin-top:3px;">
              <span>${w.name}</span>
              <img class="avatar-inline avatar-sm" src="${w.image}" alt="${w.name}" style="border-color:${w.primaryColor}" />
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
          appState.inArena = false;
          if (appState.rafId) {
            cancelAnimationFrame(appState.rafId);
            appState.rafId = null;
          }
          openSelectScreen('online');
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

  // Event Listeners
  heroModeCards.forEach((card) => {
    card.addEventListener('click', () => {
      AudioFX.ensureContext();
      AudioFX.uiConfirm();
      openSelectScreen(card.dataset.mode);
    });
  });

  document.getElementById('btn-back-home').addEventListener('click', openHomeScreen);

  slotToggle.querySelectorAll('.slot-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      appState.pickingSlot = Number(btn.dataset.slot);
      slotToggle.querySelectorAll('.slot-btn').forEach((b) => b.classList.toggle('active', b === btn));
      const picked = appState.picks[appState.pickingSlot];
      updateSpotlight(picked);
      AudioFX.playSuperstarTheme(picked);
    });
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

  function syncMuteUI() {
    const muted = AudioFX.toggleMute();
    const label = muted ? 'SFX: OFF' : 'SFX: ON';
    btnMute.textContent = label;
    btnHomeMute.textContent = label;
  }

  btnMute.addEventListener('click', syncMuteUI);
  btnHomeMute.addEventListener('click', syncMuteUI);

  function openGuideModal() {
    appState.pendingMatchLaunch = null;
    guideStartFooter.classList.add('hidden');
    controlsModal.classList.remove('hidden');
  }

  document.getElementById('btn-controls').addEventListener('click', openGuideModal);
  document.getElementById('btn-home-controls').addEventListener('click', openGuideModal);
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

  const GAME_KEYS = new Set([
    'KeyW', 'KeyA', 'KeyS', 'KeyD',
    'KeyF', 'KeyG', 'KeyH', 'KeyR', 'KeyT',
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
    'KeyJ', 'KeyK', 'KeyL', 'KeyI', 'KeyU', 'Space'
  ]);

  if (btnSkipEntrance) {
    btnSkipEntrance.addEventListener('click', () => {
      if (appState.activeMode !== 'online') finishEntrance();
    });
  }

  window.addEventListener('keydown', (e) => {
    if (appState.inArena && appState.entrance && appState.activeMode !== 'online' && (e.code === 'Space' || e.code === 'Enter')) {
      e.preventDefault();
      finishEntrance();
      return;
    }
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
  const unlockAudioOnce = () => {
    AudioFX.ensureContext();
    if (!appState.inArena && !selectView.classList.contains('hidden')) {
      AudioFX.startMusic('menu');
    }
    window.removeEventListener('pointerdown', unlockAudioOnce);
    window.removeEventListener('keydown', unlockAudioOnce);
  };
  window.addEventListener('pointerdown', unlockAudioOnce);
  window.addEventListener('keydown', unlockAudioOnce);

  // Auto-discover custom theme MP3s if hosted on Node server
  if (window.location.protocol !== 'file:' && !window.location.hostname.endsWith('github.io')) {
    fetch('./api/themes').then((r) => (r.ok ? r.json() : null)).then((data) => {
      if (data && data.themes && AudioFX.setCustomThemeUrl) {
        Object.entries(data.themes).forEach(([id, url]) => AudioFX.setCustomThemeUrl(id, url));
      }
    }).catch(() => {});
  }

  if (customThemeInput) {
    customThemeInput.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const objUrl = URL.createObjectURL(file);
      const id = appState.spotlightId;
      AudioFX.setCustomThemeUrl(id, objUrl);
      AudioFX.playSuperstarTheme(id, true);
      if (spotThemePill) spotThemePill.textContent = `♪ THEME: ${file.name.replace(/\.[^.]+$/, '')}`;
      customThemeInput.value = '';
    });
  }

  renderRoster();
  renderMatchupPreviews();

  const params = new URLSearchParams(window.location.search);
  const inviteRoom = params.get('room');
  if (inviteRoom && inviteRoom.trim().length === 4) {
    openSelectScreen('online');
    joinCodeInput.value = inviteRoom.trim().toUpperCase();
    setOnlineStatus(`Ready to join invited room ${joinCodeInput.value}`);
  }
}());
