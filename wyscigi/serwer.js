// Serwer wspólnych wyścigów: jeden pokój = jeden obiekt Durable Object.
// Pokój trzyma lobby, godzinę startu, ziarno wiatru i wyniki, a w czasie wyścigu rozsyła pozycje łódek.
import { DurableObject } from 'cloudflare:workers';

const LITERY = 'ABCDEFGHJKLMNPRSTUWXYZ';                     // bez I, O, Q i V, które łatwo pomylić
const TRASY = ['regaty', 'halsy', 'zagiel', 'rumpel'];
const MAX = 20, NUMERY = 24, PSEUDONIMY = 40, ODLICZANIE = 8000, PACZKA = 200, WAZNY = 12 * 3600e3;
const losowe = n => crypto.getRandomValues(new Uint32Array(n));
const klucz = () => [...losowe(4)].map(x => x.toString(36)).join('');
const skrot = async t => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)));
// własna trasa trenera: miejsce startu i od 1 do 10 boi, w metrach, w granicach mapy
const punkt = p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite) && p[0] >= -290 && p[0] <= 200 && p[1] >= -118 && p[1] <= 128;
const wlasna = w => w && punkt(w.boat) && Array.isArray(w.marks) && calkowita(w.marks.length, 1, 10) && w.marks.every(punkt) ? { boat: w.boat, marks: w.marks } : null;
const calkowita = (x, a, b) => Number.isInteger(x) && x >= a && x <= b;

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === '/api/pokoj' && req.method === 'POST') {
      const nie = (blad, status) => Response.json({ blad }, { status });
      if (!env.TRENER_HASLO) return nie('brak-hasla', 503);
      // strażnik liczy pomyłki z jednego adresu; w nazwie jest skrót, więc sam adres nigdzie nie zostaje
      const adres = [...await skrot('adres ' + (req.headers.get('CF-Connecting-IP') || ''))].map(x => x.toString(16).padStart(2, '0')).join(''), straznik = env.STRAZNICY.getByName(adres);
      let haslo; try { haslo = (await req.json()).haslo; } catch {}
      if (typeof haslo !== 'string' || haslo.length > 200) return nie('haslo', 403);
      const [a, b] = await Promise.all([skrot(haslo), skrot(env.TRENER_HASLO)]), dobre = crypto.subtle.timingSafeEqual(a, b);
      if (!await straznik.wpusc(dobre)) return nie('za-duzo-prob', 429);
      if (!dobre) return nie('haslo', 403);
      for (let i = 0; i < 5; i++) {
        const kod = [...losowe(5)].map(x => LITERY[x % LITERY.length]).join(''), k = klucz();
        if (await env.POKOJE.getByName(kod).zaloz(k)) return Response.json({ kod, klucz: k });
      }
      return Response.json({ blad: 'Nie udało się założyć wyścigu.' }, { status: 503 });
    }
    const m = url.pathname.match(/^\/api\/pokoj\/([A-Z]{5})$/);
    if (m) {
      if (req.headers.get('Upgrade') !== 'websocket') return new Response('Tu łączy się tylko gra.', { status: 426 });
      return env.POKOJE.getByName(m[1]).fetch(req);
    }
    return env.PLIKI.fetch(req);
  }
};

// Pilnuje zgadywania hasła: po 10 pomyłkach z jednego adresu trzeba odczekać 15 minut.
export class Straznik extends DurableObject {
  async wpusc(dobre) {
    const kv = this.ctx.storage.kv, ile = kv.get('ile') || 0;
    if (ile >= 10) return false;
    if (!dobre) { kv.put('ile', ile + 1); if (!ile || ile === 9) await this.ctx.storage.setAlarm(Date.now() + 15 * 60e3); }
    return true;
  }
  async alarm() { await this.ctx.storage.deleteAll(); }
}

