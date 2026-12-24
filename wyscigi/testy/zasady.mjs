// Sprawdza zasady lobby: TRENER_HASLO=… node wyscigi/testy/zasady.mjs [ADRES]
import assert from 'node:assert/strict';
const A = process.argv[2] || 'http://localhost:8787', zwloka = A.includes('localhost') ? 1 : 8, czekaj = ms => new Promise(r => setTimeout(r, ms * zwloka));   // przez internet odpowiedź idzie dłużej
const haslo = async h => (await fetch(A + '/api/pokoj', { method: 'POST', body: JSON.stringify({ haslo: h }) })).status;
assert.equal(await haslo('zgaduję'), 403, 'złe hasło'); assert.equal(await haslo(), 403, 'brak hasła');
const { kod, klucz } = await (await fetch(A + '/api/pokoj', { method: 'POST', body: JSON.stringify({ haslo: process.env.TRENER_HASLO }) })).json();
const gniazdo = async (k = kod) => { const ws = new WebSocket(`${A.replace('http', 'ws')}/api/pokoj/${k}`), o = { ws, m: [], w: x => ws.send(typeof x === 'string' ? x : JSON.stringify(x)) }; ws.onmessage = e => o.m.push(JSON.parse(e.data)); ws.onclose = e => o.kod = e.code; await new Promise(r => { ws.onopen = r; ws.onerror = r; }); await czekaj(60); o.stan = () => o.m.filter(x => x.k === 'stan').at(-1); o.blad = () => o.m.filter(x => x.k === 'blad').at(-1)?.b; return o; };
const zly = await gniazdo('ZZZZZ'); assert.equal(zly.m[0]?.kod, 4004, 'nieistniejący pokój');
const g = []; for (let i = 1; i <= 20; i++) { const x = await gniazdo(); x.w({ k: 'wejdz', nr: i, ps: i }); g.push(x); } await czekaj(200);
const n = await gniazdo(); assert.equal(n.stan().gracze.length, 20);
n.w({ k: 'wejdz', nr: 21, ps: 30 }); await czekaj(80); assert.equal(n.blad(), 'pelno', 'dwudziesta pierwsza łódka');
n.w({ k: 'wejdz', nr: 5, ps: 30 }); await czekaj(80); assert.equal(n.blad(), 'zajety');
for (const x of ['{', '[]', 'null', '5', { k: 'wejdz', nr: 99 }, { k: 'wejdz', nr: '1' }, { k: 'p', p: [1] }, { k: 'x'.repeat(500) }]) n.w(x);
n.w({ k: 'start' }); n.w({ k: 'usun', nr: 1 }); n.w({ k: 'trener', klucz: 'zgaduję' }); await czekaj(100);
assert.equal(n.blad(), 'klucz'); assert.equal(n.stan().faza, 'lobby', 'gracz nie może wystartować wyścigu'); assert.equal(n.stan().gracze.length, 20);
assert.ok(!JSON.stringify(n.m).includes(klucz) && !JSON.stringify(n.m).includes('zeton'), 'klucz trenera i żetony nie wychodzą do innych');
const t = await gniazdo(); t.w({ k: 'trener', klucz }); t.w({ k: 'usun', nr: 20 }); await czekaj(100); assert.equal(g[19].kod, 4003); assert.equal(t.stan().gracze.length, 19);
assert.equal(t.stan().gracze[0].ps, 1, 'pseudonim widać w lobby');
n.w({ k: 'wejdz', nr: 20, ps: 5 }); await czekaj(80); assert.equal(n.blad(), 'zajety-ps'); n.w({ k: 'wejdz', nr: 20, ps: 40 }); await czekaj(80); assert.equal(n.blad(), 'pseudonim'); n.w({ k: 'wejdz', nr: 20 }); await czekaj(80); assert.equal(n.blad(), 'pseudonim');
const wl = { boat: [-20, -20], marks: [[10, 20], [60, 0]] }; n.w({ k: 'ust', trasa: 'wlasna', wlasna: wl }); t.w({ k: 'ust', trasa: 'wlasna' }); await czekaj(100); assert.equal(t.stan().trasa, 'regaty', 'własna trasa tylko od trenera i nie pusta');
for (const zla of [{}, 5, { boat: [0, 0], marks: [] }, { boat: [0, 0], marks: [[0, 900]] }, { boat: [0, 0], marks: [[0, '1']] }, { boat: [0, 0], marks: Array(11).fill([0, 0]) }]) t.w({ k: 'ust', trasa: 'wlasna', wlasna: zla }); await czekaj(100); assert.equal(t.stan().trasa, 'regaty', 'zła trasa'); assert.equal(t.stan().wlasna, undefined);
t.w({ k: 'ust', trasa: 'wlasna', wlasna: wl }); await czekaj(100); assert.equal(g[3].stan().trasa, 'wlasna'); assert.deepEqual(g[3].stan().wlasna, wl, 'gracze dostają trasę trenera');
assert.equal(t.stan().szkwaly, true); n.w({ k: 'ust', szkwaly: false }); t.w({ k: 'ust', szkwaly: 'nie' }); await czekaj(100); assert.equal(t.stan().szkwaly, true); t.w({ k: 'ust', szkwaly: false }); await czekaj(100); assert.equal(g[3].stan().szkwaly, false, 'szkwały włącza tylko trener');
t.w({ k: 'ust', zamkniete: true }); await czekaj(80); n.w({ k: 'wejdz', nr: 20, ps: 30 }); await czekaj(80); assert.equal(n.blad(), 'zamkniete');
const zeton = g[0].m.find(x => x.k === 'jestes').zeton; t.w({ k: 'start' }); await czekaj(100); assert.equal(t.stan().faza, 'wyscig'); assert.equal(Object.keys(t.stan().miejsca).length, 19);
t.w({ k: 'ust', zamkniete: false }); assert.equal(t.stan().kto[1], 1); n.w({ k: 'wejdz', nr: 20, ps: 30 }); g[1].w({ k: 'meta', nrStartu: 1 }); await czekaj(100); assert.ok(['trwa', 'zamkniete'].includes(n.blad()), 'w czasie wyścigu nikt nowy nie wchodzi'); assert.equal(t.stan().wyniki.length, 0, 'meta przed startem się nie liczy');
g[0].ws.close(); await czekaj(100); assert.equal(t.stan().gracze.find(x => x.nr === 1).tu, false);
const p = await gniazdo(); p.w({ k: 'wejdz', nr: 1, zeton }); await czekaj(100); assert.equal(t.stan().gracze.find(x => x.nr === 1).tu, true, 'powrót po zerwaniu'); assert.equal(1 in p.stan().miejsca, true);
for (let i = 0; i < 80; i++) try { n.w({ k: 'p', p: [] }); } catch {} await czekaj(200); assert.equal(n.kod, 4008, 'zalew wiadomości');
t.w({ k: 'koniec' }); await czekaj(100); assert.equal(t.stan().faza, 'lobby'); 
if (process.argv[3] === 'blokada') { for (let i = 0; i < 9; i++) await haslo('zgaduję ' + i); assert.equal(await haslo(process.env.TRENER_HASLO), 429, 'po 10 pomyłkach nawet dobre hasło czeka'); }   // blokuje ten adres na 15 minut
console.log('Wszystkie zasady działają.'); process.exit(0);
