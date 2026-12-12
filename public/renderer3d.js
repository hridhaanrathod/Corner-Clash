import * as THREE from './vendor/three/three.module.js';

const LOGICAL_W = 1280;
const LOGICAL_H = 720;

const RING_HALF_W = 10.2;
const RING_HALF_D = 6.6;
const WORLD_X_DIV = 350 / RING_HALF_W;
const WORLD_Y_DIV = 142 / RING_HALF_D;
const WORLD_Z_DIV = 34;

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function to3D(wx, wy, wz = 0) {
  return new THREE.Vector3(wx / WORLD_X_DIV, wz / WORLD_Z_DIV, wy / WORLD_Y_DIV);
}

/**
 * Removes solid studio backdrop from border inward via flood-fill so
 * dark coats/hair/singlets inside the silhouette stay 100% intact.
 */
function buildCutoutCanvas(img) {
  const w = 320;
  const h = 320;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  // Fit aspect cleanly centered
  const scale = Math.min(w / img.naturalWidth, h / img.naturalHeight);
  const dw = img.naturalWidth * scale;
  const dh = img.naturalHeight * scale;
  const dx = (w - dw) / 2;
  const dy = (h - dh) / 2;
  ctx.drawImage(img, dx, dy, dw, dh);

  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;

  // Check if image already has transparent border
  const cornerAlpha = data[3];
  if (cornerAlpha > 220) {
    const bgR = data[0];
    const bgG = data[1];
    const bgB = data[2];
    const visited = new Uint8Array(w * h);
    const queue = new Int32Array(w * h);
    let qHead = 0;
    let qTail = 0;

    const pushIfBg = (x, y) => {
      if (x < 0 || x >= w || y < 0 || y >= h) return;
      const idx = y * w + x;
      if (visited[idx]) return;
      const p = idx * 4;
      const dr = data[p] - bgR;
      const dg = data[p + 1] - bgG;
      const db = data[p + 2] - bgB;
      const dist = Math.sqrt(dr * dr + dg * dg + db * db);
      if (dist < 42) {
        visited[idx] = 1;
        queue[qTail++] = idx;
      }
    };

    for (let x = 0; x < w; x += 1) {
      pushIfBg(x, 0);
      pushIfBg(x, h - 1);
    }
    for (let y = 0; y < h; y += 1) {
      pushIfBg(0, y);
      pushIfBg(w - 1, y);
    }

    while (qHead < qTail) {
      const idx = queue[qHead++];
      data[idx * 4 + 3] = 0;
      const x = idx % w;
      const y = (idx - x) / w;
      pushIfBg(x + 1, y);
      pushIfBg(x - 1, y);
      pushIfBg(x, y + 1);
      pushIfBg(x, y - 1);
    }
    ctx.putImageData(imgData, 0, 0);
  }

  return c;
}

function makePhotoPartTexture(cutoutCanvas, crop, bgColor) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bgColor || '#d9a484';
  ctx.fillRect(0, 0, 256, 256);

  const sx = cutoutCanvas.width * crop.x;
  const sy = cutoutCanvas.height * crop.y;
  const sw = cutoutCanvas.width * crop.w;
  const sh = cutoutCanvas.height * crop.h;
  ctx.drawImage(cutoutCanvas, sx, sy, sw, sh, 0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createMatTexture() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 768;
  const ctx = c.getContext('2d');

  const grad = ctx.createRadialGradient(512, 384, 40, 512, 384, 540);
  grad.addColorStop(0, '#eef3fc');
  grad.addColorStop(0.65, '#d4ddf0');
  grad.addColorStop(1, '#aebdd9');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 768);

  ctx.strokeStyle = 'rgba(42, 60, 100, 0.14)';
  ctx.lineWidth = 3;
  for (let x = 128; x < 1024; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 768);
    ctx.stroke();
  }
  ctx.strokeRect(18, 18, 988, 732);

  ctx.save();
  ctx.translate(512, 384);
  ctx.beginPath();
  ctx.arc(0, 0, 130, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255, 42, 133, 0.36)';
  ctx.lineWidth = 14;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, 92, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(0, 145, 235, 0.34)';
  ctx.lineWidth = 9;
  ctx.stroke();

  ctx.font = '900 44px "Chakra Petch", Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(22, 32, 62, 0.42)';
  ctx.fillText('CORNER CLASH', 0, -8);
  ctx.font = 'bold 16px "Chakra Petch", sans-serif';
  ctx.fillText('CHAMPIONSHIP', 0, 26);
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createApronTexture() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 160;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0e1629';
  ctx.fillRect(0, 0, 1024, 160);
  ctx.fillStyle = '#ff2a85';
  ctx.fillRect(0, 0, 1024, 14);
  ctx.fillStyle = '#00e5ff';
  ctx.fillRect(0, 146, 1024, 14);
  ctx.font = '900 54px "Chakra Petch", Impact, sans-serif';
  ctx.fillStyle = '#f3f6ff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('CORNER CLASH • 3D WRESTLING • LIVE PPV', 512, 82);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function buildSegmentedRope(color, length, radius = 0.068) {
  const segments = 16;
  const geo = new THREE.CylinderGeometry(radius, radius, length, 8, segments, false);
  geo.rotateZ(Math.PI / 2);
  const posAttr = geo.attributes.position;
  const basePositions = new Float32Array(posAttr.array.length);
  basePositions.set(posAttr.array);
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.35,
    metalness: 0.15,
    emissive: color,
    emissiveIntensity: 0.12
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  return { mesh, geo, basePositions, halfLen: length / 2 };
}

function flexRope(ropeObj, flexAmt, sign) {
  const pos = ropeObj.geo.attributes.position;
  const base = ropeObj.basePositions;
  for (let i = 0; i < pos.count; i += 1) {
    const bx = base[i * 3];
    const by = base[i * 3 + 1];
    const bz = base[i * 3 + 2];
    const t = 1 - Math.min(1, Math.abs(bx) / ropeObj.halfLen);
    const bend = Math.sin(t * Math.PI * 0.5) * flexAmt * sign;
    pos.setXYZ(i, bx, by, bz + bend);
  }
  pos.needsUpdate = true;
}