export class Pokoj extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.stan = ctx.storage.kv.get('stan') || null;
    this.poz = new Map(); this.zegar = null; this.tempo = new WeakMap();
    // odpowiedź na „ping” nie budzi pokoju
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  async zaloz(k) {
    if (this.stan) return false;
    this.stan = { klucz: k, faza: 'lobby', trasa: 'regaty', wiatr: 1, kreci: false, szkwaly: true, zamkniete: false, gracze: {}, nrStartu: 0, start: 0, ziarno: 1, miejsca: {}, wyniki: [] };
    this.zapisz(); await this.ctx.storage.setAlarm(Date.now() + WAZNY);
    return true;
  }
  zapisz() { this.ctx.storage.kv.put('stan', this.stan); }
  async alarm() {                                            // stary pokój znika razem z danymi
    for (const ws of this.ctx.getWebSockets()) ws.close(4004, 'koniec');
    this.stan = null; await this.ctx.storage.deleteAll();
  }

  fetch() {
    const [klient, serwer] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(serwer); serwer.serializeAttachment({});
    // zamknięcie przed odpowiedzią by przepadło, więc gra dostaje wiadomość i zamyka połączenie sama
    if (!this.stan) serwer.send('{"k":"zamknij","kod":4004}');
    else if (this.ctx.getWebSockets().length > 60) serwer.send('{"k":"zamknij","kod":4008}');
    else serwer.send(this.obraz());
    return new Response(null, { status: 101, webSocket: klient });
  }

  gniazda(nr) { return this.ctx.getWebSockets().filter(w => w.readyState === 1 && w.deserializeAttachment()?.nr === nr); }
  // to, co widzą wszyscy; „za” to milisekundy do startu (ujemne = wyścig trwa)
  obraz(bez) {
    const s = this.stan, tu = new Set(this.ctx.getWebSockets().filter(w => w !== bez && w.readyState === 1).map(w => w.deserializeAttachment()?.nr));
    return JSON.stringify({ k: 'stan', faza: s.faza, trasa: s.trasa, wlasna: s.wlasna, wiatr: s.wiatr, kreci: s.kreci, szkwaly: s.szkwaly !== false, max: MAX, zamkniete: !!s.zamkniete,
      gracze: Object.entries(s.gracze).map(([nr, g]) => ({ nr: +nr, tu: tu.has(+nr), ps: g.ps, bot: g.bot || undefined })),
      kto: s.kto || {}, nrStartu: s.nrStartu, ziarno: s.ziarno, za: s.faza === 'wyscig' ? s.start - Date.now() : 0, miejsca: s.miejsca, wyniki: s.wyniki });
  }
  wszystkim(tekst, bez) { for (const w of this.ctx.getWebSockets()) if (w !== bez && w.readyState === 1) try { w.send(tekst); } catch {} }
  zmiana(bez) { this.zapisz(); this.wszystkim(this.obraz(bez), bez); }

  webSocketMessage(ws, tekst) {
    if (!this.stan || typeof tekst !== 'string' || tekst.length > 400) return;
    const teraz = Date.now(), t = this.tempo.get(ws) || { od: teraz, ile: 0 };                 // hamulec na zalew wiadomości
    if (teraz - t.od > 5000) { t.od = teraz; t.ile = 0; }
    this.tempo.set(ws, t); if (++t.ile > 60) return ws.close(4008, 'za dużo wiadomości');
    let m; try { m = JSON.parse(tekst); } catch { return; }
    if (!m || typeof m !== 'object') return;
    const kto = ws.deserializeAttachment() || {}, s = this.stan, blad = b => ws.send(JSON.stringify({ k: 'blad', b }));

    if (m.k === 'p') return this.pozycja(kto, m.p);
    if (m.k === 'wejdz') {
      if (!calkowita(m.nr, 1, NUMERY) || kto.nr || kto.trener) return;
      const g = s.gracze[m.nr], moje = g && g.zeton === m.zeton;
      if (!moje) {
        const program = g?.bot && m.bot !== true;             // łódka programu ustępuje miejsca dziecku
        if (g && !program && this.gniazda(m.nr).length) return blad('zajety');
        if ((!g || program) && s.faza !== 'lobby') return blad('trwa');
        if (s.zamkniete && m.bot !== true) return blad('zamkniete');
        if (!g && Object.keys(s.gracze).length >= MAX) return blad('pelno');
        if (m.bot !== true && !calkowita(m.ps, 0, PSEUDONIMY - 1)) return blad('pseudonim');
        if (m.bot !== true && Object.entries(s.gracze).some(([nr, x]) => +nr !== m.nr && x.ps === m.ps)) return blad('zajety-ps');
        if (program) for (const w of this.gniazda(m.nr)) { w.serializeAttachment({}); w.close(4003, 'miejsce dla gracza'); }
        s.gracze[m.nr] = { zeton: klucz() + klucz(), ...(m.bot === true ? { bot: true } : { ps: m.ps }) };
      } else for (const w of this.gniazda(m.nr)) { w.serializeAttachment({}); w.close(4001, 'otwarte w innym oknie'); }
      ws.serializeAttachment({ nr: m.nr }); ws.send(JSON.stringify({ k: 'jestes', nr: m.nr, zeton: s.gracze[m.nr].zeton }));
      return this.zmiana();
    }
    if (m.k === 'wyjdz' && kto.nr) { delete s.gracze[kto.nr]; this.poz.delete(kto.nr); ws.serializeAttachment({}); return this.zmiana(); }
    if (m.k === 'meta' && kto.nr) {
      const ms = teraz - s.start;
      if (s.faza !== 'wyscig' || m.nrStartu !== s.nrStartu || ms < 10000 || !(kto.nr in s.miejsca) || s.wyniki.some(w => w[0] === kto.nr)) return;
      s.wyniki.push([kto.nr, ms]); return this.zmiana();
    }

    if (m.k === 'trener') {
      if (m.klucz !== s.klucz) return blad('klucz');
      ws.serializeAttachment({ trener: true }); return ws.send(JSON.stringify({ k: 'jestes', trener: true }));
    }
    if (!kto.trener) return;                                 // dalej tylko trener
    if (m.k === 'ust' && s.faza === 'lobby') {
      s.wlasna = wlasna(m.wlasna) || s.wlasna;
      if (TRASY.includes(m.trasa) || m.trasa === 'wlasna' && s.wlasna) s.trasa = m.trasa;
      if (calkowita(m.wiatr, 0, 2)) s.wiatr = m.wiatr;
      if (typeof m.kreci === 'boolean') s.kreci = m.kreci;
      if (typeof m.szkwaly === 'boolean') s.szkwaly = m.szkwaly;
      if (typeof m.zamkniete === 'boolean') s.zamkniete = m.zamkniete;
      this.zmiana();
    } else if (m.k === 'start' && s.faza === 'lobby') {
      const nry = Object.keys(s.gracze).map(Number).filter(nr => this.gniazda(nr).length || !delete s.gracze[nr]);
      if (!nry.length) return blad('pusto');
      const los = losowe(nry.length); nry.map((nr, i) => [los[i], nr]).sort((a, b) => a[0] - b[0]).forEach(([, nr], i) => nry[i] = nr);
      Object.assign(s, { faza: 'wyscig', start: teraz + ODLICZANIE, nrStartu: s.nrStartu + 1, ziarno: losowe(1)[0] % 2147483646 + 1, miejsca: Object.fromEntries(nry.map((nr, i) => [nr, i])), kto: Object.fromEntries(nry.map(nr => [nr, s.gracze[nr].ps])), wyniki: [] });
      this.poz.clear(); this.zmiana();
    } else if (m.k === 'koniec' && s.faza === 'wyscig') { s.faza = 'lobby'; this.zmiana(); }
    else if (m.k === 'usun' && calkowita(m.nr, 1, NUMERY)) {
      delete s.gracze[m.nr]; this.poz.delete(m.nr);
      for (const w of this.gniazda(m.nr)) { w.serializeAttachment({}); w.close(4003, 'trener usunął'); }
      this.zmiana();
    }
  }

  // Pozycje zbierają się przez chwilę i idą do wszystkich w jednej paczce.
  pozycja(kto, p) {
    if (!kto.nr || this.stan.faza !== 'wyscig' || !Array.isArray(p) || p.length !== 10 || !p.every(x => typeof x === 'number' && Math.abs(x) < 1000)) return;
    this.poz.set(kto.nr, p);
    this.zegar ??= setTimeout(() => {
      this.zegar = null; if (!this.poz.size) return;
      const l = [...this.poz].map(([nr, q]) => [nr, ...q]); this.poz.clear(); this.wszystkim(JSON.stringify({ k: 'p', l }));
    }, PACZKA);
  }

  webSocketClose(ws) { this.odszedl(ws); }
  webSocketError(ws) { this.odszedl(ws); }
  odszedl(ws) {
    const kto = ws.deserializeAttachment(); if (!this.stan || !kto?.nr) return;
    ws.serializeAttachment({}); this.zmiana(ws);
  }
}
