// Ring Runner Flight Simulator - Main Game Script
const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');

// Query params for screenshot modes and seed
const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');
const seedVal = Number(params.get('seed') || 1);

// Pseudo-random generator using seed
function seededRandom(s) {
  let x = Math.sin(s++) * 10000;
  return x - Math.floor(x);
}
let currentSeed = seedVal;
function rand() {
  currentSeed = (currentSeed * 9301 + 49297) % 233280;
  return currentSeed / 233280;
}

// Game states: 'start', 'playing', 'paused', 'gameover', 'victory'
let gameState = 'start';
if (shotMode === 'start') gameState = 'start';
else if (shotMode === 'play') gameState = 'playing';
else if (shotMode === 'end') gameState = 'gameover';

// Audio Context for WebAudio sound
let audioCtx = null;
let engineOsc = null;
let engineGain = null;

function initAudio() {
  if (audioCtx) return;
  try {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    engineOsc = audioCtx.createOscillator();
    engineGain = audioCtx.createGain();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.setValueAtTime(60, audioCtx.currentTime);
    engineGain.gain.setValueAtTime(0.05, audioCtx.currentTime);
    engineOsc.connect(engineGain);
    engineGain.connect(audioCtx.destination);
    engineOsc.start();
  } catch (e) {
    console.log('WebAudio not allowed yet', e);
  }
}

function playSound(type) {
  if (!audioCtx) return;
  try {
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);

    if (type === 'ring') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.2);
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.linearRampToValueAtTime(0.01, now + 0.3);
      osc.start(now);
      osc.stop(now + 0.3);
    } else if (type === 'crash') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(120, now);
      osc.frequency.linearRampToValueAtTime(30, now + 0.5);
      gain.gain.setValueAtTime(0.3, now);
      gain.gain.linearRampToValueAtTime(0.01, now + 0.5);
      osc.start(now);
      osc.stop(now + 0.5);
    } else if (type === 'land') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(200, now);
      osc.frequency.linearRampToValueAtTime(400, now + 0.4);
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.linearRampToValueAtTime(0.01, now + 0.4);
      osc.start(now);
      osc.stop(now + 0.4);
    }
  } catch (e) {}
}

// Aircraft State
const plane = {
  x: 0,
  y: 300,
  z: 0,
  speed: 120,
  maxSpeed: 250,
  minSpeed: 60,
  pitch: 0, // radians
  roll: 0,  // radians
  yaw: 0,   // radians
  boost: 100,
  score: 0,
  alive: true,
  landed: false
};

// Input state
const keys = {};
const mouse = { x: 0, y: 0, active: false };

window.addEventListener('keydown', e => {
  keys[e.code] = true;
  if (e.code === 'Space') {
    initAudio();
  }
  if (e.code === 'Escape' && gameState === 'playing') {
    gameState = 'paused';
    showOverlay('PAUSED', 'Game is paused. Press Resume to continue.', 'RESUME');
  }
});

window.addEventListener('keyup', e => {
  keys[e.code] = false;
});

window.addEventListener('mousemove', e => {
  mouse.x = (e.clientX - window.innerWidth / 2) / (window.innerWidth / 2);
  mouse.y = (e.clientY - window.innerHeight / 2) / (window.innerHeight / 2);
  mouse.active = true;
});

// Rings and Runway
let rings = [];
let runway = { x: 0, z: 2500, width: 200, length: 1000 };

function resetGame() {
  currentSeed = seedVal;
  plane.x = 0;
  plane.y = 300;
  plane.z = 0;
  plane.speed = 120;
  plane.pitch = 0;
  plane.roll = 0;
  plane.yaw = 0;
  plane.boost = 100;
  plane.score = 0;
  plane.alive = true;
  plane.landed = false;

  rings = [];
  let ringZ = 400;
  for (let i = 0; i < 15; i++) {
    ringZ += 350;
    rings.push({
      x: (rand() - 0.5) * 600,
      y: 200 + rand() * 250,
      z: ringZ,
      radius: 70,
      passed: false
    });
  }
  runway.z = ringZ + 600;
  runway.x = rings[rings.length - 1].x;
}

resetGame();

// If shot mode is play or end, adjust state for nice screenshot
if (shotMode === 'play') {
  plane.z = 800;
  plane.y = 280;
  plane.speed = 160;
  plane.score = 350;
} else if (shotMode === 'end') {
  plane.score = 850;
  plane.landed = true;
  gameState = 'gameover';
}