function buildWrestlerRig(profile) {
  const root = new THREE.Group();
  const hScale = profile.heightScale || 1;
  const bScale = profile.bulkScale || 1;
  const gear = profile.gear || 'trunks';

  const skinMat = new THREE.MeshStandardMaterial({ color: profile.skinColor || '#d9a484', roughness: 0.5 });
  const priMat = new THREE.MeshStandardMaterial({ color: profile.primaryColor || '#00e5ff', roughness: 0.42, metalness: 0.1 });
  const secMat = new THREE.MeshStandardMaterial({ color: profile.secondaryColor || '#151926', roughness: 0.55 });
  const trimMat = new THREE.MeshStandardMaterial({ color: profile.trimColor || '#ffe600', roughness: 0.3, metalness: 0.3 });
  const gloveMat = new THREE.MeshStandardMaterial({ color: profile.gloves || '#18181b', roughness: 0.45 });
  const bootMat = new THREE.MeshStandardMaterial({ color: '#0f131d', roughness: 0.5 });

  // Materials that receive the wrestler's real photo textures once loaded
  const facePhotoMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.45,
    side: THREE.DoubleSide
  });
  const torsoPhotoMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.48,
    side: THREE.DoubleSide
  });

  const bodyRoot = new THREE.Group();
  bodyRoot.scale.set(bScale, hScale, bScale);
  root.add(bodyRoot);

  // Hips / Waist
  const hips = new THREE.Group();
  hips.position.y = 1.15;
  bodyRoot.add(hips);

  const trunksMat = gear === 'jorts'
    ? new THREE.MeshStandardMaterial({ color: '#3b5998', roughness: 0.7 })
    : gear === 'mma_shorts'
      ? new THREE.MeshStandardMaterial({ color: '#181b24', roughness: 0.6 })
      : priMat;

  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.4, 0.48), trunksMat);
  pelvis.castShadow = true;
  hips.add(pelvis);

  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.1, 0.51), trimMat);
  belt.position.y = 0.17;
  hips.add(belt);

  // Torso
  const torsoPivot = new THREE.Group();
  torsoPivot.position.y = 0.2;
  hips.add(torsoPivot);

  const torsoBaseMat = (gear === 'tactical_vest' || gear === 'tank_pants' || gear === 'singlet_long' || gear === 'kane_singlet' || gear === 'tights')
    ? secMat
    : skinMat;

  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.49, 0.38, 0.98, 16), torsoBaseMat);
  chest.position.y = 0.49;
  chest.scale.set(0.72, 1, 1.14);
  chest.castShadow = true;
  torsoPivot.add(chest);

  // Photo-mapped chest & outfit wrap (curved across front & side chest facing +X!)
  const chestWrap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.51, 0.40, 0.96, 20, 1, true, Math.PI * 0.04, Math.PI * 0.92),
    torsoPhotoMat
  );
  chestWrap.position.y = 0.49;
  chestWrap.scale.set(0.77, 1, 1.16);
  torsoPivot.add(chestWrap);

  // Undertaker coat tails or Kane/Roman signature 3D props
  if (profile.id === 'undertaker') {
    const coat = new THREE.Mesh(
      new THREE.CylinderGeometry(0.53, 0.62, 0.85, 14, 1, true, Math.PI * 0.85, Math.PI * 1.3),
      new THREE.MeshStandardMaterial({ color: '#121318', roughness: 0.35, side: THREE.DoubleSide })
    );
    coat.position.y = 0.05;
    torsoPivot.add(coat);
  } else if (profile.id === 'roman') {
    const lei = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.055, 8, 18), new THREE.MeshStandardMaterial({ color: '#d90429', roughness: 0.4 }));
    lei.rotation.x = Math.PI / 2.2;
    lei.position.y = 0.92;
    torsoPivot.add(lei);
  }

  // Head + Photo-Mapped Curved Face Plate + 3D Hair / Hat / Mask
  const headGroup = new THREE.Group();
  headGroup.position.y = 1.16;
  torsoPivot.add(headGroup);

  const headMat = profile.mask ? priMat : skinMat;
  const headSphere = new THREE.Mesh(new THREE.SphereGeometry(0.31, 18, 16), headMat);
  headSphere.scale.set(0.96, 1.12, 0.96);
  headSphere.castShadow = true;
  headGroup.add(headSphere);

  // Photo-mapped curved front face plate facing +X
  const facePlate = new THREE.Mesh(
    new THREE.CylinderGeometry(0.335, 0.325, 0.66, 20, 1, true, Math.PI * 0.06, Math.PI * 0.88),
    facePhotoMat
  );
  facePlate.rotation.y = 0;
  headGroup.add(facePlate);

  // 3D Headgear / Hair framing the real face
  if (profile.id === 'undertaker') {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.04, 20), new THREE.MeshStandardMaterial({ color: '#111217', roughness: 0.5 }));
    brim.position.y = 0.25;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.31, 0.28, 16), new THREE.MeshStandardMaterial({ color: '#111217', roughness: 0.5 }));
    crown.position.y = 0.4;
    headGroup.add(brim, crown);
  } else if (profile.id === 'cena') {
    const capDome = new THREE.Mesh(new THREE.SphereGeometry(0.325, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.48), new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.6 }));
    capDome.position.y = 0.04;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.4), new THREE.MeshStandardMaterial({ color: '#2563eb', roughness: 0.5 }));
    visor.position.set(0.26, 0.14, 0);
    headGroup.add(capDome, visor);
  } else if (profile.hair === 'long_dark' || profile.hair === 'long_wet') {
    const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.64, 0.54), new THREE.MeshStandardMaterial({ color: '#12131a', roughness: 0.65 }));
    hairBack.position.set(-0.18, -0.06, 0);
    headGroup.add(hairBack);
  } else if (profile.hair === 'buzz_blonde') {
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 10), new THREE.MeshStandardMaterial({ color: '#e5c158', roughness: 0.6 }));
    knot.position.set(-0.08, 0.34, 0);
    headGroup.add(knot);
  }

  // Arms
  function makeArm(zOffset, isLeft) {
    const shoulder = new THREE.Group();
    shoulder.position.set(0, 0.88, zOffset);
    torsoPivot.add(shoulder);

    const upperMat = (profile.id === 'kane' && isLeft) || profile.id === 'cena' ? priMat : skinMat;
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.135, 0.38, 6, 10), upperMat);
    upper.position.y = -0.23;
    upper.castShadow = true;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.y = -0.46;
    shoulder.add(elbow);

    const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.36, 6, 10), skinMat);
    fore.position.y = -0.21;
    fore.castShadow = true;
    elbow.add(fore);

    if (profile.id === 'cena' || profile.id === 'orton' || profile.id === 'rock') {
      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(0.13, 0.13, 0.18, 10),
        new THREE.MeshStandardMaterial({ color: profile.id === 'cena' ? '#f8fafc' : '#18181b', roughness: 0.6 })
      );
      band.position.y = -0.3;
      elbow.add(band);
    }

    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 10), gloveMat);
    glove.position.y = -0.44;
    elbow.add(glove);

    return { shoulder, elbow };
  }

  const leftArm = makeArm(-0.6, true);
  const rightArm = makeArm(0.6, false);

  // Legs
  const legMat = (gear === 'tights' || gear === 'lucha_pants' || gear === 'singlet_long' || gear === 'kane_singlet' || gear === 'tank_pants')
    ? secMat
    : gear === 'jorts'
      ? new THREE.MeshStandardMaterial({ color: '#3b5998', roughness: 0.7 })
      : skinMat;

  function makeLeg(zOffset) {
    const hip = new THREE.Group();
    hip.position.set(0, -0.14, zOffset);
    hips.add(hip);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.42, 6, 10), legMat);
    thigh.position.y = -0.27;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -0.54;
    hip.add(knee);

    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.135, 0.36, 6, 10), legMat);
    shin.position.y = -0.19;
    shin.castShadow = true;
    knee.add(shin);

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.25, 0.25), bootMat);
    boot.position.set(0.06, -0.4, 0);
    boot.castShadow = true;
    knee.add(boot);

    return { hip, knee };
  }

  const leftLeg = makeLeg(-0.24);
  const rightLeg = makeLeg(0.24);

  // Hype Aura Ring at feet
  const auraGeo = new THREE.TorusGeometry(0.95, 0.06, 8, 28);
  auraGeo.rotateX(Math.PI / 2);
  const auraMat = new THREE.MeshBasicMaterial({ color: profile.pyroColor || profile.primaryColor, transparent: true, opacity: 0.85 });
  const auraRing = new THREE.Mesh(auraGeo, auraMat);
  auraRing.position.y = 0.06;
  auraRing.visible = false;
  root.add(auraRing);

  // Block Shield Dome
  const shieldGeo = new THREE.SphereGeometry(1.05, 16, 12, -Math.PI * 0.4, Math.PI * 0.8, 0.2, Math.PI * 0.7);
  const shieldMat = new THREE.MeshBasicMaterial({ color: '#00e5ff', transparent: true, opacity: 0.32, side: THREE.DoubleSide });
  const shield = new THREE.Mesh(shieldGeo, shieldMat);
  shield.position.set(0.3, 1.4, 0);
  shield.visible = false;
  bodyRoot.add(shield);

  return {
    root,
    bodyRoot,
    hips,
    torsoPivot,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    auraRing,
    shield,
    shieldMat,
    facePhotoMat,
    torsoPhotoMat,
    photoApplied: false,
    profileId: profile.id
  };
}

function buildRefereeRig() {
  const root = new THREE.Group();
  const shirtMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.6 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.6 });
  const skinMat = new THREE.MeshStandardMaterial({ color: '#eab696', roughness: 0.55 });

  const hips = new THREE.Group();
  hips.position.y = 1.0;
  root.add(hips);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.3, 0.84, 10), shirtMat);
  torso.position.y = 0.5;
  torso.castShadow = true;
  hips.add(torso);

  for (const ang of [0, 0.8, 1.6, 2.4, 3.2, 4.0, 4.8, 5.6]) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.82, 0.08), stripeMat);
    s.position.set(Math.cos(ang) * 0.31, 0.5, Math.sin(ang) * 0.28);
    hips.add(s);
  }

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 12), skinMat);
  head.position.y = 1.1;
  head.castShadow = true;
  hips.add(head);

  const leftLeg = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.72, 6, 8), stripeMat);
  leftLeg.position.set(0, -0.48, -0.16);
  leftLeg.castShadow = true;
  const rightLeg = leftLeg.clone();
  rightLeg.position.z = 0.16;
  hips.add(leftLeg, rightLeg);

  const rightArm = new THREE.Group();
  rightArm.position.set(0, 0.86, 0.42);
  const armMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.58, 6, 8), shirtMat);
  armMesh.position.y = -0.3;
  rightArm.add(armMesh);
  hips.add(rightArm);

  return { root, hips, rightArm };
}

