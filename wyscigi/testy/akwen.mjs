// Zapisuje do gra/akwen.js, gdzie na mapie jest miejsce na boję i na start. Uruchom po zmianie akwenu w world.js:
// node wyscigi/testy/akwen.mjs [ADRES]   (potrzebuje Playwright i działającego `npx wrangler dev`)
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const b = await chromium.launch(), p = await b.newPage();
await p.addInitScript(() => window.optiTest = true);
await p.goto(process.argv[2] || 'http://localhost:8787/'); await p.waitForFunction(() => window.opti?.world);
const [boja, start] = await p.evaluate(() => [8, 17].map(r => {       // metry wolnej wody dookoła, z metrem zapasu na zaokrąglenie
  const bity = new Uint8Array(Math.ceil(245 * 123 / 8));
  for (let i = 0; i < 245 * 123; i++) if (opti.world.roomy(-289 + i % 245 * 2, 127 - Math.floor(i / 245) * 2, r)) bity[i >> 3] |= 1 << (i & 7);
  return btoa(String.fromCharCode(...bity));
}));
writeFileSync(new URL('../gra/akwen.js', import.meta.url), `// Wolna woda na mapie, siatka co 2 metry. Plik tworzy testy/akwen.mjs, nie zmieniaj go ręcznie.
window.Akwen = (function () {
  const mapy = [
    '${boja}',
    '${start}'
  ].map(t => Uint8Array.from(atob(t), z => z.charCodeAt(0)));
  // co: 0 = boja, 1 = start dla 20 łódek
  return { wolne(x, y, co) { const k = Math.round((x + 289) / 2), w = Math.round((127 - y) / 2), i = w * 245 + k; return k >= 0 && k < 245 && w >= 0 && w < 123 && !!(mapy[co][i >> 3] >> (i & 7) & 1); } };
})();
`);
await b.close();