// UI Elements
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlayDesc = document.getElementById('overlay-desc');
const startBtn = document.getElementById('start-btn');
const hudAlt = document.getElementById('hud-alt');
const hudSpd = document.getElementById('hud-spd');
const hudHdg = document.getElementById('hud-hdg');
const hudScore = document.getElementById('hud-score');
const hudBoost = document.getElementById('hud-boost');
const hudMsg = document.getElementById('hud-msg');

function showOverlay(title, desc, btnText) {
  overlayTitle.textContent = title;
  overlayDesc.textContent = desc;
  startBtn.textContent = btnText;
  overlay.classList.remove('hidden');
}

function hideOverlay() {
  overlay.classList.add('hidden');
}

startBtn.addEventListener('click', () => {
  initAudio();
  if (gameState === 'start' || gameState === 'gameover' || gameState === 'victory') {
    resetGame();
    gameState = 'playing';
    hideOverlay();
  } else if (gameState === 'paused') {
    gameState = 'playing';
    hideOverlay();
  }
});

if (shotMode === 'start') {
  showOverlay('RING RUNNER', 'Navigate your aircraft through glowing target rings across dynamic terrain and land safely on the runway!', 'ENGAGE FLIGHT');
} else if (shotMode === 'play') {
  hideOverlay();
} else if (shotMode === 'end') {
  showOverlay('MISSION COMPLETE', `Final Score: ${plane.score}. Excellent flying and smooth touchdown on the runway!`, 'FLY AGAIN');
}

// Resize canvas
function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

// Game Loop
let lastTime = performance.now();

function update(dt) {
  if (gameState !== 'playing') return;

  // Boost handling
  let throttle = plane.speed;
  let isBoosting = false;
  if ((keys['Space'] || keys['ShiftLeft']) && plane.boost > 0) {
    isBoosting = true;
    plane.boost = Math.max(0, plane.boost - dt * 25);
    plane.speed = Math.min(plane.maxSpeed, plane.speed + dt * 60);
  } else {
    plane.boost = Math.min(100, plane.boost + dt * 15);
    plane.speed = Math.max(plane.minSpeed, plane.speed - dt * 20);
  }

  // Steering controls
  let turnRate = 1.2;
  let pitchRate = 1.0;

  if (keys['ArrowLeft'] || keys['KeyA']) {
    plane.roll -= turnRate * dt;
    plane.yaw -= turnRate * 0.8 * dt;
  } else if (keys['ArrowRight'] || keys['KeyD']) {
    plane.roll += turnRate * dt;
    plane.yaw += turnRate * 0.8 * dt;
  } else {
    plane.roll *= 0.92; // auto level roll
  }

  if (keys['ArrowUp'] || keys['KeyW']) {
    plane.pitch -= pitchRate * dt;
  } else if (keys['ArrowDown'] || keys['KeyS']) {
    plane.pitch += pitchRate * dt;
  } else {
    plane.pitch *= 0.95;
  }

  // Mouse steering support
  if (mouse.active) {
    plane.roll += mouse.x * 1.5 * dt;
    plane.pitch += mouse.y * 1.5 * dt;
  }

  plane.pitch = Math.max(-1.2, Math.min(1.2, plane.pitch));
  plane.roll = Math.max(-1.5, Math.min(1.5, plane.roll));

  // Move plane forward based on orientation
  let forwardX = Math.sin(plane.yaw) * Math.cos(plane.pitch);
  let forwardY = -Math.sin(plane.pitch);
  let forwardZ = Math.cos(plane.yaw) * Math.cos(plane.pitch);

  let speedFactor = plane.speed * dt * 3.5;
  plane.x += forwardX * speedFactor + plane.roll * speedFactor * 0.5;
  plane.y += forwardY * speedFactor;
  plane.z += forwardZ * speedFactor;

  // Ground collision check
  let groundHeight = getTerrainHeight(plane.x, plane.z);
  if (plane.y < groundHeight + 5) {
    // Check if landing on runway
    let distToRunwayZ = Math.abs(plane.z - runway.z);
    let distToRunwayX = Math.abs(plane.x - runway.x);
    if (distToRunwayZ < runway.length / 2 && distToRunwayX < runway.width / 2 && Math.abs(plane.pitch) < 0.3 && Math.abs(plane.roll) < 0.3 && plane.speed < 150) {
      plane.landed = true;
      plane.score += 500;
      playSound('land');
      gameState = 'victory';
      showOverlay('SUCCESSFUL LANDING!', `Score: ${plane.score}\nSmooth touchdown on the runway!`, 'PLAY AGAIN');
    } else {
      plane.alive = false;
      playSound('crash');
      gameState = 'gameover';
      showOverlay('CRASHED', `Score: ${plane.score}\nYou impacted terrain or missed the runway.`, 'TRY AGAIN');
    }
  }

  // Ring collection check
  for (let ring of rings) {
    if (!ring.passed && plane.z > ring.z) {
      ring.passed = true;
      let dx = plane.x - ring.x;
      let dy = plane.y - ring.y;
      let dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < ring.radius + 20) {
        plane.score += 100;
        playSound('ring');
        hudMsg.textContent = 'TARGET RING ACQUIRED! +100 PTS';
        setTimeout(() => { hudMsg.textContent = 'FLY THROUGH RINGS & LAND ON RUNWAY'; }, 2000);
      } else {
        plane.score = Math.max(0, plane.score - 20);
        hudMsg.textContent = 'MISSED RING!';
        setTimeout(() => { hudMsg.textContent = 'FLY THROUGH RINGS & LAND ON RUNWAY'; }, 2000);
      }
    }
  }

  // Update engine sound pitch
  if (engineOsc && audioCtx) {
    engineOsc.frequency.setValueAtTime(40 + plane.speed * 0.4, audioCtx.currentTime);
  }

  // Update HUD
  hudAlt.textContent = Math.max(0, Math.round(plane.y * 3.28)) + ' ft';
  hudSpd.textContent = Math.round(plane.speed) + ' kts';
  let hdgDeg = Math.round((plane.yaw * 180 / Math.PI) % 360);
  if (hdgDeg < 0) hdgDeg += 360;
  hudHdg.textContent = String(hdgDeg).padStart(3, '0') + '°';
  hudScore.textContent = plane.score;
  hudBoost.textContent = Math.round(plane.boost) + '%';
}