export class ArenaRenderer3D {
  constructor(canvas) {
    this.canvas = canvas;
    this.canvas.width = LOGICAL_W;
    this.canvas.height = LOGICAL_H;

    this.overlayCanvas = document.getElementById('arena-overlay-canvas');
    if (!this.overlayCanvas) {
      this.overlayCanvas = document.createElement('canvas');
      this.overlayCanvas.id = 'arena-overlay-canvas';
      this.overlayCanvas.className = 'arena-overlay-canvas';
      this.canvas.parentElement.insertBefore(this.overlayCanvas, this.canvas.nextSibling);
    }
    this.overlayCanvas.width = LOGICAL_W;
    this.overlayCanvas.height = LOGICAL_H;
    this.overlayCtx = this.overlayCanvas.getContext('2d');

    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(LOGICAL_W, LOGICAL_H, false);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#060812');
    this.scene.fog = new THREE.FogExp2('#060812', 0.015);

    this.camera = new THREE.PerspectiveCamera(44, LOGICAL_W / LOGICAL_H, 0.1, 140);
    this.camera.position.set(0, 5.4, 11.4);
    this.camera.lookAt(0, 1.5, 0);

    this.time = 0;
    this.particles = [];
    this.shockwaves = [];
    this.floatingTexts = [];
    this.portraitCache = {};
    this.cutoutCache = {};
    this.photoTexCache = {};
    this.fighterRigs = [null, null];
    this.lastTronUpdate = 0;

    this.buildLights();
    this.buildArena();
    this.buildCrowd();
    this.buildTitantron();

    this.refRig = buildRefereeRig();
    this.scene.add(this.refRig.root);
  }

