// ================= BOBRUISK DRIVE - FIXED RENDERER =================

const THREE = window.THREE;
const fs = require('fs');
const path = require('path');

// --- Сцена ---
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(65, innerWidth / innerHeight, 0.1, 4000);
const renderer = new THREE.WebGLRenderer({
  antialias: false,
  powerPreference: 'high-performance'
});
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
document.getElementById('game').appendChild(renderer.domElement);

scene.background = new THREE.Color(0x070718);
scene.fog = new THREE.FogExp2(0x0a0a20, 0.0018);

// --- Свет ---
const hemi = new THREE.HemisphereLight(0x8899ff, 0x101020, 0.6);
scene.add(hemi);

const moon = new THREE.DirectionalLight(0xaaccff, 0.5);
moon.position.set(200, 400, 200);
scene.add(moon);

const ambient = new THREE.AmbientLight(0x223355, 0.4);
scene.add(ambient);

// --- Карта ---
let osmData = null;
const CENTER = { lat: 53.14, lon: 29.22 };
const SCALE = 111320;

function llToXZ(lat, lon) {
  const x = (lon - CENTER.lon) * SCALE * Math.cos(CENTER.lat * Math.PI / 180);
  const z = -(lat - CENTER.lat) * SCALE;
  return [x, z];
}

function loadMap() {
  const file = path.join(process.cwd(), 'bobruisk.osm.json');

  if (!fs.existsSync(file)) {
    document.getElementById('loading').textContent =
      'ОШИБКА: файл bobruisk.osm.json не найден в ' + process.cwd();
    console.error('Не найден файл карты:', file);
    return;
  }

  console.log('Чтение карты:', file);
  const raw = fs.readFileSync(file, 'utf8');
  osmData = JSON.parse(raw);
  console.log('Объектов OSM:', osmData.elements.length);

  buildCity(osmData);

  document.getElementById('loading').style.display = 'none';
  console.log('Карта загружена.');
}

function buildCity(data) {
  const roadMat = new THREE.MeshBasicMaterial({ color: 0x1a1a25 });
  const bldMat = new THREE.MeshLambertMaterial({ color: 0x2a2a3a });
  const waterMat = new THREE.MeshLambertMaterial({ color: 0x0a1a3a });

  let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
  let buildings = 0, roads = 0, waters = 0;

  for (const el of data.elements) {
    if (el.type !== 'way' || !el.geometry || el.geometry.length < 2) continue;

    const tags = el.tags || {};
    const pts = [];

    for (const g of el.geometry) {
      if (typeof g.lat !== 'number' || typeof g.lon !== 'number') continue;
      const [x, z] = llToXZ(g.lat, g.lon);
      pts.push([x, z]);
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }

    if (pts.length < 2) continue;

    // --- Здания ---
    if (tags.building) {
      try {
        const shape = new THREE.Shape();
        shape.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) {
          shape.lineTo(pts[i][0], pts[i][1]);
        }
        shape.closePath();

        const levels = parseInt(tags['building:levels'] || '5', 10);
        const height = Math.max(levels * 3, 6);

        const geo = new THREE.ExtrudeGeometry(shape, {
          depth: height,
          bevelEnabled: false
        });
        geo.rotateX(-Math.PI / 2);

        const mesh = new THREE.Mesh(geo, bldMat);
        mesh.position.y = 0;
        scene.add(mesh);
        buildings++;
      } catch (e) {
        // Пропускаем кривые контуры
      }
      continue;
    }

    // --- Дороги ---
    if (tags.highway) {
      try {
        const curvePts = pts.map(([x, z]) => new THREE.Vector3(x, 0.05, z));
        const curve = new THREE.CatmullRomCurve3(curvePts);
        const g = new THREE.TubeGeometry(curve, Math.min(curvePts.length * 2, 40), 5, 4, false);
        const road = new THREE.Mesh(g, roadMat);
        road.position.y = -5;
        scene.add(road);
        roads++;
      } catch (e) {
        // Пропускаем
      }
      continue;
    }

    // --- Вода ---
    if (tags.natural === 'water' || tags.waterway) {
      try {
        const shape = new THREE.Shape();
        shape.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) {
          shape.lineTo(pts[i][0], pts[i][1]);
        }
        shape.closePath();

        const geo = new THREE.ShapeGeometry(shape);
        geo.rotateX(-Math.PI / 2);

        const mesh = new THREE.Mesh(geo, waterMat);
        mesh.position.y = 0.1;
        scene.add(mesh);
        waters++;
      } catch (e) {
        // Пропускаем
      }
    }
  }

  console.log(`Построено: зданий=${buildings}, дорог=${roads}, водоёмов=${waters}`);
  console.log(`Границы карты: X[${Math.round(minX)},${Math.round(maxX)}] Z[${Math.round(minZ)},${Math.round(maxZ)}]`);

  addStreetLamps();
}

