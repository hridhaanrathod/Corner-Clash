(function (root) {
  const LOGICAL_W = 1280;
  const LOGICAL_H = 720;
  const CENTER_X = LOGICAL_W / 2;
  const CENTER_Y = 450;
  const WORLD_SCALE = 1.24;

  function worldToScreen(wx, wy, wz = 0) {
    const depthScale = 1 + (wy / 142) * 0.09;
    return {
      x: CENTER_X + wx * WORLD_SCALE * depthScale,
      y: CENTER_Y + wy * 0.86 - wz * 1.18,
      scale: depthScale * 1.18
    };
  }

  class ArenaRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.canvas.width = LOGICAL_W;
      this.canvas.height = LOGICAL_H;
      this.ctx = canvas.getContext('2d');
      this.particles = [];
      this.floatingTexts = [];
      this.crowdFlashes = [];
      this.shockwaves = [];
      this.pyros = [];
      this.scuffMarks = [];
      this.portraitCache = {};
      this.time = 0;

      // Multi-tier crowd seats
      this.crowd = [];
      for (let row = 0; row < 4; row += 1) {
        const yBase = 148 + row * 34;
        const count = 42 + row * 5;
        for (let i = 0; i < count; i += 1) {
          this.crowd.push({
            x: (i / (count - 1)) * LOGICAL_W + (row % 2 ? 10 : -8),
            y: yBase + Math.sin(i * 1.9 + row) * 4,
            phase: (i * 0.67 + row * 1.7) % (Math.PI * 2),
            shirt: ['#1e2742', '#2f1e3f', '#192b3b', '#3a202b', '#26304c'][(i + row) % 5],
            skin: ['#d9a585', '#b97e5a', '#e8bfa4', '#8e5a3b'][(i * 3 + row) % 4],
            scale: 0.78 + row * 0.11
          });
        }
      }
    }

    resetFX() {
      this.particles = [];
      this.floatingTexts = [];
      this.crowdFlashes = [];
      this.shockwaves = [];
      this.pyros = [];
      this.scuffMarks = [];
    }

    spawnPyro(color) {
      const xs = [190, 320, LOGICAL_W - 320, LOGICAL_W - 190];
      for (const px of xs) {
        for (let i = 0; i < 18; i += 1) {
          this.pyros.push({
            x: px + (Math.random() - 0.5) * 26,
            y: 265,
            vx: (Math.random() - 0.5) * 46,
            vy: -240 - Math.random() * 220,
            life: 0.55 + Math.random() * 0.35,
            maxLife: 0.9,
            size: 4 + Math.random() * 5,
            color: i % 3 === 0 ? '#ffffff' : color || '#ffe600'
          });
        }
      }
    }

    ingestEvents(events) {
      if (!events || !events.length) return;
      for (const evt of events) {
        const pos = typeof evt.x === 'number'
          ? worldToScreen(evt.x, evt.y || 0, 40)
          : { x: CENTER_X, y: CENTER_Y - 50 };
        const matPos = typeof evt.x === 'number'
          ? worldToScreen(evt.x, evt.y || 0, 0)
          : { x: CENTER_X, y: CENTER_Y };

        if (evt.type === 'mat_impact') {
          this.shockwaves.push({
            x: matPos.x,
            y: matPos.y,
            radius: 12,
            maxRadius: evt.big ? 170 : 105,
            life: evt.big ? 0.52 : 0.36,
            maxLife: evt.big ? 0.52 : 0.36,
            color: evt.color || '#ffe600'
          });
          if (this.scuffMarks.length < 28) {
            this.scuffMarks.push({ x: matPos.x, y: matPos.y, r: evt.big ? 22 : 13 });
          }
          if (evt.big) {
            this.spawnPyro(evt.color || '#ff2a85');
          }
        } else if (evt.type === 'bell' || evt.type === 'taunt' || evt.type === 'finisher_launch') {
          this.spawnPyro(evt.pyroColor || '#ffe600');
        }

        if (evt.type === 'hit' || evt.type === 'slam' || evt.type === 'signature' || evt.type === 'finisher' || evt.type === 'ko') {
          const isBig = evt.type === 'finisher' || evt.type === 'signature' || evt.type === 'ko';
          const count = isBig ? 28 : evt.type === 'slam' ? 16 : 9;
          const color = evt.pyroColor || (evt.type === 'finisher' ? '#ff2a85' : '#ffe600');
          for (let i = 0; i < count; i += 1) {
            const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
            const spd = (isBig ? 230 : 140) * (0.4 + Math.random() * 0.95);
            this.particles.push({
              x: pos.x,
              y: pos.y,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd - 55,
              life: 0.38 + Math.random() * 0.28,
              maxLife: 0.66,
              size: isBig ? 5.5 : 3.5,
              color: i % 2 === 0 ? color : '#ffffff'
            });
          }
          if (evt.damage) {
            this.floatingTexts.push({
              x: pos.x,
              y: pos.y - 34,
              text: isBig ? `${evt.text} -${evt.damage}` : `-${evt.damage}`,
              color: isBig ? color : '#ffe600',
              scale: isBig ? 1.45 : 1.05,
              life: 1.0,
              maxLife: 1.0
            });
          }
          if (isBig) {
            for (let f = 0; f < 8; f += 1) {
              this.crowdFlashes.push({
                x: 60 + Math.random() * (LOGICAL_W - 120),
                y: 120 + Math.random() * 135,
                life: 0.25
              });
            }
          }
        } else if (evt.type === 'parry' || evt.type === 'kickout') {
          this.floatingTexts.push({
            x: pos.x,
            y: pos.y - 44,
            text: evt.text || 'KICK OUT!',
            color: '#00e5ff',
            scale: 1.35,
            life: 1.05,
            maxLife: 1.05
          });
          this.shockwaves.push({
            x: matPos.x,
            y: matPos.y,
            radius: 10,
            maxRadius: 115,
            life: 0.38,
            maxLife: 0.38,
            color: '#00e5ff'
          });
        } else if (evt.type === 'count') {
          this.shockwaves.push({
            x: matPos.x,
            y: matPos.y,
            radius: 8,
            maxRadius: 90,
            life: 0.34,
            maxLife: 0.34,
            color: evt.count === 3 ? '#ff2a85' : '#ffe600'
          });
        } else if (evt.type === 'thud' || evt.type === 'dash') {
          for (let i = 0; i < 6; i += 1) {
            this.particles.push({
              x: matPos.x + (Math.random() - 0.5) * 32,
              y: matPos.y + 4,
              vx: (Math.random() - 0.5) * 110,
              vy: -Math.random() * 50,
              life: 0.32,
              maxLife: 0.32,
              size: 4.5,
              color: 'rgba(255,255,255,0.55)'
            });
          }
        }
      }
    }

    updateFX(dt) {
      this.time += dt;
      for (let i = this.particles.length - 1; i >= 0; i -= 1) {
        const p = this.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 360 * dt;
        p.life -= dt;
        if (p.life <= 0) this.particles.splice(i, 1);
      }
      for (let i = this.pyros.length - 1; i >= 0; i -= 1) {
        const p = this.pyros[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 290 * dt;
        p.life -= dt;
        if (p.life <= 0) this.pyros.splice(i, 1);
      }
      for (let i = this.shockwaves.length - 1; i >= 0; i -= 1) {
        const sw = this.shockwaves[i];
        sw.life -= dt;
        const t = 1 - sw.life / sw.maxLife;
        sw.radius = 12 + (sw.maxRadius - 12) * t;
        if (sw.life <= 0) this.shockwaves.splice(i, 1);
      }
      for (let i = this.floatingTexts.length - 1; i >= 0; i -= 1) {
        const ft = this.floatingTexts[i];
        ft.y -= 42 * dt;
        ft.life -= dt;
        if (ft.life <= 0) this.floatingTexts.splice(i, 1);
      }
      for (let i = this.crowdFlashes.length - 1; i >= 0; i -= 1) {
        this.crowdFlashes[i].life -= dt;
        if (this.crowdFlashes[i].life <= 0) this.crowdFlashes.splice(i, 1);
      }
      if (Math.random() < 0.08) {
        this.crowdFlashes.push({
          x: 50 + Math.random() * (LOGICAL_W - 100),
          y: 120 + Math.random() * 135,
          life: 0.16
        });
      }
    }

    getPortraitImage(profileId) {
      if (!root.WrestlingRoster) return null;
      if (this.portraitCache[profileId]) {
        const entry = this.portraitCache[profileId];
        return entry.complete && entry.naturalWidth > 0 ? entry : null;
      }
      const w = root.WrestlingRoster.getWrestler(profileId);
      if (!w || !w.image) return null;
      const img = new Image();
      img.src = w.image;
      this.portraitCache[profileId] = img;
      return null;
    }

    drawBackdrop(ctx, state) {
      const skyGrad = ctx.createLinearGradient(0, 0, 0, LOGICAL_H);
      skyGrad.addColorStop(0, '#04060d');
      skyGrad.addColorStop(0.45, '#0e142c');
      skyGrad.addColorStop(1, '#070912');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

      // Arena ceiling steel truss
      ctx.fillStyle = '#0b0f1b';
      ctx.fillRect(0, 0, LOGICAL_W, 24);
      ctx.strokeStyle = '#1f2944';
      ctx.lineWidth = 2;
      for (let x = 0; x < LOGICAL_W; x += 36) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + 18, 24);
        ctx.lineTo(x + 36, 0);
        ctx.stroke();
      }

      // Titantron LED Jumbotron
      const f0 = state.fighters[0];
      const f1 = state.fighters[1];
      const tronX = 240;
      const tronW = LOGICAL_W - 480;
      ctx.fillStyle = '#0a0f1f';
      ctx.fillRect(tronX, 24, tronW, 88);

      const tronGrad = ctx.createLinearGradient(tronX, 24, tronX + tronW, 24);
      tronGrad.addColorStop(0, f0.primaryColor || '#00e5ff');
      tronGrad.addColorStop(0.5, '#192242');
      tronGrad.addColorStop(1, f1.primaryColor || '#ff2a85');
      ctx.save();
      ctx.globalAlpha = 0.25;
      ctx.fillStyle = tronGrad;
      ctx.fillRect(tronX, 24, tronW, 88);
      ctx.restore();

      // Animated equalizer bars on Titantron
      ctx.save();
      ctx.globalAlpha = 0.24;
      for (let i = 0; i < 32; i += 1) {
        const bh = 12 + Math.abs(Math.sin(this.time * 4 + i * 0.5)) * 46;
        ctx.fillStyle = i < 16 ? f0.primaryColor : f1.primaryColor;
        ctx.fillRect(tronX + 18 + i * ((tronW - 36) / 32), 108 - bh, 14, bh);
      }
      ctx.restore();

      ctx.strokeStyle = '#384b7a';
      ctx.lineWidth = 3;
      ctx.strokeRect(tronX, 24, tronW, 88);

      ctx.save();
      ctx.textAlign = 'center';
      ctx.font = '900 13px "Chakra Petch", sans-serif';
      ctx.fillStyle = '#ffe600';
      ctx.fillText('GRAVITY WRESTLING FEDERATION • PAY-PER-VIEW MAIN EVENT', CENTER_X, 46);
      ctx.font = '900 24px "Chakra Petch", Impact, sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(`${f0.name}  VS  ${f1.name}`, CENTER_X, 82);
      ctx.restore();

      // Titantron Fighter Portraits
      const p0Img = this.getPortraitImage(f0.profileId);
      const p1Img = this.getPortraitImage(f1.profileId);
      const drawTronAvatar = (img, x, y, borderColor) => {
        if (!img) return;
        ctx.save();
        ctx.beginPath();
        ctx.arc(x, y, 28, 0, Math.PI * 2);
        ctx.closePath();
        ctx.clip();
        ctx.drawImage(img, x - 28, y - 28, 56, 56);
        ctx.restore();
        ctx.strokeStyle = borderColor || '#ffffff';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(x, y, 28, 0, Math.PI * 2);
        ctx.stroke();
      };
      drawTronAvatar(p0Img, tronX + 46, 68, f0.primaryColor);
      drawTronAvatar(p1Img, tronX + tronW - 46, 68, f1.primaryColor);

      // Volumetric sweeping spotlights
      ctx.save();
      const sway = Math.sin(this.time * 0.85) * 48;
      const drawBeam = (x1, x2, targetX, color) => {
        const g = ctx.createLinearGradient(0, 0, 0, 560);
        g.addColorStop(0, color);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(x1, 0);
        ctx.lineTo(x2, 0);
        ctx.lineTo(targetX + 190, 580);
        ctx.lineTo(targetX - 190, 580);
        ctx.closePath();
        ctx.fill();
      };
      drawBeam(210, 275, CENTER_X - 90 + sway, 'rgba(0, 229, 255, 0.11)');
      drawBeam(LOGICAL_W - 275, LOGICAL_W - 210, CENTER_X + 90 - sway, 'rgba(255, 42, 133, 0.11)');
      drawBeam(CENTER_X - 45, CENTER_X + 45, CENTER_X, 'rgba(255, 255, 255, 0.08)');
      ctx.restore();

      // Crowd silhouettes with heads + cheers
      const hypeMax = Math.max(f0.hype, f1.hype);
      const excitement = state.referee.count >= 2 || hypeMax >= 100 ? 8.5 : 3.0;
      for (const c of this.crowd) {
        const bob = Math.sin(this.time * excitement + c.phase) * 3.8;
        ctx.fillStyle = c.shirt;
        ctx.fillRect(c.x - 10 * c.scale, c.y + 6 * c.scale + bob, 20 * c.scale, 28 * c.scale);
        ctx.fillStyle = c.skin;
        ctx.beginPath();
        ctx.arc(c.x, c.y + bob, 7.5 * c.scale, 0, Math.PI * 2);
        ctx.fill();
        if (excitement > 6 && Math.sin(c.phase * 5) > 0.3) {
          ctx.strokeStyle = c.skin;
          ctx.lineWidth = 3 * c.scale;
          ctx.beginPath();
          ctx.moveTo(c.x + 8 * c.scale, c.y + 8 * c.scale + bob);
          ctx.lineTo(c.x + 12 * c.scale, c.y - 10 * c.scale + bob);
          ctx.stroke();
        }
      }

      // Crowd flashes
      for (const fl of this.crowdFlashes) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, fl.life * 4.5);
        const rad = ctx.createRadialGradient(fl.x, fl.y, 1, fl.x, fl.y, 14);
        rad.addColorStop(0, '#ffffff');
        rad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = rad;
        ctx.beginPath();
        ctx.arc(fl.x, fl.y, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Pyro columns
      for (const p of this.pyros) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Ringside floor & barricade
      ctx.fillStyle = '#090c16';
      ctx.fillRect(0, 266, LOGICAL_W, LOGICAL_H - 266);
      ctx.fillStyle = '#1d263f';
      ctx.fillRect(0, 262, LOGICAL_W, 8);

      // Ringside padded mats
      ctx.fillStyle = '#121829';
      ctx.fillRect(70, 510, LOGICAL_W - 140, 210);
      ctx.strokeStyle = '#24304f';
      ctx.lineWidth = 2;
      ctx.strokeRect(70, 510, LOGICAL_W - 140, 210);

      // Steel ring steps (bottom-left)
      ctx.fillStyle = '#53607d';
      ctx.fillRect(102, 540, 64, 18);
      ctx.fillStyle = '#6c7b9c';
      ctx.fillRect(110, 524, 52, 16);
      ctx.fillStyle = '#8999bd';
      ctx.fillRect(118, 510, 40, 14);

      // Broadcast Announce Table (bottom-right)
      ctx.fillStyle = '#1b2238';
      ctx.fillRect(LOGICAL_W - 225, 590, 165, 58);
      ctx.fillStyle = '#ff2a85';
      ctx.fillRect(LOGICAL_W - 225, 590, 165, 6);
      ctx.fillStyle = '#7c8db5';
      ctx.font = 'bold 11px "Chakra Petch", sans-serif';
      ctx.fillText('GWF COMMENTARY', LOGICAL_W - 196, 624);
    }

    drawRingBase(ctx) {
      const tl = worldToScreen(-365, -148, 0);
      const tr = worldToScreen(365, -148, 0);
      const br = worldToScreen(365, 148, 0);
      const bl = worldToScreen(-365, 148, 0);

      // Drop shadow under ring apron
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(bl.x - 20, bl.y + 72, br.x - bl.x + 40, 24);

      // Ring skirt / apron
      const apronGrad = ctx.createLinearGradient(0, bl.y, 0, bl.y + 84);
      apronGrad.addColorStop(0, '#16213d');
      apronGrad.addColorStop(1, '#0b101e');
      ctx.fillStyle = apronGrad;
      ctx.beginPath();
      ctx.moveTo(bl.x, bl.y);
      ctx.lineTo(br.x, br.y);
      ctx.lineTo(br.x + 12, br.y + 82);
      ctx.lineTo(bl.x - 12, bl.y + 82);
      ctx.closePath();
      ctx.fill();

      // LED Ribbon along apron
      ctx.fillStyle = '#ff2a85';
      ctx.fillRect(bl.x, bl.y + 5, br.x - bl.x, 6);
      ctx.fillStyle = '#00e5ff';
      ctx.fillRect(bl.x - 6, bl.y + 68, br.x - bl.x + 12, 5);

      ctx.save();
      ctx.font = '900 22px "Chakra Petch", Impact, sans-serif';
      ctx.fillStyle = '#f3f6ff';
      ctx.textAlign = 'center';
      ctx.fillText('GWF • WRESTLEMANIA EDITION • LIVE PPV', CENTER_X, bl.y + 46);
      ctx.restore();

      // Ring canvas mat
      const matGrad = ctx.createRadialGradient(CENTER_X, CENTER_Y - 20, 40, CENTER_X, CENTER_Y, 520);
      matGrad.addColorStop(0, '#e8eef9');
      matGrad.addColorStop(0.65, '#ccd6ea');
      matGrad.addColorStop(1, '#9fb0d0');
      ctx.fillStyle = matGrad;
      ctx.beginPath();
      ctx.moveTo(tl.x, tl.y);
      ctx.lineTo(tr.x, tr.y);
      ctx.lineTo(br.x, br.y);
      ctx.lineTo(bl.x, bl.y);
      ctx.closePath();
      ctx.fill();

      // Canvas seam lines
      ctx.strokeStyle = 'rgba(40, 58, 96, 0.16)';
      ctx.lineWidth = 1.5;
      for (let i = -2; i <= 2; i += 1) {
        const topP = worldToScreen(i * 120, -148, 0);
        const botP = worldToScreen(i * 120, 148, 0);
        ctx.beginPath();
        ctx.moveTo(topP.x, topP.y);
        ctx.lineTo(botP.x, botP.y);
        ctx.stroke();
      }

      ctx.strokeStyle = '#2d3b60';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(tl.x, tl.y);
      ctx.lineTo(tr.x, tr.y);
      ctx.lineTo(br.x, br.y);
      ctx.lineTo(bl.x, bl.y);
      ctx.closePath();
      ctx.stroke();

      // Center Ring Logo
      const c = worldToScreen(0, 0, 0);
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.scale(1.55, 0.72);
      ctx.beginPath();
      ctx.arc(0, 0, 74, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 42, 133, 0.28)';
      ctx.lineWidth = 8;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 52, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(0, 130, 220, 0.25)';
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.restore();

      // Scuff marks from big slams
      for (const sm of this.scuffMarks) {
        ctx.save();
        ctx.fillStyle = 'rgba(60, 72, 102, 0.14)';
        ctx.beginPath();
        ctx.ellipse(sm.x, sm.y, sm.r * 1.4, sm.r * 0.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Mat impact shockwaves
      for (const sw of this.shockwaves) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, sw.life / sw.maxLife);
        ctx.strokeStyle = sw.color;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(sw.x, sw.y, sw.radius * 1.35, sw.radius * 0.55, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    drawRingPostsAndRopes(ctx, state, layer) {
      const corners = [
        { wx: -365, wy: -148, color: '#ef233c', back: true },
        { wx: 365, wy: -148, color: '#00b4d8', back: true },
        { wx: -365, wy: 148, color: '#00b4d8', back: false },
        { wx: 365, wy: 148, color: '#ef233c', back: false }
      ];

      const ropeHeights = [30, 62, 94];
      const ropeColors = ['#2979ff', '#f8fafc', '#ff2a55'];

      const tl = worldToScreen(-365, -148, 0);
      const tr = worldToScreen(365, -148, 0);
      const bl = worldToScreen(-365, 148, 0);
      const br = worldToScreen(365, 148, 0);

      if (layer === 'back') {
        for (const c of corners.filter((p) => p.back)) {
          const p = worldToScreen(c.wx, c.wy, 0);
          ctx.fillStyle = '#64748b';
          ctx.fillRect(p.x - 6, p.y - 118, 12, 120);
          ctx.fillStyle = '#94a3b8';
          ctx.fillRect(p.x - 2, p.y - 118, 4, 120);
          // Turnbuckle pads
          for (const rh of ropeHeights) {
            ctx.fillStyle = c.color;
            ctx.fillRect(p.x - 9, p.y - rh - 10, 18, 20);
            ctx.fillStyle = 'rgba(255,255,255,0.22)';
            ctx.fillRect(p.x - 7, p.y - rh - 8, 5, 16);
          }
        }

        for (let r = 0; r < 3; r += 1) {
          const h = ropeHeights[r];
          const flex = Math.sin(this.time * 24) * state.ropes.topFlex * 16;
          ctx.strokeStyle = ropeColors[r];
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(tl.x, tl.y - h);
          ctx.quadraticCurveTo(CENTER_X, tl.y - h - flex, tr.x, tr.y - h);
          ctx.stroke();
        }
        return;
      }

      // Side ropes
      for (let r = 0; r < 3; r += 1) {
        const h = ropeHeights[r];
        const lFlex = Math.sin(this.time * 28) * state.ropes.leftFlex * 24;
        const rFlex = Math.sin(this.time * 28) * state.ropes.rightFlex * 24;
        ctx.strokeStyle = ropeColors[r];
        ctx.lineWidth = 5;

        ctx.beginPath();
        ctx.moveTo(tl.x, tl.y - h);
        ctx.quadraticCurveTo((tl.x + bl.x) * 0.5 - lFlex, (tl.y + bl.y) * 0.5 - h, bl.x, bl.y - h);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(tr.x, tr.y - h);
        ctx.quadraticCurveTo((tr.x + br.x) * 0.5 + rFlex, (tr.y + br.y) * 0.5 - h, br.x, br.y - h);
        ctx.stroke();
      }

      // Front ropes
      ctx.save();
      ctx.globalAlpha = 0.8;
      for (let r = 0; r < 3; r += 1) {
        const h = ropeHeights[r];
        const flex = Math.sin(this.time * 24) * state.ropes.bottomFlex * 16;
        ctx.strokeStyle = ropeColors[r];
        ctx.lineWidth = 5.5;
        ctx.beginPath();
        ctx.moveTo(bl.x, bl.y - h);
        ctx.quadraticCurveTo(CENTER_X, bl.y - h + flex, br.x, br.y - h);
        ctx.stroke();
      }
      ctx.restore();

      for (const c of corners.filter((p) => !p.back)) {
        const p = worldToScreen(c.wx, c.wy, 0);
        ctx.fillStyle = '#64748b';
        ctx.fillRect(p.x - 7, p.y - 120, 14, 122);
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(p.x - 2, p.y - 120, 4, 122);
        for (const rh of ropeHeights) {
          ctx.fillStyle = c.color;
          ctx.fillRect(p.x - 10, p.y - rh - 10, 20, 20);
        }
      }
    }

    drawReferee(ctx, ref) {
      const p = worldToScreen(ref.x, ref.y, 0);
      const s = p.scale * 0.92;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(s * ref.facing, s);

      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.beginPath();
      ctx.ellipse(0, 3, 18, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      if (ref.state === 'COUNTING') {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(-12, -20, 26, 20);
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(-10, -44, 22, 26);
        ctx.fillStyle = '#0f172a';
        for (let sx = -8; sx <= 8; sx += 6) ctx.fillRect(sx, -44, 3, 26);
        ctx.fillStyle = '#eab696';
        ctx.beginPath();
        ctx.arc(4, -55, 9.5, 0, Math.PI * 2);
        ctx.fill();
        const slamWave = Math.sin(this.time * 18) * 11;
        ctx.strokeStyle = '#eab696';
        ctx.lineWidth = 5.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(8, -34);
        ctx.lineTo(26, -10 + slamWave);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(-10, -30, 8, 30);
        ctx.fillRect(2, -30, 8, 30);
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(-12, -60, 24, 31);
        ctx.fillStyle = '#0f172a';
        for (let sx = -10; sx <= 8; sx += 6) ctx.fillRect(sx, -60, 3, 31);
        ctx.fillStyle = '#eab696';
        ctx.beginPath();
        ctx.arc(0, -71, 9.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#334155';
        ctx.fillRect(-8, -81, 16, 5);
      }
      ctx.restore();
    }

    drawFighter(ctx, f, opp) {
      const profile = root.WrestlingRoster ? root.WrestlingRoster.getWrestler(f.profileId) : {};
      const hScale = f.heightScale || profile.heightScale || 1;
      const bScale = f.bulkScale || profile.bulkScale || 1;

      const shadowPos = worldToScreen(f.x, f.y, 0);
      const bodyPos = worldToScreen(f.x, f.y, f.z);
      const s = bodyPos.scale;

      // Ground shadow
      const shadowFactor = Math.max(0.42, 1 - f.z / 220);
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.38)';
      ctx.beginPath();
      ctx.ellipse(shadowPos.x, shadowPos.y + 4, 26 * s * bScale * shadowFactor, 9.5 * s * shadowFactor, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Finisher ready aura
      if (f.hype >= 100) {
        ctx.save();
        const pulse = 0.5 + 0.5 * Math.sin(this.time * 10);
        ctx.strokeStyle = f.pyroColor || f.primaryColor;
        ctx.globalAlpha = 0.6 + pulse * 0.35;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.ellipse(bodyPos.x, bodyPos.y, 32 * s * bScale + pulse * 7, 12 * s, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.translate(bodyPos.x, bodyPos.y);
      ctx.scale(s * f.facing * bScale, s * hScale);

      if (f.invulnTimer > 0 && Math.floor(this.time * 18) % 2 === 0) {
        ctx.globalAlpha = 0.55;
      }

      const isDown = f.state === 'KNOCKDOWN' || f.state === 'PINNED' || f.state === 'DEFEAT';
      const isDiving = f.state === 'DIVING_ATTACK';

      if (isDown) {
        ctx.rotate(-Math.PI / 2);
        ctx.translate(10, -14);
      } else if (f.state === 'BEING_SLAMMED') {
        if (f.slamStyle === 'tombstone') {
          ctx.rotate(Math.PI);
          ctx.translate(0, 76);
        } else if (f.slamStyle === 'f5' || f.slamStyle === 'powerslam') {
          ctx.rotate(-Math.PI / 2);
          ctx.translate(22, 0);
        } else {
          ctx.rotate(-0.95);
        }
      } else if (isDiving) {
        ctx.rotate(0.88);
      } else if (f.state === 'HURT' || f.state === 'STUNNED') {
        ctx.rotate(-0.18);
      } else if (f.state === 'PIN_ATTEMPT') {
        ctx.rotate(0.66);
        ctx.translate(10, 12);
      } else if (f.state === 'FINISHER_EXEC' && f.slamStyle === 'spear') {
        ctx.rotate(0.68);
      }

      const walkCycle = f.state === 'MOVE' || f.state === 'DASH' || f.state === 'WHIPPED' || f.state === 'REBOUND'
        ? Math.sin(f.animTime * 16) * 9
        : 0;
      const idleBob = f.state === 'IDLE' ? Math.sin(f.animTime * 5) * 1.8 : 0;

      const skin = f.skinColor || profile.skinColor || '#d9a484';
      const pri = f.primaryColor || profile.primaryColor || '#00e5ff';
      const sec = f.secondaryColor || profile.secondaryColor || '#151926';
      const trim = f.trimColor || profile.trimColor || '#ffe600';
      const gear = profile.gear || 'trunks';

      // Legs
      const legColor = gear === 'tights' || gear === 'lucha_pants' || gear === 'singlet_long' || gear === 'kane_singlet' || gear === 'tank_pants'
        ? sec
        : gear === 'jorts'
          ? '#3b5998'
          : skin;
      ctx.fillStyle = legColor;
      ctx.fillRect(-14 + walkCycle * 0.4, -34, 10, 20);
      ctx.fillRect(4 - walkCycle * 0.4, -34, 10, 20);

      // Kneepads
      if (gear !== 'jorts' && gear !== 'tank_pants') {
        ctx.fillStyle = '#0f131d';
        ctx.fillRect(-14.5 + walkCycle * 0.4, -24, 11, 6);
        ctx.fillRect(3.5 - walkCycle * 0.4, -24, 11, 6);
      }

      // Laced Wrestling Boots
      ctx.fillStyle = '#0e111a';
      ctx.fillRect(-16 + walkCycle * 0.4, -15, 13, 15);
      ctx.fillRect(3 - walkCycle * 0.4, -15, 13, 15);
      ctx.fillStyle = trim;
      ctx.fillRect(-16 + walkCycle * 0.4, -15, 13, 3);
      ctx.fillRect(3 - walkCycle * 0.4, -15, 13, 3);

      // Trunks / Shorts / Waistband
      ctx.fillStyle = gear === 'jorts' ? '#3b5998' : gear === 'mma_shorts' ? '#16181f' : pri;
      ctx.fillRect(-16, -45 + idleBob, 32, 14);
      ctx.fillStyle = trim;
      ctx.fillRect(-16, -45 + idleBob, 32, 3.5);

      // Muscular Torso
      const torsoColor = (gear === 'tactical_vest' || gear === 'tank_pants' || gear === 'singlet_long' || gear === 'kane_singlet')
        ? sec
        : f.mask && profile.maskType === 'lucha'
          ? skin
          : skin;
      ctx.fillStyle = torsoColor;
      ctx.beginPath();
      ctx.moveTo(-20, -74 + idleBob);
      ctx.lineTo(20, -74 + idleBob);
      ctx.lineTo(14, -43 + idleBob);
      ctx.lineTo(-14, -43 + idleBob);
      ctx.closePath();
      ctx.fill();

      // Torso Gear Details
      if (gear === 'tactical_vest') {
        ctx.fillStyle = '#252c3d';
        ctx.fillRect(-17, -73 + idleBob, 34, 28);
        ctx.fillStyle = pri;
        ctx.fillRect(-17, -60 + idleBob, 34, 4);
      } else if (gear === 'kane_singlet') {
        ctx.fillStyle = pri;
        ctx.fillRect(-18, -73 + idleBob, 18, 30);
        ctx.fillRect(-18, -55 + idleBob, 36, 7);
      } else if (gear === 'singlet_long') {
        ctx.fillStyle = pri;
        ctx.fillRect(-15, -73 + idleBob, 6, 30);
        ctx.fillRect(9, -73 + idleBob, 6, 30);
      } else if (gear === 'tank_pants') {
        ctx.fillStyle = '#1f2937';
        ctx.fillRect(-16, -73 + idleBob, 32, 29);
        ctx.fillStyle = pri;
        ctx.fillRect(-12, -62 + idleBob, 24, 5);
      } else {
        // Muscle pectoral & ab shading
        ctx.fillStyle = 'rgba(0,0,0,0.14)';
        ctx.fillRect(-13, -64 + idleBob, 11, 2);
        ctx.fillRect(2, -64 + idleBob, 11, 2);
        ctx.fillRect(-6, -54 + idleBob, 12, 2);
      }

      // Arms
      const gloveColor = profile.gloves || '#18181b';
      const drawArm = (x1, y1, x2, y2, isLead) => {
        ctx.strokeStyle = gear === 'kane_singlet' && !isLead ? pri : skin;
        ctx.lineWidth = 8.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        ctx.fillStyle = gloveColor;
        ctx.beginPath();
        ctx.arc(x2, y2, 5.2, 0, Math.PI * 2);
        ctx.fill();
      };

      if (f.state === 'STRIKE') {
        drawArm(-12, -67, -6, -52, false);
        drawArm(12, -67, 38, -65 + (f.comboStep === 2 ? -8 : 0), true);
      } else if (f.state === 'HEAVY' || f.state === 'RUNNING_STRIKE') {
        drawArm(-12, -67, -14, -52, false);
        drawArm(10, -67, 42, -70, true);
      } else if (f.state === 'BLOCK') {
        drawArm(12, -66, 19, -82, true);
        ctx.strokeStyle = f.parryTimer > 0 ? '#00e5ff' : 'rgba(255,255,255,0.48)';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(17, -66, 23, -1.1, 1.1);
        ctx.stroke();
      } else if (f.state === 'SLAM_EXEC' || f.state === 'SIGNATURE_EXEC' || f.state === 'FINISHER_EXEC') {
        drawArm(-10, -68, 12, -96, false);
        drawArm(12, -68, 28, -96, true);
      } else if (f.state === 'GRAPPLE_INIT' || f.state === 'GRAPPLE_HOLD' || f.state === 'GRAPPLED') {
        drawArm(12, -66, 30, -70, true);
      } else if (f.state === 'VICTORY' || f.state === 'TURNBUCKLE' || f.state === 'TAUNT') {
        drawArm(-14, -68, -24, -98, false);
        drawArm(14, -68, 24, -98, true);
      } else {
        drawArm(-14, -67 + idleBob, -8, -51 + idleBob, false);
        drawArm(14, -67 + idleBob, 22, -57 + idleBob, true);
      }

      // Head
      ctx.fillStyle = f.mask ? pri : skin;
      ctx.beginPath();
      ctx.arc(0, -86 + idleBob, 12, 0, Math.PI * 2);
      ctx.fill();

      // Hair / Mask / Beard details
      if (f.mask) {
        ctx.fillStyle = sec;
        if (profile.maskType === 'kane') {
          ctx.fillRect(-12, -84 + idleBob, 24, 9);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(3, -89 + idleBob, 5, 3);
        } else {
          ctx.fillRect(-10, -93 + idleBob, 20, 6);
          ctx.fillStyle = trim;
          ctx.fillRect(-3, -97 + idleBob, 6, 12);
        }
      } else if (profile.hair === 'long_dark' || profile.hair === 'long_wet') {
        ctx.fillStyle = '#14151c';
        ctx.fillRect(-13, -94 + idleBob, 16, 24);
        ctx.beginPath();
        ctx.arc(-1, -90 + idleBob, 11.5, Math.PI * 0.9, Math.PI * 2.05);
        ctx.fill();
      } else if (profile.hair === 'buzz_blonde') {
        ctx.fillStyle = '#e5c158';
        ctx.fillRect(-9, -98 + idleBob, 18, 6);
      } else if (profile.hair === 'short_brown' || profile.hair === 'short_dark' || profile.hair === 'buzz_dark') {
        ctx.fillStyle = profile.hair === 'short_brown' ? '#4a3222' : '#181a22';
        ctx.beginPath();
        ctx.arc(-1, -90 + idleBob, 11, Math.PI, Math.PI * 2);
        ctx.fill();
      }

      if (profile.beard === 'giant' || profile.beard === 'full' || profile.beard === 'goatee') {
        ctx.fillStyle = '#181920';
        const bh = profile.beard === 'giant' ? 12 : 7;
        ctx.fillRect(-6, -80 + idleBob, 15, bh);
      }

      // Sweat droplets when exhausted
      if (f.exhausted && Math.floor(this.time * 6) % 2 === 0) {
        ctx.fillStyle = '#7dd3fc';
        ctx.beginPath();
        ctx.arc(10, -96 + idleBob, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();

      // Overhead Name Tag & Prompts
      ctx.save();
      ctx.textAlign = 'center';
      ctx.font = 'bold 12px "Chakra Petch", sans-serif';
      const tagY = bodyPos.y - (isDown ? 42 : 122 * s * hScale);
      ctx.fillStyle = f.slot === 0 ? '#00e5ff' : '#ff2a85';
      ctx.fillText(f.slot === 0 ? `P1 • ${f.name}` : `P2 • ${f.name}`, bodyPos.x, tagY);

      if (f.state === 'KNOCKDOWN' && opp && (opp.state === 'IDLE' || opp.state === 'MOVE')) {
        const d = Math.hypot(f.x - opp.x, (f.y - opp.y) * 1.35);
        if (d <= 88) {
          ctx.fillStyle = 'rgba(10, 14, 26, 0.9)';
          ctx.fillRect(bodyPos.x - 74, tagY - 29, 148, 22);
          ctx.strokeStyle = '#ffe600';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(bodyPos.x - 74, tagY - 29, 148, 22);
          ctx.fillStyle = '#ffe600';
          ctx.font = 'bold 12px "Chakra Petch", sans-serif';
          ctx.fillText('PRESS G / K TO PIN!', bodyPos.x, tagY - 14);
        }
      }

      if (f.state === 'PINNED') {
        const bw = 136;
        const bh = 14;
        const bx = bodyPos.x - bw / 2;
        const by = bodyPos.y - 68;
        ctx.fillStyle = 'rgba(0,0,0,0.85)';
        ctx.fillRect(bx - 2, by - 2, bw + 4, bh + 4);
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(bx, by, bw, bh);
        ctx.fillStyle = '#00e5ff';
        ctx.fillRect(bx, by, (bw * f.kickOutProgress) / 100, bh);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 12px "Chakra Petch", sans-serif';
        ctx.fillText('MASH BUTTONS TO KICK OUT!', bodyPos.x, by - 7);
      }
      ctx.restore();
    }

    render(state) {
      const ctx = this.ctx;
      ctx.save();

      const shakeX = (Math.random() - 0.5) * state.cameraShake * 2.2;
      const shakeY = (Math.random() - 0.5) * state.cameraShake * 2.2;
      const zoom = state.cameraZoom || 1;
      ctx.translate(LOGICAL_W / 2 + shakeX, LOGICAL_H / 2 + shakeY);
      ctx.scale(zoom, zoom);
      ctx.translate(-LOGICAL_W / 2, -LOGICAL_H / 2);

      this.drawBackdrop(ctx, state);
      this.drawRingBase(ctx);
      this.drawRingPostsAndRopes(ctx, state, 'back');

      const drawables = [
        { y: state.referee.y, draw: () => this.drawReferee(ctx, state.referee) },
        { y: state.fighters[0].y, draw: () => this.drawFighter(ctx, state.fighters[0], state.fighters[1]) },
        { y: state.fighters[1].y, draw: () => this.drawFighter(ctx, state.fighters[1], state.fighters[0]) }
      ];
      drawables.sort((a, b) => a.y - b.y);
      for (const item of drawables) {
        item.draw();
      }

      this.drawRingPostsAndRopes(ctx, state, 'front');

      for (const p of this.particles) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      for (const ft of this.floatingTexts) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
        ctx.font = `900 ${Math.round(18 * ft.scale)}px "Chakra Petch", Impact, sans-serif`;
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#06080f';
        ctx.lineWidth = 4.5;
        ctx.strokeText(ft.text, ft.x, ft.y);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      }

      if (state.callout && state.callout.timer > 0 && state.callout.text) {
        ctx.save();
        const alpha = Math.min(1, state.callout.timer * 2.5);
        ctx.globalAlpha = alpha;
        ctx.textAlign = 'center';
        ctx.font = '900 44px "Chakra Petch", Impact, sans-serif';
        ctx.strokeStyle = 'rgba(0,0,0,0.88)';
        ctx.lineWidth = 8;
        ctx.strokeText(state.callout.text, LOGICAL_W / 2, 162);
        ctx.fillStyle = state.callout.color || '#ffe600';
        ctx.fillText(state.callout.text, LOGICAL_W / 2, 162);
        if (state.callout.subtext) {
          ctx.font = '700 18px "Chakra Petch", sans-serif';
          ctx.lineWidth = 4;
          ctx.strokeText(state.callout.subtext, LOGICAL_W / 2, 190);
          ctx.fillStyle = '#ffffff';
          ctx.fillText(state.callout.subtext, LOGICAL_W / 2, 190);
        }
        ctx.restore();
      }

      if (state.flashAlpha > 0) {
        ctx.fillStyle = `rgba(255, 255, 255, ${state.flashAlpha})`;
        ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
      }

      // Broadcast arena vignette
      const vig = ctx.createRadialGradient(LOGICAL_W / 2, LOGICAL_H / 2, 360, LOGICAL_W / 2, LOGICAL_H / 2, 760);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(0,0,0,0.38)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

      ctx.restore();
    }
  }

  root.WrestlingRenderer = ArenaRenderer;
}(typeof window !== 'undefined' ? window : this));