  buildLights() {
    const hemi = new THREE.HemisphereLight('#cde3ff', '#191d33', 0.9);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#ffffff', 1.9);
    keyLight.position.set(4, 19, 11);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 45;
    keyLight.shadow.camera.left = -14;
    keyLight.shadow.camera.right = 14;
    keyLight.shadow.camera.top = 12;
    keyLight.shadow.camera.bottom = -12;
    this.scene.add(keyLight);

    this.spotCyan = new THREE.SpotLight('#00e5ff', 38, 45, Math.PI / 5, 0.45, 1.2);
    this.spotCyan.position.set(-10, 14, -4);
    this.scene.add(this.spotCyan, this.spotCyan.target);

    this.spotPink = new THREE.SpotLight('#ff2a85', 38, 45, Math.PI / 5, 0.45, 1.2);
    this.spotPink.position.set(10, 14, -4);
    this.scene.add(this.spotPink, this.spotPink.target);

    const coneGeo = new THREE.ConeGeometry(4.4, 16, 20, 1, true);
    this.coneCyan = new THREE.Mesh(coneGeo, new THREE.MeshBasicMaterial({ color: '#00e5ff', transparent: true, opacity: 0.055, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.coneCyan.position.set(-6, 7.5, -2);
    this.coneCyan.rotation.z = -0.35;
    this.scene.add(this.coneCyan);

    this.conePink = new THREE.Mesh(coneGeo, new THREE.MeshBasicMaterial({ color: '#ff2a85', transparent: true, opacity: 0.055, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.conePink.position.set(6, 7.5, -2);
    this.conePink.rotation.z = 0.35;
    this.scene.add(this.conePink);
  }

  buildArena() {
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(110, 90),
      new THREE.MeshStandardMaterial({ color: '#0b0e19', roughness: 0.85 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -1.5;
    floor.receiveShadow = true;
    this.scene.add(floor);

    const ringsideMat = new THREE.Mesh(
      new THREE.BoxGeometry(28, 0.14, 21),
      new THREE.MeshStandardMaterial({ color: '#13192b', roughness: 0.75 })
    );
    ringsideMat.position.y = -1.43;
    ringsideMat.receiveShadow = true;
    this.scene.add(ringsideMat);

    const matTex = createMatTexture();
    const apronTex = createApronTexture();
    const matMaterials = [
      new THREE.MeshStandardMaterial({ map: apronTex, roughness: 0.6 }),
      new THREE.MeshStandardMaterial({ map: apronTex, roughness: 0.6 }),
      new THREE.MeshStandardMaterial({ map: matTex, roughness: 0.65 }),
      new THREE.MeshStandardMaterial({ color: '#0b0f1b' }),
      new THREE.MeshStandardMaterial({ map: apronTex, roughness: 0.6 }),
      new THREE.MeshStandardMaterial({ map: apronTex, roughness: 0.6 })
    ];
    const ringDeck = new THREE.Mesh(new THREE.BoxGeometry(RING_HALF_W * 2 + 1.2, 1.48, RING_HALF_D * 2 + 1.2), matMaterials);
    ringDeck.position.y = -0.74;
    ringDeck.receiveShadow = true;
    this.scene.add(ringDeck);

    for (let s = 0; s < 3; s += 1) {
      const step = new THREE.Mesh(
        new THREE.BoxGeometry(1.8 - s * 0.2, 0.36, 1.4),
        new THREE.MeshStandardMaterial({ color: '#64748b', metalness: 0.7, roughness: 0.35 })
      );
      step.position.set(-12.2 - s * 0.45, -0.45 - s * 0.36, 5.2);
      step.castShadow = true;
      this.scene.add(step);
    }

    const table = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 1.25, 1.7),
      new THREE.MeshStandardMaterial({ color: '#1c243b', roughness: 0.5 })
    );
    table.position.set(9.5, -0.85, 9.6);
    table.castShadow = true;
    this.scene.add(table);

    const tableTrim = new THREE.Mesh(
      new THREE.BoxGeometry(4.44, 0.14, 1.74),
      new THREE.MeshStandardMaterial({ color: '#ff2a85', emissive: '#ff2a85', emissiveIntensity: 0.35 })
    );
    tableTrim.position.set(9.5, -0.25, 9.6);
    this.scene.add(tableTrim);

    // 3D Illuminated Entrance Ramp from Titantron to back apron
    const ramp = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 0.36, 11.4),
      new THREE.MeshStandardMaterial({ color: '#141b30', metalness: 0.5, roughness: 0.35 })
    );
    ramp.position.set(0, -1.25, -12.8);
    ramp.receiveShadow = true;
    this.scene.add(ramp);

    this.rampStripMat = new THREE.MeshBasicMaterial({ color: '#00e5ff' });
    const railL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 11.4), this.rampStripMat);
    railL.position.set(-2.05, -1.04, -12.8);
    const railR = railL.clone();
    railR.position.x = 2.05;
    this.scene.add(railL, railR);

    const postPositions = [
      { x: -RING_HALF_W - 0.35, z: -RING_HALF_D - 0.35, color: '#ef233c' },
      { x: RING_HALF_W + 0.35, z: -RING_HALF_D - 0.35, color: '#00b4d8' },
      { x: -RING_HALF_W - 0.35, z: RING_HALF_D + 0.35, color: '#00b4d8' },
      { x: RING_HALF_W + 0.35, z: RING_HALF_D + 0.35, color: '#ef233c' }
    ];
    const postGeo = new THREE.CylinderGeometry(0.18, 0.2, 4.3, 12);
    const postMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.75, roughness: 0.25 });
    const ropeHeights = [0.85, 1.7, 2.55];

    for (const p of postPositions) {
      const post = new THREE.Mesh(postGeo, postMat);
      post.position.set(p.x, 0.7, p.z);
      post.castShadow = true;
      this.scene.add(post);

      const padMat = new THREE.MeshStandardMaterial({ color: p.color, roughness: 0.45 });
      for (const ry of ropeHeights) {
        const pad = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.46, 0.45), padMat);
        pad.position.set(p.x * 0.96, ry, p.z * 0.94);
        pad.castShadow = true;
        this.scene.add(pad);
      }
    }

    const ropeColors = ['#2979ff', '#f8fafc', '#ff2a55'];
    this.ropes = { top: [], bottom: [], left: [], right: [] };
    const spanX = (RING_HALF_W + 0.35) * 2;
    const spanZ = (RING_HALF_D + 0.35) * 2;

    for (let r = 0; r < 3; r += 1) {
      const y = ropeHeights[r];
      const c = ropeColors[r];

      const topR = buildSegmentedRope(c, spanX);
      topR.mesh.position.set(0, y, -RING_HALF_D - 0.35);
      this.scene.add(topR.mesh);
      this.ropes.top.push(topR);

      const botR = buildSegmentedRope(c, spanX);
      botR.mesh.position.set(0, y, RING_HALF_D + 0.35);
      this.scene.add(botR.mesh);
      this.ropes.bottom.push(botR);

      const leftR = buildSegmentedRope(c, spanZ);
      leftR.mesh.rotation.y = Math.PI / 2;
      leftR.mesh.position.set(-RING_HALF_W - 0.35, y, 0);
      this.scene.add(leftR.mesh);
      this.ropes.left.push(leftR);

      const rightR = buildSegmentedRope(c, spanZ);
      rightR.mesh.rotation.y = Math.PI / 2;
      rightR.mesh.position.set(RING_HALF_W + 0.35, y, 0);
      this.scene.add(rightR.mesh);
      this.ropes.right.push(rightR);
    }
  }

  buildCrowd() {
    this.crowdData = [];
    const total = 180;
    const bodyGeo = new THREE.CylinderGeometry(0.26, 0.3, 0.72, 7);
    const headGeo = new THREE.SphereGeometry(0.2, 8, 8);
    const bodyMat = new THREE.MeshStandardMaterial({ roughness: 0.85 });
    const headMat = new THREE.MeshStandardMaterial({ color: '#d8a282', roughness: 0.7 });

    this.crowdBodies = new THREE.InstancedMesh(bodyGeo, bodyMat, total);
    this.crowdHeads = new THREE.InstancedMesh(headGeo, headMat, total);
    this.scene.add(this.crowdBodies, this.crowdHeads);

    const palette = [new THREE.Color('#253154'), new THREE.Color('#422146'), new THREE.Color('#1d3b4d'), new THREE.Color('#4a2431'), new THREE.Color('#2d395c')];
    let idx = 0;
    for (let row = 0; row < 4 && idx < total; row += 1) {
      const z = -10.5 - row * 1.45;
      const y = -0.3 + row * 0.95;
      const cols = 45;
      for (let c = 0; c < cols && idx < total; c += 1) {
        const x = -22 + (c / (cols - 1)) * 44 + (row % 2 ? 0.3 : 0);
        this.crowdData.push({ x, y, z, phase: (c * 0.7 + row * 1.4) % (Math.PI * 2) });
        this.crowdBodies.setColorAt(idx, palette[(c + row) % palette.length]);
        idx += 1;
      }
    }
    if (this.crowdBodies.instanceColor) this.crowdBodies.instanceColor.needsUpdate = true;
  }

  buildTitantron() {
    this.tronCanvas = document.createElement('canvas');
    this.tronCanvas.width = 1024;
    this.tronCanvas.height = 384;
    this.tronCtx = this.tronCanvas.getContext('2d');
    this.tronTex = new THREE.CanvasTexture(this.tronCanvas);
    this.tronTex.colorSpace = THREE.SRGBColorSpace;

    const screenMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 9),
      new THREE.MeshBasicMaterial({ map: this.tronTex })
    );
    screenMesh.position.set(0, 7.6, -18.5);
    this.scene.add(screenMesh);

    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(24.8, 9.8, 0.8),
      new THREE.MeshStandardMaterial({ color: '#111626', metalness: 0.6, roughness: 0.4 })
    );
    frame.position.set(0, 7.6, -19.0);
    this.scene.add(frame);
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

  updateTitantron(state) {
    const f0 = state.fighters[0];
    const f1 = state.fighters[1];
    const p0Cut = this.getCutout(f0.profileId);
    const p1Cut = this.getCutout(f1.profileId);

    const ctx = this.tronCtx;
    const grad = ctx.createLinearGradient(0, 0, 1024, 0);
    grad.addColorStop(0, '#0c1328');
    grad.addColorStop(0.5, '#192244');
    grad.addColorStop(1, '#0c1328');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 384);

    ctx.save();
    ctx.globalAlpha = 0.25;
    for (let i = 0; i < 32; i += 1) {
      const h = 35 + Math.abs(Math.sin(this.time * 4.2 + i * 0.55)) * 190;
      ctx.fillStyle = i < 16 ? f0.primaryColor : f1.primaryColor;
      ctx.fillRect(24 + i * 31, 360 - h, 20, h);
    }
    ctx.restore();

    ctx.strokeStyle = '#3b4e82';
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, 1008, 368);

    ctx.textAlign = 'center';
    ctx.font = 'bold 26px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#ffe600';
    ctx.fillText('CORNER CLASH • 3D MAIN EVENT', 512, 66);

    ctx.font = '900 50px "Chakra Petch", Impact, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${f0.name}  VS  ${f1.name}`, 512, 200);

    const drawAvatar = (cut, cx, cy, border) => {
      if (!cut) return;
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, 80, 0, Math.PI * 2);
      ctx.closePath();
      ctx.fillStyle = '#0c1224';
      ctx.fill();
      ctx.clip();
      ctx.drawImage(cut, cx - 80, cy - 75, 160, 160);
      ctx.restore();
      ctx.strokeStyle = border || '#ffffff';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(cx, cy, 80, 0, Math.PI * 2);
      ctx.stroke();
    };
    drawAvatar(p0Cut, 130, 192, f0.primaryColor);
    drawAvatar(p1Cut, 894, 192, f1.primaryColor);

    this.tronTex.needsUpdate = true;
  }

  resetFX() {
    for (const p of this.particles) this.scene.remove(p.mesh);
    for (const sw of this.shockwaves) this.scene.remove(sw.mesh);
    this.particles = [];
    this.shockwaves = [];
    this.floatingTexts = [];
  }

  spawn3DBurst(pos3D, color, count, speed = 7.5, big = false) {
    const geo = new THREE.SphereGeometry(big ? 0.16 : 0.1, 6, 6);
    const matBase = new THREE.MeshBasicMaterial({ color: color || '#ffe600' });
    for (let i = 0; i < count; i += 1) {
      const m = new THREE.Mesh(geo, i % 3 === 0 ? new THREE.MeshBasicMaterial({ color: '#ffffff' }) : matBase);
      m.position.copy(pos3D);
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.4 + Math.random() * 0.9);
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        vx: Math.cos(ang) * spd,
        vy: (Math.random() * 0.8 + 0.3) * spd,
        vz: Math.sin(ang) * spd,
        life: 0.4 + Math.random() * 0.35
      });
    }
  }

  spawnShockwave(pos3D, color, big = false) {
    const geo = new THREE.RingGeometry(0.4, 0.72, 28);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color: color || '#ffe600', transparent: true, opacity: 0.9, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos3D.x, 0.04, pos3D.z);
    this.scene.add(mesh);
    this.shockwaves.push({ mesh, mat, life: big ? 0.5 : 0.35, maxLife: big ? 0.5 : 0.35, maxScale: big ? 7.5 : 4.2 });
  }

  spawnPyro(color) {
    for (const px of [-9.5, -5.5, 5.5, 9.5]) {
      this.spawn3DBurst(new THREE.Vector3(px, 0.4, -7.8), color || '#ffe600', 14, 11, true);
    }
  }

  ingestEvents(events) {
    if (!events || !events.length) return;
    for (const evt of events) {
      const p3 = typeof evt.x === 'number' ? to3D(evt.x, evt.y || 0, 38) : new THREE.Vector3(0, 1.2, 0);
      const screenPos = this.projectTo2D(p3);

      if (evt.type === 'mat_impact') {
        this.spawnShockwave(p3, evt.color || '#ffe600', evt.big);
        if (evt.big) this.spawnPyro(evt.color || '#ff2a85');
      } else if (evt.type === 'bell' || evt.type === 'taunt' || evt.type === 'finisher_launch') {
        this.spawnPyro(evt.pyroColor || '#ffe600');
      }

      if (evt.type === 'hit' || evt.type === 'slam' || evt.type === 'signature' || evt.type === 'finisher' || evt.type === 'ko') {
        const isBig = evt.type === 'finisher' || evt.type === 'signature' || evt.type === 'ko';
        const color = evt.pyroColor || (evt.type === 'finisher' ? '#ff2a85' : '#ffe600');
        this.spawn3DBurst(p3, color, isBig ? 22 : 10, isBig ? 9 : 5.5, isBig);
        if (evt.damage) {
          this.floatingTexts.push({
            x: screenPos.x,
            y: screenPos.y - 36,
            text: isBig ? `${evt.text} -${evt.damage}` : `-${evt.damage}`,
            color: isBig ? color : '#ffe600',
            scale: isBig ? 1.4 : 1.0,
            life: 1.0,
            maxLife: 1.0
          });
        }
      } else if (evt.type === 'parry' || evt.type === 'kickout') {
        this.spawnShockwave(p3, '#00e5ff', false);
        this.floatingTexts.push({
          x: screenPos.x,
          y: screenPos.y - 42,
          text: evt.text || 'KICK OUT!',
          color: '#00e5ff',
          scale: 1.3,
          life: 1.05,
          maxLife: 1.05
        });
      } else if (evt.type === 'count') {
        this.spawnShockwave(p3, evt.count === 3 ? '#ff2a85' : '#ffe600', false);
      }
    }
  }

  updateFX(dt) {
    this.time += dt;
    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const p = this.particles[i];
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.vy -= 18 * dt;
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
      }
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i -= 1) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      const t = 1 - sw.life / sw.maxLife;
      const s = 1 + t * sw.maxScale;
      sw.mesh.scale.set(s, 1, s);
      sw.mat.opacity = Math.max(0, sw.life / sw.maxLife);
      if (sw.life <= 0) {
        this.scene.remove(sw.mesh);
        this.shockwaves.splice(i, 1);
      }
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i -= 1) {
      const ft = this.floatingTexts[i];
      ft.y -= 42 * dt;
      ft.life -= dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }
  }

  ensureFighterRig(slot, f) {
    let rig = this.fighterRigs[slot];
    if (!rig || rig.profileId !== f.profileId) {
      if (rig) this.scene.remove(rig.root);
      const profile = window.WrestlingRoster ? window.WrestlingRoster.getWrestler(f.profileId) : f;
      rig = buildWrestlerRig(profile);
      this.scene.add(rig.root);
      this.fighterRigs[slot] = rig;
    }

    if (!rig.photoApplied) {
      const pack = this.getPhotoTextures(f.profileId);
      if (pack) {
        rig.facePhotoMat.map = pack.faceTex;
        rig.facePhotoMat.needsUpdate = true;
        rig.torsoPhotoMat.map = pack.torsoTex;
        rig.torsoPhotoMat.needsUpdate = true;
        rig.photoApplied = true;
      }
    }
    return rig;
  }

  smoothRigJoints(rig, f) {
    // Capture current target transforms and blend smoothly from previous frame
    const targets = {
      bx: rig.bodyRoot.position.x,
      by: rig.bodyRoot.position.y,
      brx: rig.bodyRoot.rotation.x,
      bry: rig.bodyRoot.rotation.y,
      brz: rig.bodyRoot.rotation.z,
      hy: rig.hips.position.y,
      trx: rig.torsoPivot.rotation.x,
      try: rig.torsoPivot.rotation.y,
      trz: rig.torsoPivot.rotation.z,
      hx: rig.headGroup.rotation.z,
      lasz: rig.leftArm.shoulder.rotation.z,
      laez: rig.leftArm.elbow.rotation.z,
      rasx: rig.rightArm.shoulder.rotation.x,
      rasz: rig.rightArm.shoulder.rotation.z,
      raez: rig.rightArm.elbow.rotation.z,
      llhz: rig.leftLeg.hip.rotation.z,
      llkz: rig.leftLeg.knee.rotation.z,
      rlhz: rig.rightLeg.hip.rotation.z,
      rlkz: rig.rightLeg.knee.rotation.z
    };

    if (!rig.prevPose) {
      rig.prevPose = { ...targets };
      return;
    }

    const fast = f.state === 'STRIKE' || f.state === 'HEAVY' || f.state === 'RUNNING_STRIKE' || f.state === 'BEING_SLAMMED';
    const alpha = fast ? 0.45 : 0.25;
    const prev = rig.prevPose;
    for (const k of Object.keys(targets)) {
      prev[k] += (targets[k] - prev[k]) * alpha;
    }

    rig.bodyRoot.position.x = prev.bx;
    rig.bodyRoot.position.y = prev.by;
    rig.bodyRoot.rotation.set(prev.brx, prev.bry, prev.brz);
    rig.hips.position.y = prev.hy;
    rig.torsoPivot.rotation.set(prev.trx, prev.try, prev.trz);
    rig.headGroup.rotation.z = prev.hx;
    rig.leftArm.shoulder.rotation.z = prev.lasz;
    rig.leftArm.elbow.rotation.z = prev.laez;
    rig.rightArm.shoulder.rotation.x = prev.rasx;
    rig.rightArm.shoulder.rotation.z = prev.rasz;
    rig.rightArm.elbow.rotation.z = prev.raez;
    rig.leftLeg.hip.rotation.z = prev.llhz;
    rig.leftLeg.knee.rotation.z = prev.llkz;
    rig.rightLeg.hip.rotation.z = prev.rlhz;
    rig.rightLeg.knee.rotation.z = prev.rlkz;
  }

  poseFighterRig(rig, f, opp) {
    const p = to3D(f.x, f.y, f.z);
    rig.root.position.copy(p);
    const targetRotY = f.facing >= 0 ? 0 : Math.PI;
    if (typeof rig.curRotY !== 'number') rig.curRotY = targetRotY;
    let diff = targetRotY - rig.curRotY;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    rig.curRotY += diff * 0.28;
    rig.root.rotation.set(0, rig.curRotY, 0);

    // Reset neutral rig joints
    rig.bodyRoot.position.set(0, 0, 0);
    rig.bodyRoot.rotation.set(0, 0, 0);
    rig.hips.position.set(0, 1.15, 0);
    rig.hips.rotation.set(0, 0, 0);
    rig.torsoPivot.rotation.set(0, 0, 0);
    rig.headGroup.rotation.set(0, 0, 0);
    rig.leftArm.shoulder.rotation.set(0, 0, 0);
    rig.leftArm.elbow.rotation.set(0, 0, 0);
    rig.rightArm.shoulder.rotation.set(0, 0, 0);
    rig.rightArm.elbow.rotation.set(0, 0, 0);
    rig.leftLeg.hip.rotation.set(0, 0, 0);
    rig.leftLeg.knee.rotation.set(0, 0, 0);
    rig.rightLeg.hip.rotation.set(0, 0, 0);
    rig.rightLeg.knee.rotation.set(0, 0, 0);

    rig.auraRing.visible = f.hype >= 100;
    if (rig.auraRing.visible) {
      const s = 1 + Math.sin(this.time * 10) * 0.14;
      rig.auraRing.scale.set(s, 1, s);
    }

    rig.shield.visible = f.state === 'BLOCK';
    if (rig.shield.visible) {
      rig.shieldMat.opacity = f.parryTimer > 0 ? 0.65 : 0.28;
      rig.shieldMat.color.set(f.parryTimer > 0 ? '#ffffff' : '#00e5ff');
    }

    const tNorm = f.stateDuration > 0 ? clamp(f.stateTimer / f.stateDuration, 0, 1) : 0;

    // 1. Knockdown / Defeat — smooth collapse onto mat + heavy breathing
    if (f.state === 'KNOCKDOWN' || f.state === 'DEFEAT') {
      const fall = Math.min(1, f.stateTimer / 0.22);
      rig.bodyRoot.rotation.z = (Math.PI / 2) * fall;
      rig.bodyRoot.position.set(-1.1 * fall, 0.34 * fall, 0);
      rig.leftLeg.hip.rotation.z = -0.15;
      rig.rightLeg.hip.rotation.z = 0.15;
      rig.leftArm.shoulder.rotation.z = 0.6;
      rig.rightArm.shoulder.rotation.z = -0.35;
      return;
    }

    // 2. Pinned — shoulders bridging & leg kicking when mashing!
    if (f.state === 'PINNED') {
      const bridge = (f.kickOutProgress / 100) * 0.25;
      rig.bodyRoot.rotation.z = Math.PI / 2 - bridge;
      rig.bodyRoot.position.set(-1.1, 0.36 + bridge * 0.4, 0);
      rig.leftLeg.hip.rotation.z = 0.2 + Math.sin(this.time * 22) * 0.35;
      rig.leftLeg.knee.rotation.z = -0.5;
      return;
    }

    // 3. Pin Attempt — kneeling beside opponent hooking leg
    if (f.state === 'PIN_ATTEMPT') {
      rig.hips.position.y = 0.56;
      rig.torsoPivot.rotation.z = -1.05;
      rig.leftLeg.knee.rotation.z = -1.45;
      rig.rightLeg.hip.rotation.z = -0.6;
      rig.rightLeg.knee.rotation.z = -1.2;
      rig.rightArm.shoulder.rotation.z = 1.4;
      rig.leftArm.shoulder.rotation.z = 1.1;
      return;
    }

    // 3b. Ground Elbow Drop
    if (f.state === 'GROUND_STRIKE') {
      rig.bodyRoot.rotation.z = -1.15;
      rig.bodyRoot.position.y = 0.5;
      rig.rightArm.shoulder.rotation.z = 1.6;
      rig.rightArm.elbow.rotation.z = 1.5;
      return;
    }

    // 3c. Submission Hold & Victim
    if (f.state === 'SUBMISSION_HOLD') {
      rig.hips.position.y = 0.62;
      rig.torsoPivot.rotation.z = -0.55;
      rig.leftLeg.knee.rotation.z = -1.4;
      rig.rightLeg.knee.rotation.z = -1.4;
      rig.leftArm.shoulder.rotation.z = 1.5 + Math.sin(this.time * 12) * 0.08;
      rig.rightArm.shoulder.rotation.z = 1.5 + Math.sin(this.time * 12) * 0.08;
      return;
    }

    if (f.state === 'IN_SUBMISSION') {
      rig.bodyRoot.rotation.z = Math.PI / 2 - 0.15;
      rig.bodyRoot.position.set(-1.05, 0.36, 0);
      rig.torsoPivot.rotation.z = Math.sin(this.time * 16) * 0.14;
      rig.rightArm.shoulder.rotation.z = 2.1 + Math.sin(this.time * 14) * 0.25;
      return;
    }

    // 4. Being Slammed — multi-phase victim physics!
    if (f.state === 'BEING_SLAMMED') {
      const impactT = f.slamImpactTime || 0.45;
      const pLift = clamp(f.stateTimer / impactT, 0, 1.3);
      if (f.slamStyle === 'tombstone') {
        // Inverted vertically chest-to-chest
        const flip = Math.min(1, pLift * 2.2);
        rig.bodyRoot.rotation.z = Math.PI * flip;
        rig.bodyRoot.position.y = 2.35 * flip;
        rig.leftArm.shoulder.rotation.z = 0.4;
        rig.rightArm.shoulder.rotation.z = 0.4;
      } else if (f.slamStyle === 'suplex') {
        // Arched overhead 0 -> 180 -> 270 degrees
        rig.bodyRoot.rotation.z = Math.min(Math.PI * 1.4, pLift * Math.PI * 1.35);
        rig.bodyRoot.position.y = 0.6;
      } else if (f.slamStyle === 'f5' || f.slamStyle === 'powerslam') {
        // Fireman's carry horizontal across shoulders -> spinning toss
        rig.bodyRoot.rotation.z = Math.PI / 2;
        if (pLift > 0.65) {
          rig.bodyRoot.rotation.y = (pLift - 0.65) * 8.5;
        }
        rig.bodyRoot.position.y = 0.65;
      } else if (f.slamStyle === 'chokeslam') {
        // Held upright by neck kicking both legs frantically!
        if (pLift < 0.85) {
          rig.bodyRoot.rotation.z = 0.18;
          rig.leftLeg.hip.rotation.z = Math.sin(this.time * 28) * 0.65;
          rig.rightLeg.hip.rotation.z = -Math.sin(this.time * 28) * 0.65;
          rig.rightArm.shoulder.rotation.z = 1.8;
        } else {
          rig.bodyRoot.rotation.z = (Math.PI / 2) * ((pLift - 0.85) / 0.15);
        }
      } else {
        // Scoop Body Slam
        rig.bodyRoot.rotation.z = Math.min(Math.PI / 2, pLift * Math.PI * 0.85);
        rig.bodyRoot.position.y = 0.55;
      }
      return;
    }

    // 5. Attacker Choreographed Slams, Signatures & Finishers
    if (f.state === 'SLAM_EXEC' || f.state === 'SIGNATURE_EXEC' || f.state === 'FINISHER_EXEC') {
      const impactT = f.slamImpactTime || 0.45;
      const pMove = clamp(f.stateTimer / impactT, 0, 1.4);

      if (f.slamStyle === 'spear') {
        if (pMove < 0.35) {
          // Sprinter crouch
          rig.hips.position.y = 0.72;
          rig.torsoPivot.rotation.z = -0.65;
          rig.leftLeg.knee.rotation.z = -1.1;
        } else if (pMove < 1.0) {
          // Horizontal Spear explosion!
          rig.bodyRoot.rotation.z = -1.1;
          rig.bodyRoot.position.y = 0.7;
          rig.leftArm.shoulder.rotation.z = 1.7;
          rig.rightArm.shoulder.rotation.z = 1.7;
        } else {
          // Tackle follow-through on mat
          rig.bodyRoot.rotation.z = -1.35;
          rig.bodyRoot.position.y = 0.35;
        }
        return;
      }

      if (f.slamStyle === 'rko' || f.slamStyle === 'stomp') {
        rig.bodyRoot.rotation.z = pMove < 0.9 ? -0.75 * pMove : -1.35;
        rig.leftArm.shoulder.rotation.z = 2.0;
        rig.rightArm.shoulder.rotation.z = 2.0;
        return;
      }

      if (f.slamStyle === 'tombstone') {
        if (pMove < 0.85) {
          // Holding opponent inverted tight
          rig.hips.position.y = 1.12;
          rig.leftArm.shoulder.rotation.z = 1.45;
          rig.rightArm.shoulder.rotation.z = 1.45;
          rig.leftArm.elbow.rotation.z = 1.2;
          rig.rightArm.elbow.rotation.z = 1.2;
        } else {
          // UNDERTAKER KNEE DROP!
          rig.hips.position.y = 0.54;
          rig.leftLeg.knee.rotation.z = -1.55;
          rig.rightLeg.knee.rotation.z = -1.55;
          rig.leftArm.shoulder.rotation.z = 1.2;
          rig.rightArm.shoulder.rotation.z = 1.2;
        }
        return;
      }

      if (f.slamStyle === 'suplex') {
        if (pMove < 0.35) {
          rig.hips.position.y = 0.82;
          rig.torsoPivot.rotation.z = -0.45;
          rig.leftArm.shoulder.rotation.z = 1.4;
          rig.rightArm.shoulder.rotation.z = 1.4;
        } else if (pMove < 1.05) {
          // Full backward German Suplex bridge arch!
          const arch = Math.sin(clamp((pMove - 0.35) / 0.7, 0, 1) * Math.PI);
          rig.bodyRoot.rotation.z = 1.28 * arch;
          rig.hips.position.y = 0.85;
          rig.leftLeg.knee.rotation.z = -0.9;
          rig.rightLeg.knee.rotation.z = -0.9;
          rig.leftArm.shoulder.rotation.z = 1.6;
          rig.rightArm.shoulder.rotation.z = 1.6;
        }
        return;
      }

      if (f.slamStyle === 'chokeslam') {
        if (pMove < 0.82) {
          // Hand on throat hoisting skyward!
          rig.rightArm.shoulder.rotation.z = 1.6 + Math.min(1, pMove * 1.4) * 1.25;
          rig.torsoPivot.rotation.z = 0.15;
        } else {
          // Driving slam down onto mat!
          rig.hips.position.y = 0.72;
          rig.torsoPivot.rotation.z = -0.55;
          rig.rightArm.shoulder.rotation.z = 1.05;
          rig.leftLeg.knee.rotation.z = -0.9;
        }
        return;
      }

      if (f.slamStyle === 'f5' || f.slamStyle === 'powerslam') {
        if (pMove < 0.55) {
          rig.hips.position.y = 0.85;
          rig.leftArm.shoulder.rotation.z = 2.4;
          rig.rightArm.shoulder.rotation.z = 2.4;
        } else {
          // F-5 Spin-throw!
          rig.bodyRoot.rotation.y = (pMove - 0.55) * 6.5;
          rig.rightArm.shoulder.rotation.z = 1.8;
          rig.leftArm.shoulder.rotation.z = 1.2;
        }
        return;
      }

      // Scoop Body Slam
      if (pMove < 0.45) {
        rig.hips.position.y = 0.78;
        rig.torsoPivot.rotation.z = -0.4;
        rig.leftArm.shoulder.rotation.z = 1.6;
        rig.rightArm.shoulder.rotation.z = 1.6;
      } else if (pMove < 0.85) {
        rig.hips.position.y = 1.22;
        rig.leftArm.shoulder.rotation.z = 2.75;
        rig.rightArm.shoulder.rotation.z = 2.75;
      } else {
        rig.hips.position.y = 0.85;
        rig.torsoPivot.rotation.z = -0.55;
        rig.leftArm.shoulder.rotation.z = 1.25;
        rig.rightArm.shoulder.rotation.z = 1.25;
      }
      return;
    }

    // 6. Realistic 3-Hit Strike Combo
    if (f.state === 'STRIKE') {
      const snap = Math.sin(Math.min(1, tNorm * 1.35) * Math.PI);
      if (f.comboStep === 1) {
        // Snapping left chop / jab + step forward
        rig.torsoPivot.rotation.y = 0.55 * snap;
        rig.leftArm.shoulder.rotation.z = 0.5 + 1.25 * snap;
        rig.leftArm.elbow.rotation.z = 0.8 * (1 - snap);
        rig.leftLeg.hip.rotation.z = 0.35 * snap;
      } else if (f.comboStep === 2) {
        // Driving right uppercut / cross
        rig.torsoPivot.rotation.y = -0.65 * snap;
        rig.torsoPivot.rotation.z = -0.2 * snap;
        rig.rightArm.shoulder.rotation.z = 0.7 + 1.45 * snap;
        rig.rightArm.elbow.rotation.z = 1.1;
        rig.rightLeg.hip.rotation.z = 0.4 * snap;
      } else {
        // Combo 3: Full spinning backfist / high kick!
        rig.bodyRoot.rotation.y = tNorm * Math.PI * 2;
        rig.rightArm.shoulder.rotation.z = 1.55;
        rig.leftLeg.hip.rotation.z = 1.35 * snap;
      }
      return;
    }

    // 7. Heavy Lariat / Running Clothesline / Big Boot
    if (f.state === 'RUNNING_STRIKE') {
      const windup = tNorm < 0.25 ? -tNorm * 4 : 1;
      rig.torsoPivot.rotation.z = -0.32;
      rig.torsoPivot.rotation.y = -0.6 * windup;
      rig.rightArm.shoulder.rotation.z = 1.65;
      rig.rightArm.shoulder.rotation.x = 0.55 * windup;
      rig.leftLeg.hip.rotation.z = 0.55;
      rig.rightLeg.hip.rotation.z = -0.55;
      return;
    }

    if (f.state === 'HEAVY') {
      // Big Boot!
      const snap = Math.sin(Math.min(1, tNorm * 1.25) * Math.PI);
      rig.torsoPivot.rotation.z = 0.35 * snap;
      rig.rightLeg.hip.rotation.z = 1.68 * snap;
      rig.leftArm.shoulder.rotation.z = 1.1;
      rig.rightArm.shoulder.rotation.z = -0.4;
      return;
    }

    // 8. Diving Splash from Turnbuckle
    if (f.state === 'DIVING_ATTACK') {
      rig.bodyRoot.rotation.z = -1.2;
      rig.bodyRoot.position.y = 0.55;
      rig.leftArm.shoulder.rotation.z = 2.25;
      rig.rightArm.shoulder.rotation.z = 2.25;
      rig.leftLeg.hip.rotation.z = -0.35;
      rig.rightLeg.hip.rotation.z = -0.35;
      return;
    }

    // 9. Collar-and-Elbow Lockup
    if (f.state === 'GRAPPLE_INIT' || f.state === 'GRAPPLE_HOLD' || f.state === 'GRAPPLED') {
      const sway = Math.sin(this.time * 11) * 0.08;
      rig.hips.position.y = 1.02;
      rig.torsoPivot.rotation.z = -0.3 + sway;
      rig.leftArm.shoulder.rotation.z = 1.45;
      rig.rightArm.shoulder.rotation.z = 1.55;
      rig.leftArm.elbow.rotation.z = 0.7;
      rig.rightArm.elbow.rotation.z = 0.7;
      rig.leftLeg.hip.rotation.z = 0.28;
      rig.rightLeg.hip.rotation.z = -0.28;
      return;
    }

    // 10. Block Guard
    if (f.state === 'BLOCK') {
      rig.hips.position.y = 1.06;
      rig.leftArm.shoulder.rotation.z = 1.35;
      rig.rightArm.shoulder.rotation.z = 1.35;
      rig.leftArm.elbow.rotation.z = 1.25;
      rig.rightArm.elbow.rotation.z = 1.25;
      return;
    }

    // 11. Hurt / Stagger
    if (f.state === 'HURT' || f.state === 'STUNNED') {
      rig.torsoPivot.rotation.z = 0.36;
      rig.headGroup.rotation.z = 0.35;
      rig.leftArm.shoulder.rotation.z = -0.3;
      rig.rightArm.shoulder.rotation.z = -0.3;
      return;
    }

    // 12. Taunt / Victory / Turnbuckle
    if (f.state === 'VICTORY' || f.state === 'TURNBUCKLE' || f.state === 'TAUNT') {
      rig.leftArm.shoulder.rotation.z = 2.85;
      rig.rightArm.shoulder.rotation.z = 2.85;
      return;
    }

    // 13. Athletic Walk / Dash / Idle Stance
    const isRunning = f.state === 'DASH' || f.state === 'WHIPPED' || f.state === 'REBOUND';
    const isWalking = f.state === 'MOVE' || isRunning;
    const stride = isWalking ? Math.sin(f.animTime * (isRunning ? 20 : 14)) * (isRunning ? 0.95 : 0.68) : 0;
    const idleBob = f.state === 'IDLE' ? Math.sin(this.time * 4.5) * 0.04 : 0;
    rig.hips.position.y += idleBob;

    if (isRunning) {
      rig.torsoPivot.rotation.z = -0.24;
    }

    rig.leftLeg.hip.rotation.z = stride;
    rig.rightLeg.hip.rotation.z = -stride;
    rig.leftLeg.knee.rotation.z = stride > 0 ? -stride * 0.5 : 0;
    rig.rightLeg.knee.rotation.z = stride < 0 ? stride * 0.5 : 0;
    rig.leftArm.shoulder.rotation.z = 0.55 - stride * 0.65;
    rig.rightArm.shoulder.rotation.z = 0.78 + stride * 0.65;
    rig.leftArm.elbow.rotation.z = 0.95;
    rig.rightArm.elbow.rotation.z = 1.1;
  }

  poseReferee(ref) {
    const p = to3D(ref.x, ref.y, 0);
    this.refRig.root.position.copy(p);
    this.refRig.root.rotation.y = ref.facing >= 0 ? 0 : Math.PI;
    if (ref.state === 'COUNTING') {
      this.refRig.hips.position.y = 0.58;
      this.refRig.hips.rotation.z = -0.55;
      this.refRig.rightArm.rotation.z = 0.9 + Math.sin(this.time * 18) * 0.75;
    } else {
      this.refRig.hips.position.y = 1.0;
      this.refRig.hips.rotation.z = 0;
      this.refRig.rightArm.rotation.z = 0.2;
    }
  }

  projectTo2D(vec3) {
    const v = vec3.clone().project(this.camera);
    return {
      x: (v.x * 0.5 + 0.5) * LOGICAL_W,
      y: (-v.y * 0.5 + 0.5) * LOGICAL_H
    };
  }

  renderOverlay2D(state) {
    const ctx = this.overlayCtx;
    ctx.clearRect(0, 0, LOGICAL_W, LOGICAL_H);

    for (let i = 0; i < 2; i += 1) {
      const f = state.fighters[i];
      const opp = state.fighters[1 - i];
      const isDown = f.state === 'KNOCKDOWN' || f.state === 'PINNED' || f.state === 'DEFEAT';
      const head3D = to3D(f.x, f.y, f.z + (isDown ? 26 : 102));
      const pos = this.projectTo2D(head3D);

      ctx.save();
      ctx.textAlign = 'center';
      ctx.font = 'bold 13px "Chakra Petch", sans-serif';
      ctx.strokeStyle = 'rgba(0,0,0,0.92)';
      ctx.lineWidth = 4;
      const label = `P${i + 1} • ${f.name}`;
      ctx.strokeText(label, pos.x, pos.y);
      ctx.fillStyle = i === 0 ? '#00e5ff' : '#ff2a85';
      ctx.fillText(label, pos.x, pos.y);

      if (f.state === 'KNOCKDOWN' && opp && (opp.state === 'IDLE' || opp.state === 'MOVE')) {
        const d = Math.hypot(f.x - opp.x, (f.y - opp.y) * 1.35);
        if (d <= 88) {
          ctx.fillStyle = 'rgba(10, 14, 26, 0.9)';
          ctx.fillRect(pos.x - 78, pos.y - 34, 156, 22);
          ctx.strokeStyle = '#ffe600';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(pos.x - 78, pos.y - 34, 156, 22);
          ctx.fillStyle = '#ffe600';
          ctx.font = 'bold 12px "Chakra Petch", sans-serif';
          ctx.fillText('PRESS G / K TO PIN!', pos.x, pos.y - 19);
        }
      }

      if (f.state === 'PINNED' || f.state === 'IN_SUBMISSION') {
        const bw = 148;
        const bh = 14;
        const bx = pos.x - bw / 2;
        const by = pos.y - 42;
        const prog = f.state === 'PINNED' ? f.kickOutProgress : (f.submissionEscape || 0);
        ctx.fillStyle = 'rgba(0,0,0,0.88)';
        ctx.fillRect(bx - 2, by - 2, bw + 4, bh + 4);
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(bx, by, bw, bh);
        ctx.fillStyle = f.state === 'PINNED' ? '#00e5ff' : '#ff2a85';
        ctx.fillRect(bx, by, (bw * prog) / 100, bh);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 12px "Chakra Petch", sans-serif';
        ctx.fillText(f.state === 'PINNED' ? 'MASH BUTTONS TO KICK OUT!' : 'MASH TO BREAK SUBMISSION!', pos.x, by - 8);
      }
      ctx.restore();
    }

    for (const ft of this.floatingTexts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.font = `900 ${Math.round(21 * ft.scale)}px "Chakra Petch", Impact, sans-serif`;
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#06080f';
      ctx.lineWidth = 5;
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    if (state.callout && state.callout.timer > 0 && state.callout.text) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, state.callout.timer * 2.5);
      ctx.textAlign = 'center';
      ctx.font = '900 46px "Chakra Petch", Impact, sans-serif';
      ctx.strokeStyle = 'rgba(0,0,0,0.9)';
      ctx.lineWidth = 8;
      ctx.strokeText(state.callout.text, LOGICAL_W / 2, 134);
      ctx.fillStyle = state.callout.color || '#ffe600';
      ctx.fillText(state.callout.text, LOGICAL_W / 2, 134);
      if (state.callout.subtext) {
        ctx.font = '700 18px "Chakra Petch", sans-serif';
        ctx.lineWidth = 4;
        ctx.strokeText(state.callout.subtext, LOGICAL_W / 2, 164);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(state.callout.subtext, LOGICAL_W / 2, 164);
      }
      ctx.restore();
    }

    if (state.flashAlpha > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${state.flashAlpha})`;
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
    }
  }

  animateCrowd(cheerSpeed) {
    const dummy = new THREE.Object3D();
    for (let i = 0; i < this.crowdData.length; i += 1) {
      const c = this.crowdData[i];
      const bob = Math.sin(this.time * cheerSpeed + c.phase) * (cheerSpeed > 6 ? 0.22 : 0.12);
      dummy.position.set(c.x, c.y + bob, c.z);
      dummy.updateMatrix();
      this.crowdBodies.setMatrixAt(i, dummy.matrix);

      dummy.position.set(c.x, c.y + 0.52 + bob, c.z);
      dummy.updateMatrix();
      this.crowdHeads.setMatrixAt(i, dummy.matrix);
    }
    this.crowdBodies.instanceMatrix.needsUpdate = true;
    this.crowdHeads.instanceMatrix.needsUpdate = true;
  }

  render(state) {
    const r0 = this.ensureFighterRig(0, state.fighters[0]);
    const r1 = this.ensureFighterRig(1, state.fighters[1]);

    if (state.entrance && state.entrance.active) {
      const ent = state.entrance;
      const eSlot = ent.slot;
      const p = clamp(ent.progress, 0, 1);
      const activeRig = eSlot === 0 ? r0 : r1;
      const waitingRig = eSlot === 0 ? r1 : r0;
      const activeFighter = state.fighters[eSlot];
      const waitingFighter = state.fighters[1 - eSlot];

      waitingRig.root.visible = eSlot === 1;
      if (eSlot === 1) {
        this.poseFighterRig(waitingRig, waitingFighter, activeFighter);
        this.smoothRigJoints(waitingRig, waitingFighter);
      }

      activeRig.root.visible = true;
      const targetPos = to3D(activeFighter.x, activeFighter.y, 0);
      let curX = 0;
      let curY = -1.05;
      let curZ = -16.8;

      if (p < 0.16) {
        // Stage arrival pose in front of Titantron!
        this.poseFighterRig(activeRig, { ...activeFighter, state: 'TAUNT', animTime: this.time, facing: 1 }, waitingFighter);
        activeRig.root.position.set(0, -1.05, -16.8);
        activeRig.root.rotation.y = -Math.PI / 2;
      } else if (p < 0.62) {
        // Walking down the 3D Entrance Ramp while crowd cheers!
        const tWalk = (p - 0.16) / 0.46;
        curZ = -16.8 + tWalk * 9.8; // -16.8 -> -7.0
        curY = -1.05 + tWalk * 1.05;
        this.poseFighterRig(activeRig, { ...activeFighter, state: 'MOVE', animTime: this.time, facing: 1 }, waitingFighter);
        this.smoothRigJoints(activeRig, { ...activeFighter, state: 'MOVE' });
        activeRig.root.position.set(0, curY, curZ);
        activeRig.root.rotation.y = -Math.PI / 2;
      } else if (p < 0.80) {
        // Stepping over the top ring rope into the ring!
        const tRing = (p - 0.62) / 0.18;
        curX = targetPos.x * tRing;
        curZ = -7.0 + (targetPos.z - (-7.0)) * tRing;
        curY = Math.sin(tRing * Math.PI) * 2.85;
        this.poseFighterRig(activeRig, { ...activeFighter, state: 'MOVE', animTime: this.time, facing: eSlot === 0 ? -1 : 1 }, waitingFighter);
        activeRig.root.position.set(curX, curY, curZ);
      } else {
        // Signature taunt in the ring with pyro blast!
        curX = targetPos.x;
        curY = 0;
        curZ = targetPos.z;
        this.poseFighterRig(activeRig, { ...activeFighter, state: 'TAUNT', facing: eSlot === 0 ? 1 : -1 }, waitingFighter);
        this.smoothRigJoints(activeRig, { ...activeFighter, state: 'TAUNT' });
        activeRig.root.position.set(curX, 0, curZ);
        activeRig.root.rotation.y = eSlot === 0 ? -0.35 : Math.PI + 0.35;
      }

      const col = activeFighter.pyroColor || activeFighter.primaryColor || '#00e5ff';
      this.spotCyan.color.set(col);
      this.spotPink.color.set(col);
      if (this.rampStripMat) this.rampStripMat.color.set(col);
      this.spotCyan.target.position.set(curX, 1.0, curZ);
      this.spotPink.target.position.set(curX, 1.0, curZ);

      this.animateCrowd(9.5);
      this.poseReferee(state.referee);
      if (this.time - this.lastTronUpdate >= 0.065 || this.lastTronUpdate === 0) {
        this.lastTronUpdate = this.time;
        this.updateTitantron(state);
      }

      const camTargetX = curX * 0.55 + 2.6;
      const camTargetY = 2.4 + (1 - p) * 0.9;
      const camTargetZ = curZ + 5.6;
      if (p < 0.04) {
        this.camera.position.set(camTargetX, camTargetY, camTargetZ);
      } else {
        this.camera.position.x += (camTargetX - this.camera.position.x) * 0.14;
        this.camera.position.y += (camTargetY - this.camera.position.y) * 0.14;
        this.camera.position.z += (camTargetZ - this.camera.position.z) * 0.14;
      }
      this.camera.lookAt(curX, 1.45, curZ);

      this.renderer.render(this.scene, this.camera);
      this.overlayCtx.clearRect(0, 0, LOGICAL_W, LOGICAL_H);
      return;
    }

    r0.root.visible = true;
    r1.root.visible = true;
    this.spotCyan.color.set('#00e5ff');
    this.spotPink.color.set('#ff2a85');
    if (this.rampStripMat) this.rampStripMat.color.set('#00e5ff');

    this.poseFighterRig(r0, state.fighters[0], state.fighters[1]);
    this.smoothRigJoints(r0, state.fighters[0]);
    this.poseFighterRig(r1, state.fighters[1], state.fighters[0]);
    this.smoothRigJoints(r1, state.fighters[1]);
    this.poseReferee(state.referee);

    const tFlex = Math.sin(this.time * 24) * state.ropes.topFlex * 0.7;
    const bFlex = Math.sin(this.time * 24) * state.ropes.bottomFlex * 0.7;
    const lFlex = Math.sin(this.time * 28) * state.ropes.leftFlex * 0.9;
    const rFlex = Math.sin(this.time * 28) * state.ropes.rightFlex * 0.9;
    for (let i = 0; i < 3; i += 1) {
      flexRope(this.ropes.top[i], tFlex, -1);
      flexRope(this.ropes.bottom[i], bFlex, 1);
      flexRope(this.ropes.left[i], lFlex, 1);
      flexRope(this.ropes.right[i], rFlex, -1);
    }

    const hypeMax = Math.max(state.fighters[0].hype, state.fighters[1].hype);
    const cheerSpeed = state.referee.count >= 2 || hypeMax >= 100 ? 9 : 3.2;
    this.animateCrowd(cheerSpeed);

    const sway = Math.sin(this.time * 0.85) * 4.5;
    this.spotCyan.target.position.set(-2 + sway, 0, 0);
    this.spotPink.target.position.set(2 - sway, 0, 0);
    this.coneCyan.rotation.z = -0.32 + sway * 0.03;
    this.conePink.rotation.z = 0.32 - sway * 0.03;

    if (this.time - this.lastTronUpdate >= 0.065 || this.lastTronUpdate === 0) {
      this.lastTronUpdate = this.time;
      this.updateTitantron(state);
    }

    // Dynamic Close-Up Broadcast Camera tracking both wrestlers!
    const p0 = to3D(state.fighters[0].x, state.fighters[0].y, state.fighters[0].z);
    const p1 = to3D(state.fighters[1].x, state.fighters[1].y, state.fighters[1].z);
    const midX = (p0.x + p1.x) * 0.5;
    const midZ = (p0.z + p1.z) * 0.5;
    const separation = Math.hypot(p0.x - p1.x, p0.z - p1.z);

    const zoom = state.cameraZoom || 1;
    const shakeX = (Math.random() - 0.5) * state.cameraShake * 0.045;
    const shakeY = (Math.random() - 0.5) * state.cameraShake * 0.045;

    // Pull back slightly only if wrestlers are far apart, stay close when brawling!
    const baseDist = clamp(8.2 + separation * 0.42, 8.6, 13.8) / zoom;
    const baseHeight = clamp(4.1 + separation * 0.18, 4.3, 6.8) / zoom;

    const targetCamX = midX * 0.68 + shakeX;
    const targetCamY = baseHeight + shakeY;
    const targetCamZ = midZ * 0.48 + baseDist;

    this.camera.position.x += (targetCamX - this.camera.position.x) * 0.14;
    this.camera.position.y += (targetCamY - this.camera.position.y) * 0.14;
    this.camera.position.z += (targetCamZ - this.camera.position.z) * 0.14;
    this.camera.lookAt(midX * 0.78, 1.55, midZ * 0.55);

    this.renderer.render(this.scene, this.camera);
    this.renderOverlay2D(state);
  }
}

export { buildCutoutCanvas, makePhotoPartTexture, buildWrestlerRig };
window.WrestlingRenderer3D = ArenaRenderer3D;
