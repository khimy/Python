// Copies the app's own plant drawings and makes the QR code.
const fs = require('fs'), vm = require('vm'), path = require('path'), QR = require('qrcode'), S = path.join(__dirname, '../../static/');
const ctx = { window: {} }; vm.createContext(ctx); vm.runInContext(fs.readFileSync(S + 'art.js', 'utf8') + ';this.pa = typeof plantArt !== "undefined" ? plantArt : window.plantArt', ctx);
const plants = JSON.parse(fs.readFileSync(S + 'plants.json')), out = {};
for (const id of ['date_palm', 'hibiscus', 'bougainvillea', 'tecoma', 'poinciana', 'taif_rose', 'aloe', 'oleander', 'sidr', 'washingtonia', 'desert_rose', 'jasmine']) { const p = plants.find(x => x.id === id); if (p) out[id] = ctx.pa(p); }
QR.toString('https://rawdah-quest.vercel.app', { type: 'svg', margin: 1, color: { dark: '#0b2e23', light: '#ffffff' } }).then(qr => { fs.writeFileSync(path.join(__dirname, '../src/art.json'), JSON.stringify({ ...out, qr })); console.log(Object.keys(out).join(), out.date_palm.slice(0, 160)); });