function addStreetLamps() {
  const lampGeo = new THREE.SphereGeometry(0.6, 6, 6);
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xffffcc });
  const count = 200;
  const inst = new THREE.InstancedMesh(lampGeo, lampMat, count);
  const dummy = new THREE.Object3D();

  for (let i = 0; i < count; i++) {
    dummy.position.set((Math.random() - 0.5) * 800, 8, (Math.random() - 0.5) * 800);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
  }
  scene.add(inst);
}

// ================= ТРАКТОР =================
const tractor = new THREE.Group();

const bodyMat = new THREE.MeshLambertMaterial({ color: 0x1e5fd0 });
const body = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.2, 3.6), bodyMat);
body.position.y = 1.6;
tractor.add(body);

const cabMat = new THREE.MeshLambertMaterial({ color: 0x164a9e });
const cab = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.6, 1.8), cabMat);
cab.position.set(0, 2.7, -0.4);
tractor.add(cab);

const glassMat = new THREE.MeshBasicMaterial({ color: 0x0a1a2a, transparent: true, opacity: 0.6 });
const glass = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.3, 1.5), glassMat);
glass.position.set(0, 2.75, -0.4);
tractor.add(glass);

const wheelGeo = new THREE.CylinderGeometry(0.75, 0.75, 0.55, 12);
wheelGeo.rotateZ(Math.PI / 2);
const wheelMat = new THREE.MeshLambertMaterial({ color: 0x0a0a0a });

const wheels = [];
[[-1.2, 0.75, 1.2], [1.2, 0.75, 1.2], [-1.2, 0.75, -1.2], [1.2, 0.75, -1.2]].forEach(([x, y, z]) => {
  const w = new THREE.Mesh(wheelGeo, wheelMat);
  w.position.set(x, y, z);
  tractor.add(w);
  wheels.push(w);
});

const blade = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.9, 0.3), bodyMat);
blade.position.set(0, 0.9, 2.3);
tractor.add(blade);

const label = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.18, 0.05), new THREE.MeshBasicMaterial({ color: 0xffffff }));
label.position.set(0, 1.2, 2.45);
tractor.add(label);

const beam = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.12, 0.15), new THREE.MeshBasicMaterial({ color: 0xffffcc }));
beam.position.set(0, 3.6, 0.5);
tractor.add(beam);

const headMat = new THREE.MeshBasicMaterial({ color: 0xffffee });
const headL = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 8), headMat);
headL.position.set(-0.8, 1.8, 1.85);
tractor.add(headL);

const headR = headL.clone();
headR.position.x = 0.8;
tractor.add(headR);

const tailMat = new THREE.MeshBasicMaterial({ color: 0xff2222 });
const tailL = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 6), tailMat);
tailL.position.set(-0.9, 1.6, -1.9);
tractor.add(tailL);

const tailR = tailL.clone();
tailR.position.x = 0.9;
tractor.add(tailR);

scene.add(tractor);

// ================= ФИЗИКА =================
const vehicle = {
  pos: new THREE.Vector3(0, 0, 0),
  rot: 0,
  speed: 0,
  maxSpeed: 25,
  accel: 8,
  turnSpeed: 1.6
};
tractor.position.copy(vehicle.pos);

const keys = {};
let onFoot = false;
let camMode = 0;
let menuOpen = false;
let weather = 'snow';
let isNight = true;
let qualityAuto = true;
let currentPR = Math.min(devicePixelRatio, 1.5);

window.addEventListener('keydown', e => {
  keys[e.code] = true;
  if (e.code === 'KeyE' || e.code === 'KeyT') toggleWeather();
  if (e.code === 'KeyN') toggleTime();
  if (e.code === 'KeyV') cycleCamera();
  if (e.code === 'KeyF' || e.code === 'Enter') toggleMode();
  if (e.code === 'Escape') toggleMenu();
});
window.addEventListener('keyup', e => { keys[e.code] = false; });

