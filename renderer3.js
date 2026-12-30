// ============ RENDERER PART 3: WEATHER + TIME + HUD + LOOP ============

// --- Погода ---
const WEATHERS = ['snow', 'rain', 'fog', 'clear'];
const WEATHER_NAMES = { snow:'снег', rain:'дождь', fog:'туман', clear:'ясно' };
let weather = 'snow';
let isNight = true;

// Частицы
let particles = null;
function createParticles(type) {
  if (particles) { scene.remove(particles); particles.geometry.dispose(); particles.material.dispose(); particles = null; }
  if (type === 'clear' || type === 'fog') return;
  const count = type === 'snow' ? 1500 : 2000;
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    pos[i*3]   = (Math.random()-0.5) * 120;
    pos[i*3+1] = Math.random() * 60;
    pos[i*3+2] = (Math.random()-0.5) * 120;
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
    arr[i+1] -= fall * dt;
    if (arr[i+1] < 0) {
      arr[i+1] = 60;
      arr[i]   = camera.position.x + (Math.random()-0.5)*120;
      arr[i+2] = camera.position.z + (Math.random()-0.5)*120;
    }
  }
  particles.geometry.attributes.position.needsUpdate = true;
}

function applyWeather() {
  createParticles(weather);
  const hint = document.getElementById('weatherHint');
  hint.innerHTML = 'Погода: ' + WEATHER_NAMES[weather] + '<br><span style="font-size:13px;opacity:.8">T — сменить · N — день/ночь</span>';
  if (weather === 'fog') scene.fog = new THREE.FogExp2(0x223344, 0.012);
  else scene.fog = new THREE.FogExp2(isNight ? 0x0a0a20 : 0x99aabb, isNight ? 0.0018 : 0.001);
}

function toggleWeather() {
  weather = WEATHERS[(WEATHERS.indexOf(weather) + 1) % WEATHERS.length];
  applyWeather();
}

function toggleTime() {
  isNight = !isNight;
  if (isNight) {
    scene.background.setHex(0x070718);
    hemi.intensity = 0.6; moon.intensity = 0.5; ambient.intensity = 0.4;
  } else {
    scene.background.setHex(0x88aacc);
    hemi.intensity = 1.2; moon.intensity = 0.9; ambient.intensity = 0.7;
  }
  applyWeather();
}

// --- Миникарта ---
const miniCanvas = document.getElementById('minimap');
const miniCtx = miniCanvas.getContext('2d');
function drawMinimap() {
  const w = miniCanvas.width, h = miniCanvas.height;
  miniCtx.fillStyle = 'rgba(10,20,50,0.85)';
  miniCtx.fillRect(0, 0, w, h);
  // Рисуем дороги (упрощённо — только если есть)
  if (osmData && osmData.elements) {
    miniCtx.strokeStyle = 'rgba(180,200,255,0.55)';
    miniCtx.lineWidth = 1.5;
    const range = 400; // метров вокруг игрока
    const cx = onFoot ? player.pos.x : vehicle.pos.x;
    const cz = onFoot ? player.pos.z : vehicle.pos.z;
    let drawn = 0;
    for (const el of osmData.elements) {
      if (el.type !== 'way' || !el.geometry || !el.tags) continue;
      if (!el.tags.highway && !el.tags.building) continue;
      if (drawn > 600) break;
      let first = true;
      miniCtx.beginPath();
      for (const g of el.geometry) {
        const [x, z] = llToXZ(g.lat, g.lon);
        const dx = x - cx, dz = z - cz;
        if (Math.abs(dx) > range || Math.abs(dz) > range) { first = true; continue; }
        const px = w/2 + dx / range * (w/2);
        const py = h/2 + dz / range * (h/2);
        if (first) { miniCtx.moveTo(px, py); first = false; }
        else miniCtx.lineTo(px, py);
      }
      miniCtx.stroke();
      drawn++;
    }
  }
  // Стрелка игрока
  miniCtx.save();
  miniCtx.translate(w/2, h/2);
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

// --- Название улицы ---
function updateStreetName() {
  // Простейшая эвристика: показываем направление/координаты как «улица»
  const x = onFoot ? player.pos.x : vehicle.pos.x;
  const z = onFoot ? player.pos.z : vehicle.pos.z;
  const nameEl = document.getElementById('streetName');
  const subEl  = document.getElementById('streetSub');
  // Если рядом с центром
  const dist = Math.hypot(x, z);
  if (dist < 150) { nameEl.textContent = 'Бобруйск'; subEl.textContent = 'центр · площадь Ленина'; }
  else if (x < -300) { nameEl.textContent = 'Западный район'; subEl.textContent = 'ул. Орджоникидзе'; }
  else if (x > 300)  { nameEl.textContent = 'Киселевичи'; subEl.textContent = 'ул. Минская'; }
  else if (z > 300)  { nameEl.textContent = 'Березина'; subEl.textContent = 'набережная'; }
  else if (z < -300) { nameEl.textContent = 'Западный'; subEl.textContent = 'ул. Гагарина'; }
  else { nameEl.textContent = 'Бобруйск'; subEl.textContent = 'ул. Социалистическая'; }
}

// --- Меню ---
let menuOpen = false;
function toggleMenu() {
  menuOpen = !menuOpen;
  document.getElementById('menu').style.display = menuOpen ? 'flex' : 'none';
}
document.getElementById('btnResume').onclick = toggleMenu;
document.getElementById('btnWeather').onclick = () => { toggleWeather(); };
document.getElementById('btnTime').onclick = () => { toggleTime(); };
let qualityAuto = true;
document.getElementById('btnQuality').onclick = (e) => {
  qualityAuto = !qualityAuto;
  e.target.textContent = 'Качество: ' + (qualityAuto ? 'Авто' : 'Низкое');
  renderer.setPixelRatio(qualityAuto ? Math.min(devicePixelRatio, 1.5) : 0.75);
};

// --- Авто-качество по FPS ---
let fpsFrames = 0, fpsTime = 0, currentPR = Math.min(devicePixelRatio, 1.5);
function autoQuality(dt) {
  if (!qualityAuto) return;
  fpsFrames++; fpsTime += dt;
  if (fpsTime >= 1) {
    const fps = fpsFrames / fpsTime;
    if (fps < 28 && currentPR > 0.6) { currentPR -= 0.15; renderer.setPixelRatio(currentPR); }
    else if (fps > 55 && currentPR < Math.min(devicePixelRatio, 1.5)) { currentPR += 0.1; renderer.setPixelRatio(Math.min(currentPR, Math.min(devicePixelRatio, 1.5))); }
    fpsFrames = 0; fpsTime = 0;
  }
}

// --- Игровой цикл ---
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

// --- Старт ---
applyWeather();
animate(); 
