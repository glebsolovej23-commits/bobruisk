// ============ RENDERER PART 2: TRACTOR + PHYSICS + CAMERA ============

// --- Трактор BELARUS (процедурный) ---
const tractor = new THREE.Group();

// Кузов
const bodyMat = new THREE.MeshLambertMaterial({ color: 0x1e5fd0 });
const body = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.2, 3.6), bodyMat);
body.position.y = 1.6;
tractor.add(body);

// Кабина
const cabMat = new THREE.MeshLambertMaterial({ color: 0x164a9e });
const cab = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.6, 1.8), cabMat);
cab.position.set(0, 2.7, -0.4);
tractor.add(cab);

// Стёкла кабины
const glassMat = new THREE.MeshBasicMaterial({ color: 0x0a1a2a, transparent: true, opacity: 0.6 });
const glass = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.3, 1.5), glassMat);
glass.position.set(0, 2.75, -0.4);
tractor.add(glass);

// Колёса (4)
const wheelGeo = new THREE.CylinderGeometry(0.75, 0.75, 0.55, 12);
wheelGeo.rotateZ(Math.PI/2);
const wheelMat = new THREE.MeshLambertMaterial({ color: 0x0a0a0a });
const wheels = [];
[[-1.2, 0.75, 1.2],[1.2, 0.75, 1.2],[-1.2, 0.75, -1.2],[1.2, 0.75, -1.2]].forEach(([x,y,z]) => {
  const w = new THREE.Mesh(wheelGeo, wheelMat);
  w.position.set(x, y, z);
  tractor.add(w);
  wheels.push(w);
});

// Отвал (спереди)
const bladeMat = new THREE.MeshLambertMaterial({ color: 0x1e5fd0 });
const blade = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.9, 0.3), bladeMat);
blade.position.set(0, 0.9, 2.3);
tractor.add(blade);

// Надпись BELARUS (белая полоска)
const labelMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
const label = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.18, 0.05), labelMat);
label.position.set(0, 1.2, 2.45);
tractor.add(label);

// Светодиодная балка на крыше
const beamMat = new THREE.MeshBasicMaterial({ color: 0xffffcc });
const beam = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.12, 0.15), beamMat);
beam.position.set(0, 3.6, 0.5);
tractor.add(beam);

// Фары
const headMat = new THREE.MeshBasicMaterial({ color: 0xffffee });
const headL = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 8), headMat);
headL.position.set(-0.8, 1.8, 1.85);
tractor.add(headL);
const headR = headL.clone(); headR.position.x = 0.8;
tractor.add(headR);

// Задние стопы
const tailMat = new THREE.MeshBasicMaterial({ color: 0xff2222 });
const tailL = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 6), tailMat);
tailL.position.set(-0.9, 1.6, -1.9);
tractor.add(tailL);
const tailR = tailL.clone(); tailR.position.x = 0.9;
tractor.add(tailR);

scene.add(tractor);

// --- Физика ---
const vehicle = {
  pos: new THREE.Vector3(0, 0, 0),
  rot: 0,           // heading (рад)
  speed: 0,         // м/с
  maxSpeed: 25,     // ~90 км/ч
  accel: 8,
  brake: 18,
  turnSpeed: 1.6,
  handbrake: false
};

// Стартовая точка: центр Бобруйска (площадь Ленина)
vehicle.pos.set(0, 0, 0);
tractor.position.copy(vehicle.pos);

// --- Ввод (раскладка Vice City) ---
const keys = {};
window.addEventListener('keydown', e => {
  keys[e.code] = true;
  if (e.code === 'KeyE') toggleWeather();
  if (e.code === 'KeyN') toggleTime();
  if (e.code === 'KeyT') toggleWeather();
  if (e.code === 'KeyV') cycleCamera();
  if (e.code === 'KeyF' || e.code === 'Enter') toggleMode();
  if (e.code === 'Escape') toggleMenu();
});
window.addEventListener('keyup', e => { keys[e.code] = false; });

// --- Камера ---
let camMode = 0; // 0 = 3-е лицо, 1 = салон
const camTarget = new THREE.Vector3();
function cycleCamera() { camMode = (camMode + 1) % 2; }