function cycleCamera() { camMode = (camMode + 1) % 2; }

const camTarget = new THREE.Vector3();

function updateCamera() {
  const speedFactor = Math.min(Math.abs(vehicle.speed) / vehicle.maxSpeed, 1);

  if (camMode === 0) {
    const back = 9 + speedFactor * 3;
    const up = 4.5;
    const offset = new THREE.Vector3(0, up, back);
    offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), vehicle.rot);
    const desired = vehicle.pos.clone().add(offset);
    camera.position.lerp(desired, 0.12);
    camTarget.set(vehicle.pos.x, vehicle.pos.y + 2.5, vehicle.pos.z);
    camera.lookAt(camTarget);
  } else {
    const offset = new THREE.Vector3(0, 2.9, -0.2);
    offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), vehicle.rot);
    camera.position.copy(vehicle.pos.clone().add(offset));
    const look = new THREE.Vector3(0, 2.6, 8);
    look.applyAxisAngle(new THREE.Vector3(0, 1, 0), vehicle.rot);
    camera.lookAt(vehicle.pos.clone().add(look));
  }
}

function updateVehicle(dt) {
  const forward = keys.KeyW || keys.ArrowUp;
  const back = keys.KeyS || keys.ArrowDown;
  const left = keys.KeyA || keys.ArrowLeft;
  const right = keys.KeyD || keys.ArrowRight;
  const hb = keys.Space;

  if (forward) vehicle.speed += vehicle.accel * dt;
  else if (back) vehicle.speed -= vehicle.accel * dt;
  else vehicle.speed *= 0.98;

  if (hb) vehicle.speed *= 0.90;

  vehicle.speed = Math.max(-vehicle.maxSpeed * 0.4, Math.min(vehicle.maxSpeed, vehicle.speed));

  if (Math.abs(vehicle.speed) > 0.5) {
    const dir = vehicle.speed > 0 ? 1 : -1;
    if (left) vehicle.rot += vehicle.turnSpeed * dt * dir;
    if (right) vehicle.rot -= vehicle.turnSpeed * dt * dir;
  }

  vehicle.pos.x += Math.sin(vehicle.rot) * vehicle.speed * dt;
  vehicle.pos.z += Math.cos(vehicle.rot) * vehicle.speed * dt;

  tractor.position.copy(vehicle.pos);
  tractor.rotation.y = vehicle.rot;

  const wheelRot = vehicle.speed * dt * 2;
  wheels.forEach(w => { w.rotation.x += wheelRot; });

  document.getElementById('speedVal').textContent = Math.round(Math.abs(vehicle.speed) * 3.6);
}

// ================= ПЕШЕХОД =================
const player = { pos: new THREE.Vector3(0, 0, 0), rot: 0 };
const playerMesh = new THREE.Group();

const torso = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.9, 0.3), new THREE.MeshLambertMaterial({ color: 0x333344 }));
torso.position.y = 1.0;
playerMesh.add(torso);

const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), new THREE.MeshLambertMaterial({ color: 0xffccaa }));
head.position.y = 1.65;
playerMesh.add(head);

const legMat = new THREE.MeshLambertMaterial({ color: 0x111122 });
const legL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.7, 0.18), legMat);
legL.position.set(-0.15, 0.35, 0);
playerMesh.add(legL);

const legR = legL.clone();
legR.position.x = 0.15;
playerMesh.add(legR);

playerMesh.visible = false;
scene.add(playerMesh);

function toggleMode() {
  if (!onFoot) {
    onFoot = true;
    player.pos.copy(vehicle.pos);
    const side = new THREE.Vector3(2, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), vehicle.rot);
    player.pos.add(side);
    player.rot = vehicle.rot;
    vehicle.speed = 0;
    tractor.visible = false;
    playerMesh.visible = true;
  } else {
    const dist = player.pos.distanceTo(vehicle.pos);
    if (dist < 8) {
      onFoot = false;
      tractor.visible = true;
      playerMesh.visible = false;
    }
  }
}

