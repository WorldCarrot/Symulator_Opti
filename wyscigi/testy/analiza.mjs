// Sprawdza analizę bez serwera: node wyscigi/testy/analiza.mjs
// Siedem łódek programu płynie ten sam wyścig, a cztery z nich celowo robią jeden błąd. Analiza ma go znaleźć.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
for (const f of ['sim', 'lacze', 'boty', 'analiza']) (0, eval)(readFileSync(new URL(`../gra/${f}.js`, import.meta.url), 'utf8'));
const { D, norm, clamp } = Sim, kurs = (b, e) => clamp(1.5 * e, -.8, .8) * (b.u < -.05 ? -1 : 1);
const BLEDY = {                                               // [od, do, co robi, czego szukamy w opisie]
  2: [20, 32, b => { b.autoSheet = false; b.sheet = 1; }, 'łopotał'],
  3: [30, 60, b => { b.autoSheet = false; b.sheet = 0; }, 'za ciasno'],
  4: [40, 52, b => { b.hand = kurs(b, norm(b.h)); }, 'pod wiatr'],
  5: [25, 45, b => { b.hand = kurs(b, norm(b.h - 100 * D)); }, 'okrężną']
};
for (const kreci of [false, true]) {
  const trasa = 'halsy', l = Lacze.poziom(trasa), z = { marks: l.marks, wiatr: 1, kreci, szkwaly: true, ziarno: 4242, wyniki: [], kto: {}, l: {} };
  for (let nr = 1; nr <= 7; nr++) {
    const b = Sim.create({ ...Lacze.miejsce(trasa, nr - 1), u: 0, windSpeed: 5, air: Lacze.wiatr(z.ziarno, kreci, true) }), M = l.marks.map(([x, y]) => ({ x, y })), zapis = z.l[nr] = [], blad = BLEDY[nr]; z.kto[nr] = nr;
    let boja = 0, t = 0; const nadaj = Lacze.nadajnik(m => zapis.push([+t.toFixed(2), ...m.p]));
    for (let k = 0; boja < M.length && t < 900; t = ++k / 60) {
      b.air.doCzasu(t); b.autoSheet = true; Boty.steruj(b, M[boja]); if (blad && t > blad[0] && t < blad[1]) blad[2](b); Sim.step(b, 1 / 60);
      if (k % 6 === 0) nadaj(b, boja, t * 1000); if (Sim.round(M[boja], b) >= 1) boja++;
    }
    assert.equal(boja, M.length, 'łódka ' + nr + ' na mecie'); z.wyniki.push([nr, t * 1000]);
  }
  const w = Analiza.policz(z);
  for (const o of Object.values(w.lodki)) {
    const strata = o.miejsca.filter(q => q.s > 0).sort((a, b) => b.s - a.s)[0], opis = o.miejsca.map(q => `${q.s > 0 ? '-' : '+'}${Math.abs(q.s).toFixed(0)} s [${q.t0.toFixed(0)}-${q.t1.toFixed(0)}] ${q.powod}`).join(' | ');
    console.log(kreci ? 'kręci' : 'równy', o.nr, o.T.toFixed(0) + ' s', opis);
    if (BLEDY[o.nr] && !kreci) assert.ok(strata.powod.includes(BLEDY[o.nr][3]) && strata.t0 < BLEDY[o.nr][1] && strata.t1 > BLEDY[o.nr][0], 'łódka ' + o.nr);
  }
}
console.log('Analiza znajduje celowe błędy.');
