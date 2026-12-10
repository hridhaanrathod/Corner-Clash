import * as THREE from './vendor/three/three.module.js';
import { buildCutoutCanvas, makePhotoPartTexture, buildWrestlerRig } from './renderer3d.js';

class SuperstarShowcase {
  constructor(canvas3d, canvasFx) {
    this.canvas3d = canvas3d;
    this.canvasFx = canvasFx;
    this.ctxFx = canvasFx.getContext('2d');
    this.active = false;
    this.paused = false;
    this.time = 0;
    this.currentId = 'undertaker';
    this.rig = null;
    this.portraitCache = {};
    this.cutoutCache = {};
    this.photoTexCache = {};
    this.fxParticles = [];
    this.lightningTimer = 0;
    this.lightningBolts = [];
    this.rafId = null;
    this.lastNow = performance.now();

    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas3d, antialias: true, alpha: false, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#050711');
    this.scene.fog = new THREE.FogExp2('#050711', 0.045);

    this.camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 80);
    this.camera.position.set(0.35, 2.35, 6.2);
    this.camera.lookAt(0.25, 1.5, 0);

    this.buildStage();
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    const w = window.innerWidth || 1280;
    const h = window.innerHeight || 720;
    this.renderer.setSize(w, h, false);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();

    this.canvasFx.width = w;
    this.canvasFx.height = h;
  }

  buildStage() {
    const hemi = new THREE.HemisphereLight('#c7dbff', '#0b0e1a', 0.85);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight('#ffffff', 1.8);
    key.position.set(3, 8, 6);
    key.castShadow = true;
    this.scene.add(key);

    this.themeSpotLeft = new THREE.SpotLight('#8b5cf6', 45, 28, Math.PI / 4.5, 0.5, 1.2);
    this.themeSpotLeft.position.set(-4.5, 6.5, 2.5);
    this.themeSpotLeft.target.position.set(0, 1.2, 0);
    this.scene.add(this.themeSpotLeft, this.themeSpotLeft.target);

    this.themeSpotRight = new THREE.SpotLight('#8b5cf6', 45, 28, Math.PI / 4.5, 0.5, 1.2);
    this.themeSpotRight.position.set(4.5, 6.5, 2.5);
    this.themeSpotRight.target.position.set(0, 1.2, 0);
    this.scene.add(this.themeSpotRight, this.themeSpotRight.target);

    const coneGeo = new THREE.ConeGeometry(2.6, 9, 20, 1, true);
    this.coneMat = new THREE.MeshBasicMaterial({
      color: '#8b5cf6',
      transparent: true,
      opacity: 0.08,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    this.cone1 = new THREE.Mesh(coneGeo, this.coneMat);
    this.cone1.position.set(-2.2, 3.8, -0.5);
    this.cone1.rotation.z = -0.35;
    this.cone2 = new THREE.Mesh(coneGeo, this.coneMat);
    this.cone2.position.set(2.2, 3.8, -0.5);
    this.cone2.rotation.z = 0.35;
    this.scene.add(this.cone1, this.cone2);

    // Dark Arena Floor
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(40, 40),
      new THREE.MeshStandardMaterial({ color: '#070914', roughness: 0.75, metalness: 0.25 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Entrance Pedestal
    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(2.3, 2.6, 0.24, 36),
      new THREE.MeshStandardMaterial({ color: '#11182c', metalness: 0.6, roughness: 0.3 })
    );
    ped.position.y = 0.12;
    ped.receiveShadow = true;
    this.scene.add(ped);

    this.pedRingMat = new THREE.MeshBasicMaterial({ color: '#8b5cf6' });
    const pedRing = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.055, 10, 48), this.pedRingMat);
    pedRing.rotation.x = Math.PI / 2;
    pedRing.position.y = 0.24;
    this.scene.add(pedRing);

    // Background LED Titantron Screen
    this.tronCanvas = document.createElement('canvas');
    this.tronCanvas.width = 1024;
    this.tronCanvas.height = 512;
    this.tronCtx = this.tronCanvas.getContext('2d');
    this.tronTex = new THREE.CanvasTexture(this.tronCanvas);
    this.tronTex.colorSpace = THREE.SRGBColorSpace;

    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(15, 7.5),
      new THREE.MeshBasicMaterial({ map: this.tronTex })
    );
    screen.position.set(0, 3.6, -5.8);
    this.scene.add(screen);
  }

  getCutout(profileId) {
    if (!window.WrestlingRoster) return null;
    if (this.cutoutCache[profileId]) return this.cutoutCache[profileId];

    let img = this.portraitCache[profileId];
    if (!img) {
      const w = window.WrestlingRoster.getWrestler(profileId);
      if (!w || !w.image) return null;
      img = new Image();
      img.src = w.image;
      this.portraitCache[profileId] = img;
    }
    if (!img.complete || img.naturalWidth === 0) return null;
    const cutout = buildCutoutCanvas(img);
    this.cutoutCache[profileId] = cutout;
    return cutout;
  }

  getPhotoTextures(profileId) {
    if (this.photoTexCache[profileId]) return this.photoTexCache[profileId];
    const cutout = this.getCutout(profileId);
    if (!cutout) return null;
    const w = window.WrestlingRoster.getWrestler(profileId);

    const faceCrop = w.id === 'undertaker'
      ? { x: 0.28, y: 0.12, w: 0.44, h: 0.32 }
      : w.id === 'kane'
        ? { x: 0.30, y: 0.04, w: 0.40, h: 0.34 }
        : w.id === 'mysterio'
          ? { x: 0.28, y: 0.03, w: 0.44, h: 0.36 }
          : { x: 0.28, y: 0.04, w: 0.44, h: 0.34 };

    const torsoCrop = w.id === 'undertaker'
      ? { x: 0.20, y: 0.42, w: 0.60, h: 0.48 }
      : { x: 0.20, y: 0.38, w: 0.60, h: 0.50 };

    const torsoBg = (w.gear === 'tactical_vest' || w.gear === 'tank_pants' || w.gear === 'singlet_long' || w.gear === 'kane_singlet' || w.gear === 'tights')
      ? w.secondaryColor
      : w.skinColor;

    const pack = {
      faceTex: makePhotoPartTexture(cutout, faceCrop, w.mask ? w.primaryColor : w.skinColor),
      torsoTex: makePhotoPartTexture(cutout, torsoCrop, torsoBg)
    };
    this.photoTexCache[profileId] = pack;
    return pack;
  }

  setWrestler(id) {
    if (this.currentId === id && this.rig) return;
    this.currentId = id;
    this.fxParticles = [];
    this.lightningBolts = [];

    if (this.rig) {
      this.scene.remove(this.rig.root);
      this.rig = null;
    }

    const profile = window.WrestlingRoster.getWrestler(id);
    this.rig = buildWrestlerRig(profile);
    this.rig.root.position.set(-0.2, 0.24, 0);
    // Rotate toward camera (+Z) with slight heroic 3/4 turn!
    this.rig.root.rotation.y = -Math.PI * 0.42;
    this.scene.add(this.rig.root);

    const col = profile.pyroColor || profile.primaryColor || '#00e5ff';
    this.themeSpotLeft.color.set(col);
    this.themeSpotRight.color.set(profile.primaryColor || col);
    this.coneMat.color.set(col);
    this.pedRingMat.color.set(col);

    // Burst pyro on superstar change!
    for (let i = 0; i < 42; i += 1) {
      this.spawnFxParticle(profile);
    }
  }

  spawnFxParticle(profile) {
    const w = this.canvasFx.width;
    const h = this.canvasFx.height;
    const isFire = profile.id === 'kane' || profile.id === 'rollins';
    this.fxParticles.push({
      x: w * (0.15 + Math.random() * 0.7),
      y: isFire ? h * (0.75 + Math.random() * 0.25) : h * (0.35 + Math.random() * 0.65),
      vx: (Math.random() - 0.5) * 75,
      vy: isFire ? -(90 + Math.random() * 190) : -(45 + Math.random() * 110),
      size: 2 + Math.random() * 4.5,
      life: 0.7 + Math.random() * 1.1,
      maxLife: 1.8,
      color: Math.random() < 0.25 ? '#ffffff' : (profile.pyroColor || profile.primaryColor)
    });
  }

  spawnLightning(color) {
    const w = this.canvasFx.width;
    const h = this.canvasFx.height;
    const startX = w * (0.2 + Math.random() * 0.6);
    const pts = [{ x: startX, y: 0 }];
    let cx = startX;
    let cy = 0;
    while (cy < h * 0.78) {
      cx += (Math.random() - 0.5) * 90;
      cy += 35 + Math.random() * 55;
      pts.push({ x: cx, y: cy });
    }
    this.lightningBolts.push({ pts, life: 0.24, color });
  }

  updateTitantron(profile) {
    const ctx = this.tronCtx;
    const col = profile.pyroColor || profile.primaryColor;
    const grad = ctx.createLinearGradient(0, 0, 1024, 512);
    grad.addColorStop(0, '#050712');
    grad.addColorStop(0.5, '#131932');
    grad.addColorStop(1, '#050712');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 512);

    // Animated stage equalizer bars
    ctx.save();
    ctx.globalAlpha = 0.28;
    for (let i = 0; i < 36; i += 1) {
      const bh = 40 + Math.abs(Math.sin(this.time * 3.8 + i * 0.45)) * 280;
      ctx.fillStyle = col;
      ctx.fillRect(20 + i * 28, 490 - bh, 18, bh);
    }
    ctx.restore();

    // Giant watermark portrait on Titantron
    const cut = this.getCutout(profile.id);
    if (cut) {
      ctx.save();
      ctx.globalAlpha = 0.36 + 0.08 * Math.sin(this.time * 2.5);
      ctx.drawImage(cut, 290, 20, 444, 444);
      ctx.restore();
    }

    ctx.textAlign = 'center';
    ctx.font = '900 84px "Chakra Petch", Impact, sans-serif';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.fillText(profile.name, 512, 235);

    ctx.font = 'bold 28px "Chakra Petch", sans-serif';
    ctx.fillStyle = col;
    ctx.fillText(profile.tauntLine.toUpperCase(), 512, 315);

    this.tronTex.needsUpdate = true;
  }

  animateRig(profile) {
    if (!this.rig) return;
    if (!this.rig.photoApplied) {
      const pack = this.getPhotoTextures(profile.id);
      if (pack) {
        this.rig.facePhotoMat.map = pack.faceTex;
        this.rig.facePhotoMat.needsUpdate = true;
        this.rig.torsoPhotoMat.map = pack.torsoTex;
        this.rig.torsoPhotoMat.needsUpdate = true;
        this.rig.photoApplied = true;
      }
    }

    const r = this.rig;
    const t = this.time;
    r.hips.position.y = 1.15 + Math.sin(t * 3.2) * 0.03;
    r.torsoPivot.rotation.set(0, 0, 0);
    r.leftArm.shoulder.rotation.set(0, 0, 0);
    r.leftArm.elbow.rotation.set(0, 0, 0);
    r.rightArm.shoulder.rotation.set(0, 0, 0);
    r.rightArm.elbow.rotation.set(0, 0, 0);
    r.leftLeg.hip.rotation.set(0, 0, 0);
    r.rightLeg.hip.rotation.set(0, 0, 0);
    r.auraRing.visible = true;
    const auraScale = 1.15 + Math.sin(t * 4) * 0.1;
    r.auraRing.scale.set(auraScale, 1, auraScale);

    // Subtle slow turntable sway facing camera
    r.root.rotation.y = -Math.PI * 0.44 + Math.sin(t * 0.85) * 0.22;

    // Superstar-unique signature entrance animations!
    switch (profile.id) {
      case 'undertaker': {
        // Slow Deadman arms rise -> Rest In Peace throat-slash / kneeling aura
        const cycle = (Math.sin(t * 1.4) + 1) * 0.5;
        r.leftArm.shoulder.rotation.z = 0.6 + cycle * 2.1;
        r.rightArm.shoulder.rotation.z = 0.6 + cycle * 2.1;
        r.torsoPivot.rotation.z = -0.08 + cycle * 0.15;
        break;
      }
      case 'kane': {
        // Arms raised to summon hellfire then brought down!
        const armLift = 0.35 + Math.max(0, Math.sin(t * 2.4)) * 2.45;
        r.leftArm.shoulder.rotation.z = armLift;
        r.rightArm.shoulder.rotation.z = armLift;
        break;
      }
      case 'roman': {
        // Tribal Chief fist cock & "Acknowledge Me" skyward index raise!
        r.rightArm.shoulder.rotation.z = 2.75 + Math.sin(t * 3) * 0.12;
        r.leftArm.shoulder.rotation.z = 0.45;
        r.leftArm.elbow.rotation.z = 0.9;
        break;
      }
      case 'brock': {
        // Beast Incarnate bounce & shoulder flex!
        const bounce = Math.abs(Math.sin(t * 5.2));
        r.hips.position.y = 1.12 + bounce * 0.1;
        r.leftArm.shoulder.rotation.z = 0.8 + bounce * 0.35;
        r.rightArm.shoulder.rotation.z = 0.8 + bounce * 0.35;
        r.leftArm.elbow.rotation.z = 1.1;
        r.rightArm.elbow.rotation.z = 1.1;
        break;
      }
      case 'strowman': {
        // Monster Among Men roar with arms wide!
        r.leftArm.shoulder.rotation.z = 1.85 + Math.sin(t * 2.8) * 0.25;
        r.rightArm.shoulder.rotation.z = 1.85 + Math.sin(t * 2.8) * 0.25;
        r.torsoPivot.rotation.z = 0.15;
        break;
      }
      case 'orton': {
        // Apex Predator Viper Pose!
        r.leftArm.shoulder.rotation.z = 1.65;
        r.rightArm.shoulder.rotation.z = 1.65;
        r.torsoPivot.rotation.z = 0.18;
        break;
      }
      case 'cena': {
        // "You Can't See Me" wave!
        r.rightArm.shoulder.rotation.z = 1.85;
        r.rightArm.elbow.rotation.z = 1.1 + Math.sin(t * 9) * 0.45;
        r.leftArm.shoulder.rotation.z = 0.6;
        break;
      }
      case 'rollins': {
        // Burn It Down Messiah wide arms!
        r.leftArm.shoulder.rotation.z = 2.35 + Math.sin(t * 2.5) * 0.15;
        r.rightArm.shoulder.rotation.z = 2.35 + Math.sin(t * 2.5) * 0.15;
        break;
      }
      case 'mysterio': {
        // Agile lucha bounce!
        const hop = Math.abs(Math.sin(t * 6));
        r.hips.position.y = 1.12 + hop * 0.14;
        r.leftArm.shoulder.rotation.z = 1.3 + hop * 0.4;
        r.rightArm.shoulder.rotation.z = 1.3 + hop * 0.4;
        break;
      }
      default: {
        // The Rock raised fist!
        r.rightArm.shoulder.rotation.z = 2.6 + Math.sin(t * 2.5) * 0.15;
        r.leftArm.shoulder.rotation.z = 0.6;
        break;
      }
    }
  }

  drawFx2D(profile, dt) {
    const ctx = this.ctxFx;
    const w = this.canvasFx.width;
    const h = this.canvasFx.height;
    ctx.clearRect(0, 0, w, h);

    // Spawn ambient superstar particles
    if (this.fxParticles.length < 48 && Math.random() < 0.65) {
      this.spawnFxParticle(profile);
    }

    for (let i = this.fxParticles.length - 1; i >= 0; i -= 1) {
      const p = this.fxParticles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) {
        this.fxParticles.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.globalAlpha = Math.max(0, (p.life / p.maxLife) * 0.85);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Undertaker / Roman / Braun lightning flashes!
    if (profile.id === 'undertaker' || profile.id === 'roman' || profile.id === 'strowman') {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningTimer = profile.id === 'undertaker' ? (0.55 + Math.random() * 0.9) : (1.1 + Math.random() * 1.4);
        this.spawnLightning(profile.pyroColor || profile.primaryColor);
      }
    }

    for (let i = this.lightningBolts.length - 1; i >= 0; i -= 1) {
      const b = this.lightningBolts[i];
      b.life -= dt;
      if (b.life <= 0) {
        this.lightningBolts.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.globalAlpha = Math.min(1, b.life * 4.5);
      ctx.strokeStyle = '#ffffff';
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 18;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(b.pts[0].x, b.pts[0].y);
      for (let k = 1; k < b.pts.length; k += 1) {
        ctx.lineTo(b.pts[k].x, b.pts[k].y);
      }
      ctx.stroke();
      ctx.restore();
    }
  }

  start() {
    this.paused = false;
    this.lastNow = performance.now();
    if (!this.rig) this.setWrestler(this.currentId);
    if (!this.rafId) {
      const loop = (now) => {
        if (this.paused) {
          this.rafId = null;
          return;
        }
        const dt = Math.min(0.05, (now - this.lastNow) / 1000);
        this.lastNow = now;
        this.time += dt;

        const profile = window.WrestlingRoster.getWrestler(this.currentId);
        this.animateRig(profile);
        this.updateTitantron(profile);

        // Gentle camera sway
        this.camera.position.x = 0.25 + Math.sin(this.time * 0.6) * 0.35;
        this.camera.position.y = 2.2 + Math.sin(this.time * 0.45) * 0.1;
        this.camera.lookAt(-0.15, 1.55, 0);

        this.renderer.render(this.scene, this.camera);
        this.drawFx2D(profile, dt);

        this.rafId = requestAnimationFrame(loop);
      };
      this.rafId = requestAnimationFrame(loop);
    }
  }

  pause() {
    this.paused = true;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }
}

window.WrestlingShowcase = SuperstarShowcase;