function updatePlayer(dt) {
  const fwd = keys.KeyW || keys.ArrowUp;
  const back = keys.KeyS || keys.ArrowDown;
  const left = keys.KeyA || keys.ArrowLeft;
  const right = keys.KeyD || keys.ArrowRight;
  const run = keys.ShiftLeft || keys.ShiftRight;
  const spd = run ? 7 : 3.5;

  if (fwd) {
    player.pos.x += Math.sin(player.rot) * spd * dt;
    player.pos.z += Math.cos(player.rot) * spd * dt;
  }
  if (back) {
    player.pos.x -= Math.sin(player.rot) * spd * dt;
    player.pos.z -= Math.cos(player.rot) * spd * dt;
  }
  if (left) player.rot += 2.5 * dt;
  if (right) player.rot -= 2.5 * dt;

  playerMesh.position.copy(player.pos);
  playerMesh.rotation.y = player.rot;

  const off = new THREE.Vector3(0, 2.2, -4);
  off.applyAxisAngle(new THREE.Vector3(0, 1, 0), player.rot);
  camera.position.lerp(player.pos.clone().add(off), 0.15);
  camera.lookAt(player.pos.x, player.pos.y + 1.5, player.pos.z);
}

// ================= ПОГОДА =================
const WEATHERS = ['snow', 'rain', 'fog', 'clear'];
const WEATHER_NAMES = { snow: 'снег', rain: 'дождь', fog: 'туман', clear: 'ясно' };

let particles = null;

function createParticles(type) {
  if (particles) {
    scene.remove(particles);
    particles.geometry.dispose();
    particles.material.dispose();
    particles = null;
  }
  if (type === 'clear' || type === 'fog') return;

  const count = type === 'snow' ? 1500 : 2000;
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 120;
    pos[i * 3 + 1] = Math.random() * 60;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 120;
  }

  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));

  const mat = new THREE.PointsMaterial({
    color: type === 'snow' ? 0xffffff : 0x8899ff,
    size: type === 'snow' ? 0.35 : 0.15,
    transparent: true,
    opacity: type === 'snow' ? 0.9 : 0.6
  });

  particles = new THREE.Points(geo, mat);
  scene.add(particles);
}

function updateParticles(dt) {
  if (!particles) return;
  const arr = particles.geometry.attributes.position.array;
  const fall = weather === 'snow' ? 3 : 14;

  for (let i = 0; i < arr.length; i += 3) {
    arr[i + 1] -= fall * dt;
    if (arr[i + 1] < 0) {
      arr[i + 1] = 60;
      arr[i] = camera.position.x + (Math.random() - 0.5) * 120;
      arr[i + 2] = camera.position.z + (Math.random() - 0.5) * 120;
    }
  }
  particles.geometry.attributes.position.needsUpdate = true;
}

function applyWeather() {
  createParticles(weather);

  const hint = document.getElementById('weatherHint');
  hint.innerHTML =
    'Погода: ' + WEATHER_NAMES[weather] +
    '<br><span style="font-size:13px;opacity:.8">T — сменить · N — день/ночь</span>';

  if (weather === 'fog') {
    scene.fog = new THREE.FogExp2(0x223344, 0.012);
  } else {
    scene.fog = new THREE.FogExp2(isNight ? 0x0a0a20 : 0x99aabb, isNight ? 0.0018 : 0.001);
  }
}

function toggleWeather() {
  weather = WEATHERS[(WEATHERS.indexOf(weather) + 1) % WEATHERS.length];
  applyWeather();
}

function toggleTime() {
  isNight = !isNight;
  if (isNight) {
    scene.background.setHex(0x070718);
    hemi.intensity = 0.6;
    moon.intensity = 0.5;
    ambient.intensity = 0.4;
  } else {
    scene.background.setHex(0x88aacc);
    hemi.intensity = 1.2;
    moon.intensity = 0.9;
    ambient.intensity = 0.7;
  }
  applyWeather();
}

// ================= МИНИКАРТА =================
const miniCanvas = document.getElementById('minimap');
const miniCtx = miniCanvas.getContext('2d');