function updateCamera() {
  const speedFactor = Math.min(Math.abs(vehicle.speed) / vehicle.maxSpeed, 1);
  if (camMode === 0) {
    // 3-е лицо сзади-сверху
    const back = 9 + speedFactor * 3;
    const up = 4.5;
    const offset = new THREE.Vector3(0, up, back);
    offset.applyAxisAngle(new THREE.Vector3(0,1,0), vehicle.rot);
    const desired = vehicle.pos.clone().add(offset);
    camera.position.lerp(desired, 0.12);
    camTarget.set(vehicle.pos.x, vehicle.pos.y + 2.5, vehicle.pos.z);
    camera.lookAt(camTarget);
  } else {
    // Из салона
    const offset = new THREE.Vector3(0, 2.9, -0.2);
    offset.applyAxisAngle(new THREE.Vector3(0,1,0), vehicle.rot);
    camera.position.copy(vehicle.pos.clone().add(offset));
    const look = new THREE.Vector3(0, 2.6, 8);
    look.applyAxisAngle(new THREE.Vector3(0,1,0), vehicle.rot);
    camera.lookAt(vehicle.pos.clone().add(look));
  }
}

// --- Обновление физики ---
function updateVehicle(dt) {
  const forward = keys.KeyW || keys.ArrowUp;
  const back = keys.KeyS || keys.ArrowDown;
  const left = keys.KeyA || keys.ArrowLeft;
  const right = keys.KeyD || keys.ArrowRight;
  const hb = keys.Space;

  if (forward) vehicle.speed += vehicle.accel * dt;
  else if (back) vehicle.speed -= vehicle.accel * dt;
  else vehicle.speed *= 0.98; // трение

  if (hb) vehicle.speed *= 0.90;

  // Ограничение
  vehicle.speed = Math.max(-vehicle.maxSpeed*0.4, Math.min(vehicle.maxSpeed, vehicle.speed));

  // Поворот (зависит от скорости)
  if (Math.abs(vehicle.speed) > 0.5) {
    const dir = vehicle.speed > 0 ? 1 : -1;
    if (left) vehicle.rot += vehicle.turnSpeed * dt * dir;
    if (right) vehicle.rot -= vehicle.turnSpeed * dt * dir;
  }

  // Перемещение
  vehicle.pos.x += Math.sin(vehicle.rot) * vehicle.speed * dt;
  vehicle.pos.z += Math.cos(vehicle.rot) * vehicle.speed * dt;

  tractor.position.copy(vehicle.pos);
  tractor.rotation.y = vehicle.rot;

  // Вращение колёс
  const wheelRot = vehicle.speed * dt * 2;
  wheels.forEach(w => w.rotation.x += wheelRot);

  // HUD спидометр
  const kmh = Math.round(Math.abs(vehicle.speed) * 3.6);
  document.getElementById('speedVal').textContent = kmh;
}

// --- Режим пешехода ---
let onFoot = false;
const player = { pos: new THREE.Vector3(0,0,0), rot: 0 };
const playerMesh = new THREE.Group();
const torso = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.9, 0.3), new THREE.MeshLambertMaterial({color:0x333344}));
torso.position.y = 1.0;
playerMesh.add(torso);
const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), new THREE.MeshLambertMaterial({color:0xffccaa}));
head.position.y = 1.65;
playerMesh.add(head);
const legL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.7, 0.18), new THREE.MeshLambertMaterial({color:0x111122}));
legL.position.set(-0.15, 0.35, 0);
playerMesh.add(legL);
const legR = legL.clone(); legR.position.x = 0.15;
playerMesh.add(legR);
playerMesh.visible = false;
scene.add(playerMesh);

function toggleMode() {
  if (!onFoot) {
    // Выйти из машины
    onFoot = true;
    player.pos.copy(vehicle.pos);
    const side = new THREE.Vector3(2, 0, 0).applyAxisAngle(new THREE.Vector3(0,1,0), vehicle.rot);
    player.pos.add(side);
    player.rot = vehicle.rot;
    vehicle.speed = 0;
    tractor.visible = false;
    playerMesh.visible = true;
  } else {
    // Сесть обратно (если рядом)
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

  if (fwd) player.pos.x += Math.sin(player.rot) * spd * dt, player.pos.z += Math.cos(player.rot) * spd * dt;
  if (back) player.pos.x -= Math.sin(player.rot) * spd * dt, player.pos.z -= Math.cos(player.rot) * spd * dt;
  if (left) player.rot += 2.5 * dt;
  if (right) player.rot -= 2.5 * dt;

  playerMesh.position.copy(player.pos);
  playerMesh.rotation.y = player.rot;

  // Камера за плечом
  const off = new THREE.Vector3(0, 2.2, -4);
  off.applyAxisAngle(new THREE.Vector3(0,1,0), player.rot);
  camera.position.lerp(player.pos.clone().add(off), 0.15);
  camera.lookAt(player.pos.x, player.pos.y + 1.5, player.pos.z);
} 
