// ============ RENDERER PART 1: SCENE + MAP ============
const THREE = window.THREE;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(65, innerWidth/innerHeight, 0.1, 4000);
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
document.getElementById('game').appendChild(renderer.domElement);

scene.fog = new THREE.FogExp2(0x0a0a20, 0.0018);
scene.background = new THREE.Color(0x070718);

// Свет
const hemi = new THREE.HemisphereLight(0x8899ff, 0x101020, 0.6);
scene.add(hemi);
const moon = new THREE.DirectionalLight(0xaaccff, 0.5);
moon.position.set(200, 400, 200);
scene.add(moon);
const ambient = new THREE.AmbientLight(0x223355, 0.4);
scene.add(ambient);

// Карта
let osmData = null;
let world = { buildings: [], roads: [], water: null, bounds: null };

// Преобразование lat/lon -> XZ (метры, локально от центра Бобруйска)
const CENTER = { lat: 53.14, lon: 29.22 };
const SCALE = 111320; // метров в градусе
function llToXZ(lat, lon) {
  const x = (lon - CENTER.lon) * SCALE * Math.cos(CENTER.lat * Math.PI/180);
  const z = -(lat - CENTER.lat) * SCALE;
  return [x, z];
}

async function loadMap() {
  const fs = require('fs');
  const path = require('path');
  const file = path.join(__dirname, 'bobruisk.osm.json');
  if (!fs.existsSync(file)) {
    alert('Файл bobruisk.osm.json не найден! Запусти node fetch-map.js');
    return;
  }
  const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  osmData = raw;
  buildCity(raw);
  document.getElementById('loading').style.display = 'none';
}

function buildCity(data) {
  // Группы
  const roadMat = new THREE.MeshBasicMaterial({ color: 0x1a1a25 });
  const bldMat = new THREE.MeshLambertMaterial({ color: 0x2a2a3a });
  const winMat = new THREE.MeshBasicMaterial({ color: 0xffdd88 });
  const waterMat = new THREE.MeshLambertMaterial({ color: 0x0a1a3a });

  let minX=1e9,maxX=-1e9,minZ=1e9,maxZ=-1e9;

  for (const el of data.elements) {
    if (el.type === 'way' && el.geometry) {
      const tags = el.tags || {};
      const pts = el.geometry.map(g => llToXZ(g.lat, g.lon));
      for (const [x,z] of pts) { if(x<minX)minX=x; if(x>maxX)maxX=x; if(z<minZ)minZ=z; if(z>maxZ)maxZ=z; }

      if (tags.building) {
        // Экструзия здания
        const shape = new THREE.Shape();
        pts.forEach(([x,z], i) => i===0 ? shape.moveTo(x,z) : shape.lineTo(x,z));
        const levels = parseInt(tags['building:levels'] || '5');
        const height = levels * 3;
        const geo = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false });
        geo.rotateX(-Math.PI/2);
        const mesh = new THREE.Mesh(geo, bldMat);
        mesh.position.y = 0;
        scene.add(mesh);
        world.buildings.push({ mesh, x: pts[0][0], z: pts[0][1], h: height });
      } else if (tags.highway) {
        // Дорога — просто плоскость/линия
        const curvePts = pts.map(([x,z]) => new THREE.Vector3(x, 0.05, z));
        if (curvePts.length >= 2) {
          const curve = new THREE.CatmullRomCurve3(curvePts);
          const g = new THREE.TubeGeometry(curve, curvePts.length*2, 5, 4, false);
          const road = new THREE.Mesh(g, roadMat);
          road.position.y = -5;
          scene.add(road);
        }
      } else if (tags.natural === 'water' || tags.waterway) {
        // Река / вода
        const shape = new THREE.Shape();
        pts.forEach(([x,z], i) => i===0 ? shape.moveTo(x,z) : shape.lineTo(x,z));
        const geo = new THREE.ShapeGeometry(shape);
        geo.rotateX(-Math.PI/2);
        const mesh = new THREE.Mesh(geo, waterMat);
        mesh.position.y = 0.1;
        scene.add(mesh);
      }
    }
  }

  world.bounds = { minX, maxX, minZ, maxZ };
  console.log('Город построен. Зданий:', world.buildings.length);
  // Фонари-спрайты через каждые 100м (упрощённо)
  addStreetLamps();
}

function addStreetLamps() {
  // Простые светящиеся сферы вдоль случайных улиц (для атмосферы)
  const lampGeo = new THREE.SphereGeometry(0.6, 6, 6);
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xffffcc });
  const count = 200;
  const inst = new THREE.InstancedMesh(lampGeo, lampMat, count);
  const dummy = new THREE.Object3D();
  for (let i=0;i<count;i++) {
    dummy.position.set((Math.random()-0.5)*800, 8, (Math.random()-0.5)*800);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
  }
  scene.add(inst);
}

loadMap(); 