function drawMinimap() {
  const w = miniCanvas.width;
  const h = miniCanvas.height;

  miniCtx.fillStyle = 'rgba(10,20,50,0.85)';
  miniCtx.fillRect(0, 0, w, h);

  const cx = onFoot ? player.pos.x : vehicle.pos.x;
  const cz = onFoot ? player.pos.z : vehicle.pos.z;
  const range = 400;

  if (osmData && osmData.elements) {
    miniCtx.strokeStyle = 'rgba(180,200,255,0.55)';
    miniCtx.lineWidth = 1.5;
    let drawn = 0;

    for (const el of osmData.elements) {
      if (el.type !== 'way' || !el.geometry || !el.tags) continue;
      if (!el.tags.highway && !el.tags.building) continue;
      if (drawn > 600) break;

      let first = true;
      miniCtx.beginPath();

      for (const g of el.geometry) {
        if (typeof g.lat !== 'number' || typeof g.lon !== 'number') continue;
        const [x, z] = llToXZ(g.lat, g.lon);
        const dx = x - cx;
        const dz = z - cz;

        if (Math.abs(dx) > range || Math.abs(dz) > range) {
          first = true;
          continue;
        }

        const px = w / 2 + dx / range * (w / 2);
        const py = h / 2 + dz / range * (h / 2);

        if (first) { miniCtx.moveTo(px, py); first = false; }
        else miniCtx.lineTo(px, py);
      }
      miniCtx.stroke();
      drawn++;
    }
  }

  miniCtx.save();
  miniCtx.translate(w / 2, h / 2);
  miniCtx.rotate(-(onFoot ? player.rot : vehicle.rot));
  miniCtx.fillStyle = '#ffffff';
  miniCtx.beginPath();
  miniCtx.moveTo(0, -10);
  miniCtx.lineTo(6, 8);
  miniCtx.lineTo(-6, 8);
  miniCtx.closePath();
  miniCtx.fill();
  miniCtx.restore();
}

// ================= НАЗВАНИЕ УЛИЦЫ =================
function updateStreetName() {
  const x = onFoot ? player.pos.x : vehicle.pos.x;
  const z = onFoot ? player.pos.z : vehicle.pos.z;
  const nameEl = document.getElementById('streetName');
  const subEl = document.getElementById('streetSub');
  const dist = Math.hypot(x, z);

  if (dist < 150) {
    nameEl.textContent = 'Бобруйск';
    subEl.textContent = 'центр · площадь Ленина';
  } else if (x < -300) {
    nameEl.textContent = 'Западный район';
    subEl.textContent = 'ул. Орджоникидзе';
  } else if (x > 300) {
    nameEl.textContent = 'Киселевичи';
    subEl.textContent = 'ул. Минская';
  } else if (z > 300) {
    nameEl.textContent = 'Березина';
    subEl.textContent = 'набережная';
  } else if (z < -300) {
    nameEl.textContent = 'Западный';
    subEl.textContent = 'ул. Гагарина';
  } else {
    nameEl.textContent = 'Бобруйск';
    subEl.textContent = 'ул. Социалистическая';
  }
}

// ================= МЕНЮ =================
function toggleMenu() {
  menuOpen = !menuOpen;
  document.getElementById('menu').style.display = menuOpen ? 'flex' : 'none';
}

document.getElementById('btnResume').onclick = toggleMenu;
document.getElementById('btnWeather').onclick = () => toggleWeather();
document.getElementById('btnTime').onclick = () => toggleTime();

document.getElementById('btnQuality').onclick = (e) => {
  qualityAuto = !qualityAuto;
  e.target.textContent = 'Качество: ' + (qualityAuto ? 'Авто' : 'Низкое');
  currentPR = qualityAuto ? Math.min(devicePixelRatio, 1.5) : 0.75;
  renderer.setPixelRatio(currentPR);
};

// ================= АВТО-КАЧЕСТВО =================
let fpsFrames = 0;
let fpsTime = 0;

function autoQuality(dt) {
  if (!qualityAuto) return;
  fpsFrames++;
  fpsTime += dt;

  if (fpsTime >= 1) {
    const fps = fpsFrames / fpsTime;

    if (fps < 28 && currentPR > 0.6) {
      currentPR -= 0.15;
      renderer.setPixelRatio(currentPR);
    } else if (fps > 55 && currentPR < Math.min(devicePixelRatio, 1.5)) {
      currentPR += 0.1;
      renderer.setPixelRatio(Math.min(currentPR, Math.min(devicePixelRatio, 1.5)));
    }

    fpsFrames = 0;
    fpsTime = 0;
  }
}

// ================= ИГРОВОЙ ЦИКЛ =================
let last = performance.now();

function animate() {
  requestAnimationFrame(animate);

  const now = performance.now();
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;

  if (!menuOpen) {
    if (onFoot) updatePlayer(dt);
    else updateVehicle(dt);
  }

  updateCamera();
  updateParticles(dt);
  drawMinimap();
  updateStreetName();
  autoQuality(dt);

  renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// ================= СТАРТ =================
loadMap();
applyWeather();
animate(); 
