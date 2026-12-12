(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./roster'));
  } else {
    root.WrestlingEngine = factory(root.WrestlingRoster);
  }
}(typeof self !== 'undefined' ? self : this, function (RosterModule) {
  const { getWrestler } = RosterModule;

  const FIXED_DT = 1 / 60;
  const RING = {
    left: -350,
    right: 350,
    top: -142,
    bottom: 142
  };

  const ACTION_KEYS = ['strike', 'grapple', 'heavy', 'block', 'taunt'];

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function dist2D(a, b) {
    const dx = a.x - b.x;
    const dy = (a.y - b.y) * 1.35;
    return Math.hypot(dx, dy);
  }

  function isAtCorner(f) {
    return Math.abs(f.x) > RING.right - 72 && Math.abs(f.y) > RING.bottom - 56;
  }

  function nearestCorner(f) {
    return {
      x: f.x >= 0 ? RING.right - 14 : RING.left + 14,
      y: f.y >= 0 ? RING.bottom - 12 : RING.top + 12
    };
  }

  function createFighter(slot, wrestlerId, hpMult = 2.2) {
    const profile = getWrestler(wrestlerId);
    const startX = slot === 0 ? -155 : 155;
    const scaledMaxHp = Math.round(profile.maxHp * hpMult);
    return {
      slot,
      profileId: profile.id,
      name: profile.name,
      style: profile.style,
      weightClass: profile.weightClass,
      primaryColor: profile.primaryColor,
      secondaryColor: profile.secondaryColor,
      skinColor: profile.skinColor,
      trimColor: profile.trimColor,
      pyroColor: profile.pyroColor || profile.primaryColor,
      heightScale: profile.heightScale || 1,
      bulkScale: profile.bulkScale || 1,
      mask: !!profile.mask,
      signatureName: profile.signatureName,
      finisherName: profile.finisherName,
      maxHp: scaledMaxHp,
      hp: scaledMaxHp,
      stamina: 100,
      maxStamina: 100,
      exhausted: false,
      resiliencyAvailable: true,
      hype: 0,
      x: startX,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      facing: slot === 0 ? 1 : -1,
      state: 'IDLE',
      stateTimer: 0,
      stateDuration: 0,
      animTime: 0,
      comboStep: 0,
      comboWindow: 0,
      invulnTimer: 0,
      parryTimer: 0,
      hitDealt: false,
      activeMove: null,
      slamStyle: null,
      slamImpactTime: 0.3,
      slamDamage: 0,
      slamIsFinisher: false,
      slamIsSignature: false,
      slamTargetSlot: null,
      grapplePartner: null,
      grappleEscape: 0,
      whipDir: 1,
      diveTargetX: 0,
      diveTargetY: 0,
      kickOutProgress: 0,
      submissionEscape: 0,
      submissionTick: 0,
      koDanger: false,
      stats: {
        strikesLanded: 0,
        grapplesLanded: 0,
        reversals: 0,
        finishersHit: 0,
        nearFalls: 0
      },
      prevInput: {
        strike: false,
        grapple: false,
        heavy: false,
        block: false,
        taunt: false
      }
    };
  }

  function createMatchState(options = {}) {
    const p1Id = options.p1Id || 'undertaker';
    const p2Id = options.p2Id || 'roman';
    const mode = options.mode || 'cpu';
    const difficulty = options.difficulty || 'pro';
    const matchLength = options.matchLength || 'championship';
    const hpMult = matchLength === 'standard' ? 1.3 : matchLength === 'ironman' ? 3.2 : 2.2;
    const introDuration = typeof options.introDuration === 'number' ? options.introDuration : 1.4;

    return {
      mode,
      difficulty,
      matchLength,
      phase: 'INTRO',
      phaseTimer: introDuration,
      matchTime: 0,
      hitStop: 0,
      cameraShake: 0,
      cameraZoom: 1,
      flashAlpha: 0,
      winnerSlot: null,
      winMethod: null,
      callout: {
        text: 'MAIN EVENT',
        subtext: `${getWrestler(p1Id).name} VS ${getWrestler(p2Id).name}`,
        timer: 1.4,
        color: '#ffe600'
      },
      ropes: {
        leftFlex: 0,
        rightFlex: 0,
        topFlex: 0,
        bottomFlex: 0
      },
      referee: {
        x: 0,
        y: -95,
        facing: 1,
        state: 'PATROL',
        count: 0,
        countTimer: 0
      },
      fighters: [createFighter(0, p1Id, hpMult), createFighter(1, p2Id, hpMult)],
      aiMemory: {
        decisionTimer: 0.22,
        intent: 'APPROACH',
        mashTimer: 0
      },
      events: []
    };
  }

  function emptyInput() {
    return {
      left: false,
      right: false,
      up: false,
      down: false,
      strike: false,
      grapple: false,
      heavy: false,
      block: false,
      taunt: false
    };
  }

  function pushEvent(state, evt) {
    state.events.push(evt);
  }

  function setCallout(state, text, subtext = '', color = '#ffe600', duration = 1.3) {
    state.callout = { text, subtext, timer: duration, color };
  }

  function addHype(fighter, amount) {
    const wasReady = fighter.hype >= 100;
    fighter.hype = clamp(fighter.hype + amount, 0, 100);
    return !wasReady && fighter.hype >= 100;
  }

  function enterState(f, newState, duration = 0, moveName = null) {
    f.state = newState;
    f.stateTimer = 0;
    f.stateDuration = duration;
    f.hitDealt = false;
    f.activeMove = moveName;
  }

  function spendStamina(f, cost) {
    f.stamina = Math.max(0, f.stamina - cost);
    if (f.stamina <= 8) {
      f.exhausted = true;
    }
  }

  function applyDamage(state, attacker, defender, amount, opts = {}) {
    const {
      knockbackX = 120,
      knockdown = false,
      knockdownDuration = 1.65,
      hitStop = 0.055,
      shake = 5,
      hypeGainAttacker = 12,
      hypeGainDefender = 7,
      calloutText = '',
      isFinisher = false,
      isSignature = false,
      isStrike = false,
      isGrapple = false
    } = opts;

    if (!opts.unblockable && defender.state === 'BLOCK') {
      if (defender.parryTimer > 0) {
        defender.stats.reversals += 1;
        addHype(defender, 22);
        enterState(attacker, 'STUNNED', 0.65);
        attacker.vx = -attacker.facing * 185;
        enterState(defender, 'IDLE', 0);
        state.hitStop = 0.085;
        state.cameraShake = 8;
        setCallout(state, 'REVERSAL!', `${defender.name} counters cleanly!`, '#00e5ff', 1.05);
        pushEvent(state, {
          type: 'parry',
          x: (attacker.x + defender.x) * 0.5,
          y: defender.y,
          text: 'COUNTER!'
        });
        return 'PARRIED';
      }

      const chip = Math.max(1, Math.round(amount * 0.22));
      defender.hp = Math.max(1, defender.hp - chip);
      defender.vx = (defender.x >= attacker.x ? 1 : -1) * knockbackX * 0.32;
      spendStamina(defender, 7);
      state.hitStop = 0.03;
      pushEvent(state, {
        type: 'block',
        x: defender.x,
        y: defender.y,
        damage: chip,
        text: 'BLOCKED'
      });
      return 'BLOCKED';
    }

    defender.hp = Math.max(0, defender.hp - amount);
    if (isStrike) attacker.stats.strikesLanded += 1;
    if (isGrapple) attacker.stats.grapplesLanded += 1;
    if (isFinisher) attacker.stats.finishersHit += 1;

    const finisherReady = addHype(attacker, hypeGainAttacker);
    addHype(defender, hypeGainDefender);

    if (finisherReady) {
      pushEvent(state, {
        type: 'finisher_ready',
        slot: attacker.slot,
        x: attacker.x,
        y: attacker.y,
        text: `${attacker.name} FINISHER READY!`
      });
    }

    const dir = defender.x >= attacker.x ? 1 : -1;
    defender.vx = dir * knockbackX;
    state.hitStop = Math.max(state.hitStop, hitStop);
    state.cameraShake = Math.max(state.cameraShake, shake);

    if (isFinisher) {
      state.flashAlpha = 0.72;
      state.cameraZoom = 1.13;
    } else if (isSignature) {
      state.flashAlpha = 0.34;
      state.cameraZoom = 1.07;
    }

    // Second Wind comeback once below 28% HP
    if (defender.hp > 0 && defender.hp <= defender.maxHp * 0.28 && defender.resiliencyAvailable) {
      defender.resiliencyAvailable = false;
      defender.stamina = Math.min(defender.maxStamina, defender.stamina + 38);
      defender.exhausted = false;
      addHype(defender, 22);
      setCallout(state, 'SECOND WIND!', `${defender.name} refuses to stay down!`, '#00e5ff', 1.25);
      pushEvent(state, { type: 'taunt', x: defender.x, y: defender.y, pyroColor: '#00e5ff' });
    }

    // Require already-in-danger (koDanger) before allowing instant TKO so pinfalls shine!
    if (defender.hp <= 0) {
      if (defender.koDanger && (isFinisher || isSignature || opts.canKO || knockdown)) {
        defender.hp = 0;
        enterState(defender, 'KNOCKDOWN', 99);
        defender.z = 0;
        defender.vz = 0;
        finishMatch(state, attacker.slot, 'KO');
        pushEvent(state, {
          type: 'ko',
          x: defender.x,
          y: defender.y,
          damage: amount,
          pyroColor: attacker.pyroColor,
          text: 'KNOCKOUT!'
        });
        return 'KO';
      }
      defender.koDanger = true;
    }

    if (knockdown || defender.hp <= 0) {
      const lowHpBonus = (1 - defender.hp / defender.maxHp) * 1.65;
      enterState(defender, 'KNOCKDOWN', knockdownDuration + lowHpBonus + (defender.hp <= 0 ? 1.3 : 0));
      if (!opts.fromSlam) {
        defender.vz = Math.max(defender.vz, 130);
      } else {
        defender.z = 0;
        defender.vz = 0;
      }
    } else {
      enterState(defender, 'HURT', isFinisher ? 0.65 : 0.32);
    }

    if (calloutText) {
      setCallout(state, calloutText, isFinisher ? 'DEVASTATING IMPACT!' : '', isFinisher ? attacker.pyroColor : '#ffe600', isFinisher ? 1.65 : 1.05);
    }

    pushEvent(state, {
      type: isFinisher ? 'finisher' : isSignature ? 'signature' : knockdown ? 'slam' : 'hit',
      x: defender.x,
      y: defender.y,
      damage: amount,
      pyroColor: attacker.pyroColor,
      text: calloutText || `${amount}`
    });

    return 'HIT';
  }

  function finishMatch(state, winnerSlot, method) {
    if (state.phase === 'FINISHED') return;
    state.phase = 'FINISHED';
    state.winnerSlot = winnerSlot;
    state.winMethod = method;
    state.referee.state = 'PATROL';
    const winner = state.fighters[winnerSlot];
    const loser = state.fighters[1 - winnerSlot];
    enterState(winner, 'VICTORY', 99);
    enterState(loser, 'DEFEAT', 99);
    setCallout(
      state,
      `${winner.name} WINS!`,
      method === 'PINFALL' ? 'BY 1-2-3 PINFALL!' : method === 'SUBMISSION' ? 'BY SUBMISSION!' : 'BY KNOCKOUT!',
      '#ffe600',
      5.0
    );
    pushEvent(state, {
      type: 'bell',
      x: winner.x,
      y: winner.y,
      pyroColor: winner.pyroColor,
      method
    });
  }

  function getJustPressed(f, input) {
    return {
      strike: !!input.strike && !f.prevInput.strike,
      grapple: !!input.grapple && !f.prevInput.grapple,
      heavy: !!input.heavy && !f.prevInput.heavy,
      block: !!input.block && !f.prevInput.block,
      taunt: !!input.taunt && !f.prevInput.taunt
    };
  }

  function savePrevInput(f, input) {
    f.prevInput.strike = !!input.strike;
    f.prevInput.grapple = !!input.grapple;
    f.prevInput.heavy = !!input.heavy;
    f.prevInput.block = !!input.block;
    f.prevInput.taunt = !!input.taunt;
  }

  function startLiftSlam(state, attacker, defender, cfg) {
    attacker.grapplePartner = null;
    defender.grapplePartner = null;
    spendStamina(attacker, cfg.staminaCost || 10);

    enterState(attacker, cfg.stateName, cfg.duration, cfg.moveName);
    attacker.slamStyle = cfg.slamStyle || 'slam';
    attacker.slamImpactTime = cfg.impactTime;
    attacker.slamDamage = cfg.damage;
    attacker.slamIsFinisher = !!cfg.isFinisher;
    attacker.slamIsSignature = !!cfg.isSignature;
    attacker.slamTargetSlot = defender.slot;

    enterState(defender, 'BEING_SLAMMED', cfg.duration, cfg.moveName);
    defender.slamStyle = attacker.slamStyle;
    defender.slamImpactTime = cfg.impactTime;
    defender.slamTargetSlot = attacker.slot;
    defender.vx = 0;
    defender.vy = 0;
    defender.vz = 0;
    defender.facing = -attacker.facing;
  }

  function triggerGrappleMove(state, attacker, defender, moveKind) {
    const profile = getWrestler(attacker.profileId);

    if (moveKind === 'WHIP') {
      attacker.grapplePartner = null;
      defender.grapplePartner = null;
      const dir = attacker.whipDir;
      spendStamina(attacker, 8);
      enterState(attacker, 'WHIP_THROW', 0.38);
      enterState(defender, 'WHIPPED', 1.4);
      defender.whipDir = dir;
      defender.facing = dir;
      defender.vx = dir * 425;
      defender.vy = 0;
      setCallout(state, 'IRISH WHIP!', 'INTO THE ROPES!', '#00e5ff', 0.9);
      pushEvent(state, { type: 'whip', x: attacker.x, y: attacker.y, text: 'IRISH WHIP!' });
      return;
    }

    if (moveKind === 'SIGNATURE') {
      startLiftSlam(state, attacker, defender, {
        stateName: 'SIGNATURE_EXEC',
        duration: 0.82,
        impactTime: 0.48,
        moveName: profile.signatureName,
        slamStyle: profile.signatureStyle || 'suplex',
        damage: profile.signatureDamage,
        staminaCost: 14,
        isSignature: true
      });
      return;
    }

    startLiftSlam(state, attacker, defender, {
      stateName: 'SLAM_EXEC',
      duration: 0.74,
      impactTime: 0.44,
      moveName: 'BODY SLAM',
      slamStyle: 'slam',
      damage: Math.round(profile.strikeDamage * 1.7),
      staminaCost: 10
    });
  }

  function triggerFinisher(state, attacker, defender) {
    const profile = getWrestler(attacker.profileId);
    attacker.hype = 0;
    const fStyle = profile.finisherStyle || 'tombstone';

    if (fStyle === 'spear' || fStyle === 'rko' || fStyle === 'stomp') {
      // Lunging / Explosive Finisher
      enterState(attacker, 'FINISHER_EXEC', 0.78, profile.finisherName);
      attacker.slamStyle = fStyle;
      attacker.slamImpactTime = 0.28;
      attacker.slamDamage = profile.finisherDamage;
      attacker.slamIsFinisher = true;
      attacker.slamTargetSlot = defender.slot;
      attacker.vx = attacker.facing * (fStyle === 'spear' ? 430 : 255);
      attacker.vz = fStyle === 'spear' ? 75 : 210;
      setCallout(state, profile.finisherName.toUpperCase() + '!', 'INCOMING!', attacker.pyroColor, 1.2);
      pushEvent(state, { type: 'finisher_launch', x: attacker.x, y: attacker.y, pyroColor: attacker.pyroColor });
      return;
    }

    startLiftSlam(state, attacker, defender, {
      stateName: 'FINISHER_EXEC',
      duration: 0.96,
      impactTime: 0.58,
      moveName: profile.finisherName,
      slamStyle: fStyle,
      damage: profile.finisherDamage,
      staminaCost: 0,
      isFinisher: true
    });
  }

  function computeAIInput(state, ai, human, dt) {
    const mem = state.aiMemory;
    const input = emptyInput();
    const diff = state.difficulty;

    const reactionMult = diff === 'rookie' ? 0.55 : diff === 'pro' ? 0.88 : 1.18;
    const blockChance = diff === 'rookie' ? 0.14 : diff === 'pro' ? 0.36 : 0.62;
    const aggro = diff === 'rookie' ? 0.48 : diff === 'pro' ? 0.76 : 0.96;

    if (ai.state === 'PINNED' || ai.state === 'IN_SUBMISSION') {
      mem.mashTimer -= dt;
      if (mem.mashTimer <= 0) {
        const mashInterval = diff === 'rookie' ? 0.22 : diff === 'pro' ? 0.13 : 0.085;
        mem.mashTimer = mashInterval * (0.85 + Math.random() * 0.3);
        input.strike = true;
      }
      return input;
    }

    if (ai.state === 'GRAPPLE_HOLD') {
      const r = Math.random();
      if (r < 0.38) input.heavy = true;
      else if (r < 0.68) {
        input.grapple = true;
        input[ai.x >= 0 ? 'left' : 'right'] = true;
      } else input.strike = true;
      return input;
    }

    if (ai.state === 'GRAPPLED') {
      if (Math.random() < 0.25 * reactionMult) input.block = true;
      return input;
    }

    if (ai.state === 'TURNBUCKLE' && ai.stateTimer > 0.24) {
      input.heavy = true;
      return input;
    }

    const dx = human.x - ai.x;
    const dy = human.y - ai.y;
    const d = dist2D(ai, human);

    if (human.state === 'KNOCKDOWN') {
      if (d > 50) {
        if (dx > 12) input.right = true;
        if (dx < -12) input.left = true;
        if (dy > 10) input.down = true;
        if (dy < -10) input.up = true;
      } else {
        const hpRatio = human.hp / human.maxHp;
        if (hpRatio < 0.54 || human.koDanger || Math.random() < 0.35) {
          input.grapple = true;
        }
      }
      return input;
    }

    if (ai.hype >= 100 && d < 130 && (human.state === 'IDLE' || human.state === 'MOVE' || human.state === 'HURT' || human.state === 'REBOUND' || human.state === 'STUNNED')) {
      input.heavy = true;
      return input;
    }

    if ((human.state === 'STRIKE' || human.state === 'HEAVY' || human.state === 'RUNNING_STRIKE' || human.state === 'GRAPPLE_INIT') && d < 105) {
      if (Math.random() < blockChance * 0.26) {
        input.block = true;
        return input;
      }
    }

    mem.decisionTimer -= dt;
    if (mem.decisionTimer <= 0) {
      mem.decisionTimer = (0.18 + Math.random() * 0.24) / reactionMult;
      if (d > 100) {
        mem.intent = Math.random() < 0.08 && ai.hype < 90 ? 'TAUNT' : 'APPROACH';
      } else {
        const roll = Math.random();
        if (roll < 0.35 * aggro) mem.intent = 'STRIKE';
        else if (roll < 0.66 * aggro) mem.intent = 'GRAPPLE';
        else if (roll < 0.88 * aggro) mem.intent = 'HEAVY';
        else mem.intent = 'CIRCLE';
      }
    }

    if (mem.intent === 'TAUNT' && d > 140) {
      input.taunt = true;
      mem.intent = 'APPROACH';
      return input;
    }

    if (d > 76) {
      if (dx > 16) input.right = true;
      else if (dx < -16) input.left = true;
      if (dy > 12) input.down = true;
      else if (dy < -12) input.up = true;

      if (d > 195 && !ai.exhausted && ai.stamina > 45 && Math.random() < 0.03 * aggro) {
        input.block = true;
      }
    } else {
      if (mem.intent === 'STRIKE') input.strike = Math.random() < 0.55 * aggro;
      else if (mem.intent === 'GRAPPLE') {
        input.grapple = true;
        mem.intent = 'APPROACH';
      } else if (mem.intent === 'HEAVY') {
        input.heavy = true;
        mem.intent = 'APPROACH';
      } else {
        input[dy >= 0 ? 'up' : 'down'] = true;
      }
    }

    return input;
  }

  function stepFighter(state, f, opp, input, dt) {
    const profile = getWrestler(f.profileId);
    const pressed = getJustPressed(f, input);
    f.animTime += dt;
    f.stateTimer += dt;
    if (f.invulnTimer > 0) f.invulnTimer = Math.max(0, f.invulnTimer - dt);
    if (f.parryTimer > 0) f.parryTimer = Math.max(0, f.parryTimer - dt);
    if (f.comboWindow > 0) f.comboWindow = Math.max(0, f.comboWindow - dt);

    if (f.state === 'IDLE' || f.state === 'MOVE' || f.state === 'KNOCKDOWN') {
      f.stamina = Math.min(f.maxStamina, f.stamina + 20 * dt);
      if (f.exhausted && f.stamina >= 28) f.exhausted = false;
    }

    if (f.state !== 'TURNBUCKLE' && f.state !== 'BEING_SLAMMED') {
      if (f.z > 0 || f.vz !== 0) {
        f.vz -= 780 * dt;
        f.z += f.vz * dt;
        if (f.z <= 0) {
          f.z = 0;
          if (f.vz < -180) {
            pushEvent(state, { type: 'thud', x: f.x, y: f.y });
          }
          f.vz = 0;
        }
      }
    }

    const moveX = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const moveY = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    const isMoving = moveX !== 0 || moveY !== 0;

    if (state.phase !== 'FIGHT') {
      f.vx *= 0.85;
      f.vy *= 0.85;
      f.x = clamp(f.x + f.vx * dt, RING.left, RING.right);
      f.y = clamp(f.y + f.vy * dt, RING.top, RING.bottom);
      savePrevInput(f, input);
      return;
    }

    switch (f.state) {
      case 'IDLE':
      case 'MOVE': {
        if (moveX !== 0) f.facing = moveX > 0 ? 1 : -1;
        else if (Math.abs(opp.x - f.x) > 8) f.facing = opp.x >= f.x ? 1 : -1;

        const len = Math.hypot(moveX, moveY) || 1;
        const speed = profile.moveSpeed * (f.exhausted ? 0.72 : 1);
        f.vx = (moveX / len) * speed * (isMoving ? 1 : 0);
        f.vy = (moveY / len) * speed * 0.72 * (isMoving ? 1 : 0);
        f.state = isMoving ? 'MOVE' : 'IDLE';

        if (pressed.taunt) {
          enterState(f, 'TAUNT', 0.55);
          f.vx = 0;
          f.vy = 0;
          addHype(f, 14);
          setCallout(state, profile.tauntLine.toUpperCase(), `${f.name} fires up the crowd!`, f.pyroColor, 1.0);
          pushEvent(state, { type: 'taunt', x: f.x, y: f.y, pyroColor: f.pyroColor });
          break;
        }

        if (pressed.block && isMoving && !f.exhausted && f.stamina >= 16) {
          spendStamina(f, 16);
          enterState(f, 'DASH', 0.34);
          f.vx = (moveX / len) * profile.dashSpeed;
          f.vy = (moveY / len) * profile.dashSpeed * 0.68;
          pushEvent(state, { type: 'dash', x: f.x, y: f.y });
          break;
        }
        if (input.block && !isMoving) {
          enterState(f, 'BLOCK', 0);
          f.parryTimer = 0.21;
          f.vx = 0;
          f.vy = 0;
          break;
        }

        const d = dist2D(f, opp);
        const canHitOpp = opp.state !== 'KNOCKDOWN' && opp.state !== 'PINNED' && opp.state !== 'PIN_ATTEMPT' && opp.state !== 'BEING_SLAMMED' && opp.state !== 'IN_SUBMISSION' && opp.invulnTimer <= 0;
        const aimAssistY = d <= 125 ? clamp((opp.y - f.y) * 5.2, -165, 165) : 0;

        if ((pressed.strike || pressed.grapple || pressed.heavy) && d <= 125) {
          f.facing = opp.x >= f.x ? 1 : -1;
        }

        if (pressed.heavy && f.hype >= 100 && d <= 145 && canHitOpp) {
          triggerFinisher(state, f, opp);
          break;
        }

        if (pressed.heavy && isAtCorner(f) && (d > 82 || opp.state === 'KNOCKDOWN')) {
          const corner = nearestCorner(f);
          f.x = corner.x;
          f.y = corner.y;
          f.z = 88;
          f.vx = 0;
          f.vy = 0;
          f.vz = 0;
          f.facing = f.x > 0 ? -1 : 1;
          enterState(f, 'TURNBUCKLE', 3.5);
          setCallout(state, 'HIGH RISK!', `${f.name} climbs the top rope!`, '#00e5ff', 1.1);
          pushEvent(state, { type: 'climb', x: f.x, y: f.y });
          break;
        }

        // Ground options when opponent is knocked down and close!
        if (opp.state === 'KNOCKDOWN' && d <= 84) {
          if (pressed.grapple) {
            enterState(f, 'PIN_ATTEMPT', 3.4);
            enterState(opp, 'PINNED', 3.4);
            f.x = opp.x + (opp.x > 0 ? -18 : 18);
            f.y = opp.y + 4;
            f.vx = 0;
            f.vy = 0;
            opp.vx = 0;
            opp.vy = 0;
            opp.kickOutProgress = 0;
            state.referee.state = 'RUN_TO_PIN';
            state.referee.count = 0;
            state.referee.countTimer = 0;
            setCallout(state, 'HOOK THE LEG!', 'MASH BUTTONS TO KICK OUT!', '#ffe600', 1.2);
            pushEvent(state, { type: 'pin_start', x: opp.x, y: opp.y });
            break;
          }
          if (pressed.strike) {
            spendStamina(f, 6);
            enterState(f, 'GROUND_STRIKE', 0.44);
            f.vx = (opp.x - f.x) * 2.2;
            f.vy = (opp.y - f.y) * 2.2;
            f.vz = 155;
            pushEvent(state, { type: 'swing', x: f.x, y: f.y });
            break;
          }
          if (pressed.heavy) {
            spendStamina(f, 10);
            enterState(f, 'SUBMISSION_HOLD', 2.8);
            enterState(opp, 'IN_SUBMISSION', 2.8);
            f.x = opp.x + (opp.x > 0 ? -16 : 16);
            f.y = opp.y + 3;
            f.vx = 0;
            f.vy = 0;
            opp.vx = 0;
            opp.vy = 0;
            opp.submissionEscape = 0;
            opp.submissionTick = 0;
            setCallout(state, 'SUBMISSION LOCKED!', 'MASH TO ESCAPE THE HOLD!', '#ff2a85', 1.2);
            pushEvent(state, { type: 'lockup', x: opp.x, y: opp.y, text: 'SUBMISSION!' });
            break;
          }
        }

        if (pressed.strike) {
          spendStamina(f, 5);
          f.comboStep = f.comboWindow > 0 ? (f.comboStep % 3) + 1 : 1;
          enterState(f, 'STRIKE', f.comboStep === 3 ? 0.38 : 0.26);
          f.vx = f.facing * (f.comboStep === 3 ? 165 : 95);
          f.vy = aimAssistY;
          pushEvent(state, { type: 'swing', x: f.x, y: f.y });
          break;
        }

        if (pressed.grapple) {
          spendStamina(f, 6);
          enterState(f, 'GRAPPLE_INIT', 0.28);
          f.vx = f.facing * 145;
          f.vy = aimAssistY;
          break;
        }

        if (pressed.heavy) {
          spendStamina(f, 11);
          enterState(f, 'HEAVY', 0.44);
          f.vx = f.facing * 180;
          f.vy = aimAssistY;
          pushEvent(state, { type: 'swing', x: f.x, y: f.y, heavy: true });
          break;
        }
        break;
      }

      case 'TAUNT': {
        f.vx = 0;
        f.vy = 0;
        if (f.stateTimer >= f.stateDuration) {
          enterState(f, 'IDLE', 0);
        }
        break;
      }

      case 'BLOCK': {
        f.vx *= 0.7;
        f.vy *= 0.7;
        if (!input.block || isMoving) {
          enterState(f, 'IDLE', 0);
        }
        break;
      }

      case 'DASH': {
        if (pressed.strike || pressed.heavy) {
          spendStamina(f, 8);
          enterState(f, 'RUNNING_STRIKE', 0.42);
          f.vx = f.facing * profile.dashSpeed * 1.05;
          f.vz = 95;
          pushEvent(state, { type: 'swing', x: f.x, y: f.y, heavy: true });
          break;
        }
        // Springboard bounce off the ropes!
        if (f.x <= RING.left + 8 && f.vx < -50) {
          state.ropes.leftFlex = 0.9;
          f.whipDir = 1;
          f.facing = 1;
          enterState(f, 'REBOUND', 0.55);
          f.vx = 320;
          pushEvent(state, { type: 'rope', x: f.x, y: f.y });
          break;
        }
        if (f.x >= RING.right - 8 && f.vx > 50) {
          state.ropes.rightFlex = 0.9;
          f.whipDir = -1;
          f.facing = -1;
          enterState(f, 'REBOUND', 0.55);
          f.vx = -320;
          pushEvent(state, { type: 'rope', x: f.x, y: f.y });
          break;
        }
        if (f.stateTimer >= f.stateDuration) {
          enterState(f, 'IDLE', 0);
        }
        break;
      }

      case 'GROUND_STRIKE': {
        f.vx *= 0.9;
        f.vy *= 0.9;
        if (!f.hitDealt && f.stateTimer >= 0.24 && f.z <= 18) {
          f.hitDealt = true;
          const d = dist2D(f, opp);
          if (d <= 72 && opp.state === 'KNOCKDOWN') {
            const dmg = Math.round(profile.strikeDamage * 1.25);
            applyDamage(state, f, opp, dmg, {
              knockbackX: 25,
              knockdown: true,
              knockdownDuration: 1.5,
              hitStop: 0.055,
              shake: 7,
              hypeGainAttacker: 12,
              calloutText: 'ELBOW DROP!',
              isStrike: true,
              fromSlam: true,
              unblockable: true
            });
            pushEvent(state, { type: 'mat_impact', x: opp.x, y: opp.y, color: '#ffe600', big: false });
          }
        }
        if (f.stateTimer >= f.stateDuration) {
          enterState(f, 'IDLE', 0);
        }
        break;
      }

      case 'SUBMISSION_HOLD': {
        f.vx = 0;
        f.vy = 0;
        if (opp.state !== 'IN_SUBMISSION') {
          enterState(f, 'IDLE', 0);
          break;
        }
        if (f.stateTimer >= f.stateDuration) {
          enterState(f, 'IDLE', 0);
          enterState(opp, 'KNOCKDOWN', 1.4);
          break;
        }
        break;
      }

      case 'IN_SUBMISSION': {
        f.vx = 0;
        f.vy = 0;
        f.submissionTick += dt;
        if (f.submissionTick >= 0.35) {
          f.submissionTick = 0;
          f.hp = Math.max(0, f.hp - 5);
          spendStamina(f, 8);
          addHype(opp, 4);
          pushEvent(state, { type: 'hit', x: f.x, y: f.y, damage: 5, text: 'TAP?!' });
          if (f.hp <= 0 && f.koDanger) {
            finishMatch(state, opp.slot, 'SUBMISSION');
            break;
          }
          if (f.hp <= 0) f.koDanger = true;
        }

        const mashCount = (pressed.strike ? 1 : 0) + (pressed.grapple ? 1 : 0) + (pressed.heavy ? 1 : 0) + (pressed.block ? 1 : 0);
        if (mashCount > 0) {
          f.submissionEscape = clamp(f.submissionEscape + mashCount * 18, 0, 100);
          if (f.submissionEscape >= 100) {
            enterState(f, 'IDLE', 0);
            f.invulnTimer = 0.7;
            f.vz = 120;
            enterState(opp, 'STUNNED', 0.4);
            opp.vx = -opp.facing * 150;
            setCallout(state, 'ROPE BREAK!', `${f.name} breaks the submission!`, '#00e5ff', 1.0);
            pushEvent(state, { type: 'kickout', x: f.x, y: f.y, text: 'ESCAPED!' });
          }
        }
        break;
      }

      case 'STRIKE': {
        f.vx *= 0.86;
        if (!f.hitDealt && f.stateTimer >= 0.08 && f.stateTimer <= 0.19) {
          const hitX = f.x + f.facing * 44;
          const dx = Math.abs(opp.x - hitX);
          const dy = Math.abs(opp.y - f.y);
          const oppGrounded = opp.state !== 'KNOCKDOWN' && opp.state !== 'PINNED' && opp.state !== 'BEING_SLAMMED' && opp.z < 45 && opp.invulnTimer <= 0;
          if (dx <= 54 && dy <= 40 && oppGrounded) {
            f.hitDealt = true;
            f.comboWindow = 0.5;
            const isFinisherCombo = f.comboStep === 3;
            const dmg = profile.strikeDamage + (isFinisherCombo ? 5 : 0);
            applyDamage(state, f, opp, dmg, {
              knockbackX: isFinisherCombo ? 215 : 78,
              knockdown: isFinisherCombo,
              knockdownDuration: 1.3,
              hitStop: isFinisherCombo ? 0.075 : 0.04,
              shake: isFinisherCombo ? 7 : 3,
              hypeGainAttacker: isFinisherCombo ? 12 : 7,
              isStrike: true
            });
          }
        }
        if (f.stateTimer >= f.stateDuration) {
          enterState(f, 'IDLE', 0);
        }
        break;
      }

      case 'HEAVY':
      case 'RUNNING_STRIKE': {
        f.vx *= 0.91;
        const activeStart = f.state === 'RUNNING_STRIKE' ? 0.06 : 0.14;
        const activeEnd = 0.30;
        if (!f.hitDealt && f.stateTimer >= activeStart && f.stateTimer <= activeEnd) {
          const hitX = f.x + f.facing * 48;
          const dx = Math.abs(opp.x - hitX);
          const dy = Math.abs(opp.y - f.y);
          const oppTargetable = opp.state !== 'KNOCKDOWN' && opp.state !== 'PINNED' && opp.state !== 'BEING_SLAMMED' && opp.z < 55 && opp.invulnTimer <= 0;
          if (dx <= 60 && dy <= 44 && oppTargetable) {
            f.hitDealt = true;
            const isReboundHit = opp.state === 'REBOUND' || opp.state === 'WHIPPED';
            const dmg = Math.round(profile.heavyDamage * (isReboundHit ? 1.32 : 1));
            applyDamage(state, f, opp, dmg, {
              knockbackX: 255,
              knockdown: true,
              knockdownDuration: 1.7,
              hitStop: 0.085,
              shake: 10,
              hypeGainAttacker: isReboundHit ? 22 : 14,
              calloutText: isReboundHit ? 'OUT OF NOWHERE!' : f.state === 'RUNNING_STRIKE' ? 'CLOTHESLINE!' : 'BIG BOOT!',
              isStrike: true,
              canKO: isReboundHit
            });
          }
        }
        if (f.stateTimer >= f.stateDuration) {
          enterState(f, 'IDLE', 0);
        }
        break;
      }

      case 'GRAPPLE_INIT': {
        f.vx *= 0.85;
        if (!f.hitDealt && f.stateTimer >= 0.05 && f.stateTimer <= 0.22) {
          const d = dist2D(f, opp);
          const canGrab = opp.state === 'IDLE' || opp.state === 'MOVE' || opp.state === 'BLOCK' || opp.state === 'HURT' || opp.state === 'STUNNED' || opp.state === 'REBOUND' || opp.state === 'TAUNT';
          if (d <= 76 && opp.invulnTimer <= 0 && canGrab) {
            if (opp.state === 'BLOCK' && opp.parryTimer > 0) {
              f.hitDealt = true;
              applyDamage(state, f, opp, 10, { isGrapple: true });
              break;
            }
            f.hitDealt = true;
            enterState(f, 'GRAPPLE_HOLD', 1.5);
            enterState(opp, 'GRAPPLED', 1.5);
            f.grapplePartner = opp.slot;
            opp.grapplePartner = f.slot;
            opp.grappleEscape = 0;
            f.vx = 0;
            f.vy = 0;
            opp.vx = 0;
            opp.vy = 0;
            opp.x = f.x + f.facing * 36;
            opp.y = f.y;
            opp.facing = -f.facing;
            pushEvent(state, { type: 'lockup', x: (f.x + opp.x) * 0.5, y: f.y, text: 'LOCK UP!' });
            break;
          }
        }
        if (f.stateTimer >= f.stateDuration) {
          enterState(f, 'IDLE', 0);
        }
        break;
      }

      case 'GRAPPLE_HOLD': {
        f.vx = 0;
        f.vy = 0;
        if (opp.state !== 'GRAPPLED') {
          enterState(f, 'IDLE', 0);
          break;
        }
        if (pressed.heavy) {
          if (f.hype >= 100) {
            triggerFinisher(state, f, opp);
          } else {
            triggerGrappleMove(state, f, opp, 'SIGNATURE');
          }
          break;
        }
        if (pressed.grapple) {
          if (moveX !== 0) {
            f.whipDir = moveX > 0 ? 1 : -1;
            triggerGrappleMove(state, f, opp, 'WHIP');
          } else {
            triggerGrappleMove(state, f, opp, 'SLAM');
          }
          break;
        }
        if (pressed.strike) {
          triggerGrappleMove(state, f, opp, 'SLAM');
          break;
        }
        if (f.stateTimer >= f.stateDuration) {
          enterState(f, 'IDLE', 0);
          enterState(opp, 'IDLE', 0);
          opp.vx = -f.facing * 120;
        }
        break;
      }

      case 'GRAPPLED': {
        f.vx = 0;
        f.vy = 0;
        if (pressed.block || pressed.grapple || pressed.strike) {
          f.grappleEscape += 28;
          if (f.grappleEscape >= 100) {
            enterState(f, 'IDLE', 0);
            enterState(opp, 'STUNNED', 0.45);
            opp.vx = -opp.facing * 160;
            setCallout(state, 'SHOVED OFF!', '', '#00e5ff', 0.8);
            pushEvent(state, { type: 'parry', x: f.x, y: f.y, text: 'BREAK!' });
          }
        }
        break;
      }

      case 'SLAM_EXEC':
      case 'SIGNATURE_EXEC':
      case 'FINISHER_EXEC': {
        const isLungeFinisher = f.slamStyle === 'spear' || f.slamStyle === 'rko' || f.slamStyle === 'stomp';
        if (isLungeFinisher) {
          f.vx *= 0.92;
          if (!f.hitDealt && f.stateTimer >= 0.08 && f.stateTimer <= 0.36) {
            const d = dist2D(f, opp);
            if (d <= 72 && opp.state !== 'PINNED') {
              f.hitDealt = true;
              applyDamage(state, f, opp, f.slamDamage, {
                knockbackX: 250,
                knockdown: true,
                knockdownDuration: 3.1,
                hitStop: 0.16,
                shake: 17,
                hypeGainAttacker: 10,
                hypeGainDefender: 14,
                calloutText: (f.activeMove || 'FINISHER').toUpperCase() + '!',
                isFinisher: true,
                isGrapple: true,
                canKO: true,
                unblockable: true
              });
              pushEvent(state, { type: 'mat_impact', x: opp.x, y: opp.y, color: f.pyroColor, big: true });
            }
          }
          if (f.stateTimer >= f.stateDuration) {
            enterState(f, 'IDLE', 0);
          }
          break;
        }

        // Lift -> Peak -> Mat Impact Slam!
        f.vx = 0;
        f.vy = 0;
        const impactT = f.slamImpactTime || 0.3;
        const liftProgress = clamp(f.stateTimer / impactT, 0, 1);

        if (!f.hitDealt && opp.state === 'BEING_SLAMMED') {
          const peakHeight = f.slamStyle === 'chokeslam' ? 84 : f.slamStyle === 'tombstone' ? 72 : f.slamStyle === 'f5' ? 78 : f.slamStyle === 'suplex' ? 92 : 68;
          const arcZ = liftProgress < 0.72
            ? (liftProgress / 0.72) * peakHeight
            : (1 - (liftProgress - 0.72) / 0.28) * peakHeight;
          opp.z = Math.max(0, arcZ);
          if (f.slamStyle === 'suplex') {
            // Arch overhead behind attacker
            const span = -1 + liftProgress * 2; // -1 (in front? no, flip from front to back)
            opp.x = f.x + f.facing * (30 - liftProgress * 72);
          } else if (f.slamStyle === 'f5' || f.slamStyle === 'powerslam') {
            opp.x = f.x + f.facing * (10 + Math.max(0, liftProgress - 0.65) * 90);
          } else if (f.slamStyle === 'tombstone') {
            opp.x = f.x + f.facing * 20;
          } else {
            opp.x = f.x + f.facing * 32;
          }
          opp.y = f.y + 1;
        }

        if (!f.hitDealt && f.stateTimer >= impactT) {
          f.hitDealt = true;
          opp.z = 0;
          opp.vz = 0;
          const result = applyDamage(state, f, opp, f.slamDamage, {
            knockbackX: f.slamIsFinisher ? 110 : 95,
            knockdown: true,
            knockdownDuration: f.slamIsFinisher ? 3.2 : f.slamIsSignature ? 2.1 : 1.65,
            hitStop: f.slamIsFinisher ? 0.16 : f.slamIsSignature ? 0.1 : 0.075,
            shake: f.slamIsFinisher ? 18 : f.slamIsSignature ? 12 : 8,
            hypeGainAttacker: f.slamIsFinisher ? 10 : f.slamIsSignature ? 20 : 15,
            hypeGainDefender: 10,
            calloutText: (f.activeMove || 'SLAM').toUpperCase() + '!',
            isFinisher: f.slamIsFinisher,
            isSignature: f.slamIsSignature,
            isGrapple: true,
            canKO: f.slamIsFinisher,
            fromSlam: true,
            unblockable: true
          });
          // Shake all ring ropes on heavy slams
          state.ropes.leftFlex = f.slamIsFinisher ? 0.9 : 0.45;
          state.ropes.rightFlex = f.slamIsFinisher ? 0.9 : 0.45;
          state.ropes.topFlex = f.slamIsFinisher ? 0.8 : 0.4;
          state.ropes.bottomFlex = f.slamIsFinisher ? 0.8 : 0.4;
          pushEvent(state, {
            type: 'mat_impact',
            x: opp.x,
            y: opp.y,
            color: f.slamIsFinisher ? f.pyroColor : '#ffe600',
            big: f.slamIsFinisher || f.slamIsSignature,
            result
          });
        }

        if (f.stateTimer >= f.stateDuration) {
          enterState(f, 'IDLE', 0);
        }
        break;
      }

      case 'BEING_SLAMMED': {
        if (f.stateTimer >= f.stateDuration + 0.1) {
          enterState(f, 'KNOCKDOWN', 1.6);
          f.z = 0;
        }
        break;
      }

      case 'TURNBUCKLE': {
        f.vx = 0;
        f.vy = 0;
        f.z = 88;
        f.facing = opp.x >= f.x ? 1 : -1;
        if (pressed.strike || pressed.heavy) {
          enterState(f, 'DIVING_ATTACK', 0.95);
          f.diveTargetX = opp.x;
          f.diveTargetY = opp.y;
          const flightTime = 0.54;
          f.vx = (f.diveTargetX - f.x) / flightTime;
          f.vy = (f.diveTargetY - f.y) / flightTime;
          f.vz = 155;
          setCallout(state, 'DIVING SPLASH!', `${f.name} takes flight!`, '#ff2a85', 1.1);
          pushEvent(state, { type: 'dive', x: f.x, y: f.y });
          break;
        }
        if (pressed.block || f.stateTimer >= f.stateDuration) {
          enterState(f, 'IDLE', 0);
          f.vz = -100;
        }
        break;
      }

      case 'DIVING_ATTACK': {
        if (!f.hitDealt && f.z <= 34 && f.stateTimer > 0.18) {
          const d = dist2D(f, opp);
          if (d <= 80 && opp.invulnTimer <= 0 && opp.state !== 'PINNED') {
            f.hitDealt = true;
            const dmg = Math.round(profile.heavyDamage * 1.45);
            applyDamage(state, f, opp, dmg, {
              knockbackX: 190,
              knockdown: true,
              knockdownDuration: 2.3,
              hitStop: 0.11,
              shake: 13,
              hypeGainAttacker: 24,
              calloutText: 'FROG SPLASH!',
              isSignature: true,
              canKO: true,
              unblockable: true
            });
            pushEvent(state, { type: 'mat_impact', x: opp.x, y: opp.y, color: f.pyroColor, big: true });
          }
        }
        if (f.z <= 0 && f.stateTimer > 0.25) {
          f.vx *= 0.6;
          f.vy *= 0.6;
          if (!f.hitDealt) {
            f.hitDealt = true;
            f.hp = Math.max(1, f.hp - 8);
            enterState(f, 'HURT', 0.55);
            setCallout(state, 'NOBODY HOME!', 'Crashed onto the mat!', '#ff4d2e', 1.0);
            pushEvent(state, { type: 'thud', x: f.x, y: f.y });
          } else {
            enterState(f, 'IDLE', 0);
          }
        }
        break;
      }

      case 'WHIPPED': {
        f.vx = f.whipDir * 430;
        f.vy = 0;
        f.facing = f.whipDir;
        if (f.x <= RING.left + 12) {
          f.x = RING.left + 12;
          state.ropes.leftFlex = 1.0;
          f.whipDir = 1;
          enterState(f, 'REBOUND', 0.72);
          f.vx = 285;
          f.facing = 1;
          pushEvent(state, { type: 'rope', x: f.x, y: f.y });
        } else if (f.x >= RING.right - 12) {
          f.x = RING.right - 12;
          state.ropes.rightFlex = 1.0;
          f.whipDir = -1;
          enterState(f, 'REBOUND', 0.72);
          f.vx = -285;
          f.facing = -1;
          pushEvent(state, { type: 'rope', x: f.x, y: f.y });
        } else if (f.stateTimer >= f.stateDuration) {
          enterState(f, 'IDLE', 0);
        }
        break;
      }

      case 'REBOUND': {
        f.vx = f.whipDir * 285;
        if (pressed.strike || pressed.heavy) {
          spendStamina(f, 8);
          enterState(f, 'RUNNING_STRIKE', 0.42);
          f.vx = f.whipDir * profile.dashSpeed * 1.08;
          f.vz = 110;
          pushEvent(state, { type: 'swing', x: f.x, y: f.y, heavy: true });
          break;
        }
        if (f.stateTimer >= f.stateDuration) {
          enterState(f, 'IDLE', 0);
        }
        break;
      }

      case 'WHIP_THROW':
      case 'HURT':
      case 'STUNNED': {
        f.vx *= 0.88;
        f.vy *= 0.88;
        if (f.state === 'HURT' && f.stateTimer >= 0.22 && input.block) {
          enterState(f, 'BLOCK', 0);
          f.parryTimer = 0.16;
          break;
        }
        if (f.stateTimer >= f.stateDuration) {
          enterState(f, 'IDLE', 0);
        }
        break;
      }

      case 'KNOCKDOWN': {
        f.vx *= 0.88;
        f.vy *= 0.88;
        if (state.phase === 'FIGHT' && f.stateTimer >= f.stateDuration) {
          enterState(f, 'IDLE', 0);
          f.invulnTimer = 0.55;
        }
        break;
      }

      case 'PIN_ATTEMPT': {
        f.vx = 0;
        f.vy = 0;
        if (opp.state !== 'PINNED') {
          enterState(f, 'IDLE', 0);
        }
        break;
      }

      case 'PINNED': {
        f.vx = 0;
        f.vy = 0;
        const mashCount = (pressed.strike ? 1 : 0) + (pressed.grapple ? 1 : 0) + (pressed.heavy ? 1 : 0) + (pressed.block ? 1 : 0);
        if (mashCount > 0) {
          const hpFactor = 0.25 + (f.hp / f.maxHp) * 0.95;
          const koPenalty = f.koDanger ? 0.55 : 1.0;
          const gain = mashCount * 16.5 * hpFactor * koPenalty;
          f.kickOutProgress = clamp(f.kickOutProgress + gain, 0, 100);
          pushEvent(state, { type: 'mash', slot: f.slot, progress: f.kickOutProgress });

          if (f.kickOutProgress >= 100) {
            const nearFall = state.referee.count >= 2;
            if (nearFall) {
              f.stats.nearFalls += 1;
              addHype(f, 26);
            } else {
              addHype(f, 12);
            }
            enterState(f, 'IDLE', 0);
            f.invulnTimer = 0.9;
            f.vz = 140;
            enterState(opp, 'STUNNED', 0.45);
            opp.vx = -opp.facing * 200;
            state.referee.state = 'PATROL';
            state.referee.count = 0;
            state.cameraShake = 8;
            setCallout(
              state,
              nearFall ? 'KICK OUT AT TWO!!' : 'KICK OUT!',
              nearFall ? 'SO CLOSE! THE ARENA EXPLODES!' : `${f.name} kicks out!`,
              '#00e5ff',
              1.3
            );
            pushEvent(state, { type: 'kickout', x: f.x, y: f.y, nearFall });
          }
        }
        break;
      }

      default:
        break;
    }

    f.x += f.vx * dt;
    f.y += f.vy * dt;

    if (f.x < RING.left) {
      f.x = RING.left;
      if (Math.abs(f.vx) > 150) state.ropes.leftFlex = 0.7;
      f.vx = 0;
    } else if (f.x > RING.right) {
      f.x = RING.right;
      if (Math.abs(f.vx) > 150) state.ropes.rightFlex = 0.7;
      f.vx = 0;
    }

    if (f.y < RING.top) {
      f.y = RING.top;
      if (Math.abs(f.vy) > 100) state.ropes.topFlex = 0.6;
      f.vy = 0;
    } else if (f.y > RING.bottom) {
      f.y = RING.bottom;
      if (Math.abs(f.vy) > 100) state.ropes.bottomFlex = 0.6;
      f.vy = 0;
    }

    savePrevInput(f, input);
  }

  function stepReferee(state, dt) {
    const ref = state.referee;
    const p0 = state.fighters[0];
    const p1 = state.fighters[1];
    const pinned = p0.state === 'PINNED' ? p0 : p1.state === 'PINNED' ? p1 : null;
    const pinner = pinned ? state.fighters[1 - pinned.slot] : null;

    if (!pinned || state.phase !== 'FIGHT') {
      ref.state = 'PATROL';
      ref.count = 0;
      ref.countTimer = 0;
      const targetX = clamp((p0.x + p1.x) * 0.25, -180, 180);
      const targetY = -98;
      ref.x += (targetX - ref.x) * 3.5 * dt;
      ref.y += (targetY - ref.y) * 3.5 * dt;
      ref.facing = (p0.x + p1.x) * 0.5 >= ref.x ? 1 : -1;
      return;
    }

    const spotX = pinned.x;
    const spotY = clamp(pinned.y - 34, RING.top + 10, RING.bottom - 20);
    const d = Math.hypot(spotX - ref.x, spotY - ref.y);

    if (ref.state === 'RUN_TO_PIN') {
      if (d > 22) {
        const spd = 360;
        ref.x += ((spotX - ref.x) / d) * spd * dt;
        ref.y += ((spotY - ref.y) / d) * spd * dt;
        ref.facing = spotX >= ref.x ? 1 : -1;
      } else {
        ref.state = 'COUNTING';
        ref.countTimer = 0.15;
      }
      return;
    }

    if (ref.state === 'COUNTING') {
      ref.countTimer += dt;
      if (ref.count === 0 && ref.countTimer >= 0.45) {
        ref.count = 1;
        setCallout(state, 'ONE!', '', '#ffe600', 0.75);
        pushEvent(state, { type: 'count', count: 1, x: ref.x, y: ref.y });
      } else if (ref.count === 1 && ref.countTimer >= 1.35) {
        ref.count = 2;
        setCallout(state, 'TWO!', 'KICK OUT NOW!', '#ff8800', 0.85);
        pushEvent(state, { type: 'count', count: 2, x: ref.x, y: ref.y });
      } else if (ref.count === 2 && ref.countTimer >= 2.35) {
        ref.count = 3;
        pushEvent(state, { type: 'count', count: 3, x: ref.x, y: ref.y });
        finishMatch(state, pinner.slot, 'PINFALL');
      }
    }
  }

  function stepMatch(state, rawInputs, dt = FIXED_DT) {
    state.events = [];

    state.cameraShake = Math.max(0, state.cameraShake - 28 * dt);
    state.flashAlpha = Math.max(0, state.flashAlpha - 2.4 * dt);
    state.cameraZoom += (1 - state.cameraZoom) * 8 * dt;
    state.ropes.leftFlex = Math.max(0, state.ropes.leftFlex - 3.8 * dt);
    state.ropes.rightFlex = Math.max(0, state.ropes.rightFlex - 3.8 * dt);
    state.ropes.topFlex = Math.max(0, state.ropes.topFlex - 3.8 * dt);
    state.ropes.bottomFlex = Math.max(0, state.ropes.bottomFlex - 3.8 * dt);

    if (state.callout.timer > 0) {
      state.callout.timer = Math.max(0, state.callout.timer - dt);
    }

    if (state.phase === 'INTRO') {
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) {
        state.phase = 'FIGHT';
        setCallout(state, 'FIGHT!', 'RING THE BELL!', '#ffe600', 1.1);
        pushEvent(state, { type: 'bell_start' });
      }
      return state;
    }

    if (state.hitStop > 0) {
      state.hitStop = Math.max(0, state.hitStop - dt);
      return state;
    }

    if (state.phase === 'FIGHT') {
      state.matchTime += dt;
    }

    const p0 = state.fighters[0];
    const p1 = state.fighters[1];
    const in0 = rawInputs[0] || emptyInput();
    const in1 = state.mode === 'cpu' && state.phase === 'FIGHT'
      ? computeAIInput(state, p1, p0, dt)
      : (rawInputs[1] || emptyInput());

    stepFighter(state, p0, p1, in0, dt);
    stepFighter(state, p1, p0, in1, dt);

    const bothStanding = (p0.state === 'IDLE' || p0.state === 'MOVE') && (p1.state === 'IDLE' || p1.state === 'MOVE');
    if (bothStanding) {
      const dx = p1.x - p0.x;
      const dy = p1.y - p0.y;
      const d = Math.hypot(dx, dy);
      if (d > 0 && d < 36) {
        const push = (36 - d) * 0.5;
        p0.x = clamp(p0.x - (dx / d) * push, RING.left, RING.right);
        p1.x = clamp(p1.x + (dx / d) * push, RING.left, RING.right);
      }
    }

    stepReferee(state, dt);

    return state;
  }

  return {
    FIXED_DT,
    RING,
    ACTION_KEYS,
    createMatchState,
    emptyInput,
    stepMatch
  };
}));
