const fs = require('fs');
const https = require('https');
const bbox = '53.08,29.12,53.20,29.32';
const q = `[out:json][timeout:180];
(
  way["highway"](${bbox});
  way["building"](${bbox});
  way["natural"="water"](${bbox});
  way["waterway"](${bbox});
  relation["natural"="water"](${bbox});
  relation["building"](${bbox});
);
out geom;`;
const body = 'data=' + encodeURIComponent(q);
const req = https.request({
  hostname: 'overpass-api.de',
  path: '/api/interpreter',
  method: 'POST',
  headers: {
    'Content-Type': 'application/x-www-form-urlencoded',
    'Content-Length': Buffer.byteLength(body)
  }
}, res => {
  let data = '';
  res.on('data', c => data += c);
  res.on('end', () => {
    try {
      const j = JSON.parse(data);
      fs.writeFileSync('bobruisk.osm.json', JSON.stringify(j));
      console.log('Готово! Объектов:', j.elements.length);
    } catch (e) {
      console.error('Ошибка парсинга:', e.message, data.slice(0,200));
    }
  });
});
req.on('error', e => console.error('Ошибка сети:', e.message));
req.write(body);
req.end(); 
