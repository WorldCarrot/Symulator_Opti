// Próba obciążenia: node wyscigi/testy/proba.mjs ADRES [ile łódek] [trasa] [ile wyścigów]
// Zakłada pokój, wpuszcza łódki sterowane przez program i liczy wiadomości, które zużywają limit Cloudflare.
import { readFileSync } from 'node:fs';
for (const f of ['sim.js', 'lacze.js', 'boty.js']) (0, eval)(readFileSync(new URL('../gra/' + f, import.meta.url), 'utf8'));
const [adres = 'http://localhost:8787', ile = 20, trasa = 'regaty', wyscigi = 1] = process.argv.slice(2), czekaj = ms => new Promise(r => setTimeout(r, ms));
const { kod, klucz } = await (await fetch(adres + '/api/pokoj', { method: 'POST', body: JSON.stringify({ haslo: process.env.TRENER_HASLO }) })).json(); console.log('Pokój', kod);
let stan; const trener = Lacze.polacz(adres, kod, () => ({ k: 'trener', klucz }), { stan: m => stan = m, blad: m => console.log('błąd', m) });
const boty = Array.from({ length: +ile }, (_, i) => Boty.bot(adres, kod, i + 1));
const suma = k => boty.reduce((a, b) => a + b.licz[k], 0);
while (stan?.gracze.filter(g => g.tu).length !== +ile) await czekaj(100);
console.log('W lobby:', stan.gracze.length); trener.wyslij({ k: 'ust', trasa, wlasna: { boat: [-60, 20], marks: [[0, 40], [60, 10], [20, -30], [-50, -10]] }, wiatr: 1, kreci: true }); await czekaj(300);
for (let n = 1; n <= +wyscigi; n++) {
  const przed = suma('wyslane'), t = Date.now(); trener.wyslij({ k: 'start' }); while (stan.faza !== 'wyscig') await czekaj(50);
  while (stan.wyniki.length < +ile && Date.now() - t < 15 * 60e3) await czekaj(500);
  const s = (Date.now() - t) / 1000 - 8, w = suma('wyslane') - przed;
  console.log(`Wyścig ${n}: na mecie ${stan.wyniki.length} z ${ile}, ${Math.round(s)} s, wysłane pozycje ${w}, na łódkę ${(w / ile / s).toFixed(2)}/s, odebrane paczki ${suma('odebrane')}, zerwane połączenia ${suma('przerwy')}`);
  console.log('Kolejność:', stan.wyniki.map(([nr, ms]) => `${nr} (${(ms / 1000).toFixed(0)} s)`).join(', '));
  trener.wyslij({ k: 'koniec' }); await czekaj(1000);
}
boty.forEach(b => b.koniec()); trener.zamknij();
