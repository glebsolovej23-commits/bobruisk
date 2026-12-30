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

const options = {
  hostname: 'overpass-api.de',
  path: '/api/interpreter',
  method: 'POST',
  headers: {
    'Content-Type': 'application/x-www-form-urlencoded',
    'Content-Length': Buffer.byteLength(body),
    'User-Agent': 'BobruiskDrive/1.0 (https://github.com/Gleb/Bobruisk)',
    'Accept': 'application/json'
  }
};

const req = https.request(options, res => {
  let data = '';
  res.on('data', c => data += c);
  res.on('end', () => {
    if (res.statusCode !== 200) {
      console.error('HTTP ошибка:', res.statusCode);
      console.error(data.slice(0, 300));
      return;
    }
    try {
      const j = JSON.parse(data);
      fs.writeFileSync('bobruisk.osm.json', JSON.stringify(j));
      console.log('Готово! Объектов:', j.elements.length);
    } catch (e) {
      console.error('Ошибка парсинга:', e.message);
      console.error(data.slice(0, 300));
    }
  });
});

req.on('error', e => console.error('Ошибка сети:', e.message));
req.write(body);
req.end(); 