function getTerrainHeight(x, z) {
  // Procedural hills
  return Math.sin(x * 0.002 + seedVal) * Math.cos(z * 0.002) * 120 + Math.sin(z * 0.0008) * 80;
}

// 3D Projection & Rendering
function render() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  let w = canvas.width;
  let h = canvas.height;

  // Sky gradient
  let skyGrad = ctx.createLinearGradient(0, 0, 0, h);
  skyGrad.addColorStop(0, '#050b1a');
  skyGrad.addColorStop(0.5, '#102244');
  skyGrad.addColorStop(1, '#224466');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, h);

  // Chase camera position behind and above plane
  let camDist = 120;
  let camX = plane.x - Math.sin(plane.yaw) * camDist;
  let camY = plane.y - Math.sin(plane.pitch) * camDist - 40;
  let camZ = plane.z - Math.cos(plane.yaw) * camDist;

  // Projection helper function
  function project(x, y, z) {
    let dx = x - camX;
    let dy = y - camY;
    let dz = z - camZ;

    // Rotate around camera yaw/pitch
    let cosY = Math.cos(-plane.yaw);
    let sinY = Math.sin(-plane.yaw);
    let x1 = dx * cosY - dz * sinY;
    let z1 = dx * sinY + dz * cosY;
    let y1 = dy;

    if (z1 < 1) z1 = 1;
    let fov = w * 0.8;
    let px = w / 2 + (x1 / z1) * fov;
    let py = h / 2 + (y1 / z1) * fov;
    return { x: px, y: py, scale: fov / z1, visible: z1 > 0 };
  }

  // Draw Horizon / Terrain Grid / Mountains
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.rotate(-plane.roll);
  ctx.translate(-w / 2, -h / 2);

  // Terrain grid / horizon
  let horizonY = h / 2 + plane.pitch * 300;
  ctx.fillStyle = '#0a1a10';
  ctx.fillRect(0, horizonY, w, h - horizonY);

  // Render terrain grid lines
  ctx.strokeStyle = '#00ffcc22';
  ctx.lineWidth = 1;
  let startGridZ = Math.floor(plane.z / 100) * 100;
  for (let gz = startGridZ; gz < startGridZ + 3000; gz += 150) {
    let p1 = project(-1000, getTerrainHeight(-1000, gz), gz);
    let p2 = project(1000, getTerrainHeight(1000, gz), gz);
    if (p1.visible && p2.visible) {
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
    }
  }

  // Render Runway
  let rz1 = runway.z - runway.length / 2;
  let rz2 = runway.z + runway.length / 2;
  if (rz2 > plane.z - 200 && rz1 < plane.z + 4000) {
    let rp1 = project(runway.x - runway.width / 2, getTerrainHeight(runway.x, rz1), rz1);
    let rp2 = project(runway.x + runway.width / 2, getTerrainHeight(runway.x, rz1), rz1);
    let rp3 = project(runway.x + runway.width / 2, getTerrainHeight(runway.x, rz2), rz2);
    let rp4 = project(runway.x - runway.width / 2, getTerrainHeight(runway.x, rz2), rz2);

    if (rp1.visible || rp3.visible) {
      ctx.fillStyle = '#222831';
      ctx.beginPath();
      ctx.moveTo(rp1.x, rp1.y);
      ctx.lineTo(rp2.x, rp2.y);
      ctx.lineTo(rp3.x, rp3.y);
      ctx.lineTo(rp4.x, rp4.y);
      ctx.closePath();
      ctx.fill();

      // Runway centerline lights
      ctx.strokeStyle = '#ffff00';
      ctx.lineWidth = 3;
      ctx.beginPath();
      let rCenter1 = project(runway.x, getTerrainHeight(runway.x, rz1), rz1);
      let rCenter2 = project(runway.x, getTerrainHeight(runway.x, rz2), rz2);
      ctx.moveTo(rCenter1.x, rCenter1.y);
      ctx.lineTo(rCenter2.x, rCenter2.y);
      ctx.stroke();
    }
  }

  // Render Rings
  for (let ring of rings) {
    if (ring.z > plane.z - 100 && ring.z < plane.z + 4000) {
      let rp = project(ring.x, ring.y, ring.z);
      if (rp.visible) {
        let rRadius = ring.radius * rp.scale;
        ctx.strokeStyle = ring.passed ? '#005544' : '#00ffcc';
        ctx.lineWidth = Math.max(2, 6 * rp.scale);
        ctx.shadowColor = ring.passed ? '#000' : '#00ffcc';
        ctx.shadowBlur = 15;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rRadius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.shadowBlur = 0;
      }
    }
  }

  ctx.restore();

  // Render Aircraft (Chase View - in center of screen)
  ctx.save();
  ctx.translate(w / 2, h / 2 + 30);
  ctx.rotate(plane.roll);

  // Fuselage
  ctx.fillStyle = '#c0d0e0';
  ctx.strokeStyle = '#00ffcc';
  ctx.lineWidth = 2;

  ctx.beginPath();
  ctx.moveTo(0, -40);
  ctx.lineTo(12, 20);
  ctx.lineTo(0, 35);
  ctx.lineTo(-12, 20);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Wings
  ctx.beginPath();
  ctx.moveTo(-50, 5);
  ctx.lineTo(50, 5);
  ctx.lineTo(35, 25);
  ctx.lineTo(-35, 25);
  ctx.closePath();
  ctx.fillStyle = '#90a0b0';
  ctx.fill();
  ctx.stroke();

  // Tail fin
  ctx.beginPath();
  ctx.moveTo(0, 20);
  ctx.lineTo(0, 45);
  ctx.lineTo(-12, 40);
  ctx.closePath();
  ctx.fillStyle = '#00ffcc';
  ctx.fill();

  // Engine glow if boosting
  if ((keys['Space'] || keys['ShiftLeft']) && plane.boost > 0) {
    ctx.fillStyle = '#ff5500';
    ctx.beginPath();
    ctx.moveTo(-6, 35);
    ctx.lineTo(6, 35);
    ctx.lineTo(0, 55 + Math.random() * 10);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();

  // Author Revision: Render dynamic speed / atmospheric particles for enhanced immersion
  if (plane.speed > 150) {
    ctx.fillStyle = 'rgba(0, 255, 204, 0.4)';
    const t = performance.now();
    for (let i = 0; i < 8; i++) {
      let px = (Math.sin(t * 0.01 + i * 1.5) * 0.5 + 0.5) * w;
      let py = (Math.cos(t * 0.008 + i * 2.1) * 0.5 + 0.5) * h;
      ctx.fillRect(px, py, 2, 15);
    }
  }
}

// Main loop timing
function loop(timestamp) {
  let dt = (timestamp - lastTime) / 1000;
  if (dt > 0.1) dt = 0.1;
  lastTime = timestamp;

  update(dt);
  render();

  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
