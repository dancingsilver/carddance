'use strict';
if (window.PREZZI_YGO) Object.assign(PREZZI.p, PREZZI_YGO); // gli ID Cardmarket non si ripetono tra i giochi
/* ---------- Dati ---------- */
const CHIAVE = 'collezione-pokemon-1', API = 'https://api.tcgdex.net/v2/';
const vuota = () => ({ prodotti: [], totali: {}, storico: {} });
const valida = d => d && Array.isArray(d.prodotti) && d.totali && d.storico;
let S = vuota(), erroreDati = '';
try { const d = JSON.parse(localStorage.getItem(CHIAVE)); if (valida(d)) S = d; }
catch (e) { erroreDati = 'Non riesco a leggere i dati salvati su questo dispositivo.'; }

const $ = (s, r = document) => r.querySelector(s), app = $('#app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const nf = new Intl.NumberFormat('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: 'always' });
const euro = n => (n < 0 ? '−' : '') + '€' + nf.format(Math.abs(n));
const segno = n => (n > 0 ? '+' : '') + euro(n);
const cent = n => Math.round(n * 100) / 100;
const giorno = d => d.split('-').reverse().join('/');
const pezzi = n => n + (n === 1 ? ' pezzo' : ' pezzi');
// Accetta 210 / 210,50 / 1.210,50 / 210.50
function numero(t) {
  t = t.replace(/[€\s]/g, '');
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
  return /^\d+(\.\d+)?$/.test(t) ? cent(+t) : NaN;
}
// Lingue: sigla mostrata e nome. Le occidentali condividono la stessa scheda Cardmarket.
const LINGUE = { it: ['IT', 'Italiano'], en: ['EN', 'Inglese'], ja: ['JP', 'Giapponese'], fr: ['FR', 'Francese'], de: ['DE', 'Tedesco'], es: ['ES', 'Spagnolo'], pt: ['PT', 'Portoghese'], ko: ['KR', 'Coreano'], zh: ['CN', 'Cinese'] };
const OCCIDENTALI = ['it', 'en', 'fr', 'de', 'es', 'pt'];
const CONDIZIONI = { M: 'Mint', NM: 'Near Mint', SP: 'Slightly Played', MP: 'Moderately Played', PL: 'Played', HP: 'Heavily Played', PO: 'Poor' };
const chiaveCT = p => [p.pid, p.rev ? 'r' : '', p.lingua || '', p.cond || ''].join('|');
// CardTrader (lingua e condizione precise) se c'è, altrimenti Cardmarket
const daCT = p => window.CARDTRADER?.p[chiaveCT(p)] || null;
const prezzo = p => daCT(p)?.[0] ?? PREZZI.p[p.pid]?.[p.rev ? 1 : 0] ?? null;
const cod = p => (p.pid || p.tid) + (p.rev ? 'r' : '') + (daCT(p) ? '|' + p.lingua + '|' + p.cond : '');
const fonte = p => { const c = daCT(p); return c ? `CardTrader, ${c[1]} ${c[1] === 1 ? 'offerta' : 'offerte'}` : p.tipo === 'carta' && OCCIDENTALI.includes(p.lingua) ? 'Cardmarket, tutte le lingue occidentali e condizioni' : 'Cardmarket, tutte le condizioni'; };
const sigle = p => [p.info, LINGUE[p.lingua]?.[0], p.cond, p.sbustata && 'sbustata'].filter(Boolean).join(' · ');
const valore = p => prezzo(p) == null ? null : cent(prezzo(p) * p.q);
const guadagno = p => valore(p) == null ? null : cent(valore(p) - p.pagato * p.q);

// Raccoglitori: quello del 30° si riconosce dal set, ma si può cambiare a mano
const RACCOGLITORI = { trenta: '30° anniversario', altre: 'Collection' };
const FILTRI = { tutto: 'Tutto', trenta: '30°', altre: 'Collection', manga: 'Manga', sealed: 'Sealed' }; // Manga = solo Yu-Gi-Oh!
const proponi = p => /\b30(°|th)/i.test(p.info) ? 'trenta' : 'altre';
const dove = p => p.tipo === 'sealed' ? 'sealed' : p.gioco === 'ygo' ? 'manga' : p.racc || proponi(p);
let filtro = 'tutto', bozza = null; // bozza: la carta che si sta aggiungendo

function conti(f = 'tutto') {
  const miei = S.prodotti.filter(p => f === 'tutto' || dove(p) === f), con = miei.filter(p => prezzo(p) != null);
  const v = cent(con.reduce((s, p) => s + valore(p), 0)), c = cent(con.reduce((s, p) => s + p.pagato * p.q, 0));
  const prima = Object.keys(S.totali).filter(d => d < PREZZI.data).sort().pop();
  let oggi = null;
  if (prima) for (const p of con) { const x = S.storico[cod(p)]?.[prima]; if (x != null) oggi = cent((oggi || 0) + (prezzo(p) - x) * p.q); }
  return { v, c, oggi, senza: miei.length - con.length };
}
// Salva e fissa il punto del giorno (data del listino) per i grafici
function salva() {
  if (S.prodotti.length || Object.keys(S.totali).length) {
    const t = conti(); S.totali[PREZZI.data] = [t.v, t.c, Object.fromEntries(['trenta', 'altre', 'manga', 'sealed'].map(f => { const x = conti(f); return [f, [x.v, x.c]]; }))];
    for (const p of S.prodotti) if (prezzo(p) != null) (S.storico[cod(p)] ??= {})[PREZZI.data] = prezzo(p);
  }
  try { localStorage.setItem(CHIAVE, JSON.stringify(S)); erroreDati = ''; return true; }
  catch (e) { erroreDati = 'Salvataggio non riuscito: lo spazio del browser è pieno o bloccato.'; return false; }
}

/* ---------- Disegni ---------- */
const cerchio = '<circle cx="129" cy="132" r="122" fill="#e9a79c"/><circle cx="124" cy="129" r="122" fill="#cf2e24"/>';
const svg = d => `<svg viewBox="0 0 252 262" aria-hidden="true">${d}</svg>`;
const nastro = '<rect x="97" y="10" width="66" height="22" fill="#ded9ae" opacity=".92" transform="rotate(2 130 21)"/>';
const disCarta = svg(cerchio + '<g transform="translate(-83 0) rotate(5 206 134)"><rect x="138" y="30" width="146" height="204" rx="9" fill="#7f1a15" opacity=".55"/><rect x="133" y="24" width="146" height="204" rx="9" fill="#f3f1e4"/><rect x="142" y="33" width="128" height="186" rx="4" fill="#23263a"/><circle cx="206" cy="96" r="38" fill="#f0e6bd"/><circle cx="222" cy="84" r="34" fill="#23263a"/><path d="M142 170Q174 138 206 164T270 150V219H142Z" fill="#4b5a6c"/><path d="M142 196Q176 170 208 190T270 180V219H142Z" fill="#cf2e24"/></g>' + nastro);
const disScatola = svg(cerchio + '<g transform="translate(-86 5) rotate(-5 208 128)"><path d="M126 70H270L300 54V194L270 212H126Z" fill="#7f1a15" opacity=".55" transform="translate(6 7)"/><path d="M126 70L156 50H300L270 70Z" fill="#fbfbf6"/><path d="M270 70L300 50V190L270 210Z" fill="#14162a"/><path d="M126 70H270V210H126Z" fill="#23263a"/><circle cx="198" cy="122" r="32" fill="#f0e6bd"/><circle cx="212" cy="112" r="29" fill="#23263a"/><path d="M126 176Q162 150 198 170T270 160V210H126Z" fill="#4b5a6c"/><path d="M126 194Q164 172 200 188T270 180V210H126Z" fill="#f3f1e4"/></g><rect x="94" y="43" width="66" height="22" fill="#ded9ae" opacity=".92" transform="rotate(-8 127 54)"/>');
const mini = t => t === 'sealed'
  ? '<svg class="mini" viewBox="0 0 38 53" aria-hidden="true"><rect x="4" y="13" width="25" height="30" fill="#23263a"/><path d="M4 13L10 8H35L29 13Z" fill="#9a9d98"/><path d="M29 13L35 8V38L29 43Z" fill="#14162a"/><circle cx="16" cy="26" r="6" fill="#f0e6bd"/></svg>'
  : '<svg class="mini" viewBox="0 0 38 53" aria-hidden="true"><rect x="3" y="3" width="32" height="47" fill="#23263a"/><circle cx="19" cy="20" r="8" fill="#f0e6bd"/><path d="M3 40Q12 32 20 38T35 35V50H3Z" fill="#cf2e24"/></svg>';
const miniatura = p => p.img ? `<img src="${esc(p.img)}/low.webp" alt="" loading="lazy" data-tipo="${p.tipo}">` : mini(p.tipo);
const foto = p => p?.tipo === 'sealed' ? disScatola : p?.img
  ? `<div class="foto">${svg(cerchio)}<img src="${esc(p.img)}/high.webp" alt="${esc(p.nome)}"><i></i></div>` : disCarta;
const scena = (jp, fig, c = '') => `<div class="scena ${c}">${fig}<div class="orn" lang="ja" aria-hidden="true">${jp}</div></div>`;
// Se un'immagine non si carica, torna il disegno
addEventListener('error', e => {
  const i = e.target; if (i.tagName !== 'IMG') return;
  const f = i.closest('.foto'); if (f) f.outerHTML = disCarta; else i.outerHTML = mini(i.dataset.tipo);
}, true);
const freccia = '<svg viewBox="0 0 22 22" aria-hidden="true"><path d="M14 3L6 11L14 19"/></svg>', piu = '<svg viewBox="0 0 22 22" aria-hidden="true"><path d="M11 2v18M2 11h18"/></svg>';
const testa = t => `<header><button class="ico sx" data-vai="" aria-label="Indietro">${freccia}</button><h1>${t}</h1></header>`;

// Grafico con euro a sinistra e date sotto; la distanza tra i punti segue i giorni veri
function grafico(date, serie, spesa) {
  const W = 270, H = 120, n = serie.length, tutti = serie.concat(spesa || []);
  let a = Math.min(...tutti), b = Math.max(...tutti); if (b - a < .02) { const m = Math.max(a * .1, .05); a = Math.max(0, a - m); b += m; }
  const t = date.map(d => Date.parse(d)), durata = t[n - 1] - t[0];
  const x = i => durata ? 6 + (t[i] - t[0]) / durata * (W - 14) : W / 2, y = v => H - 10 - (v - a) / (b - a) * (H - 20);
  const linea = s => s.map((v, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1)).join('');
  const tacche = [b, (a + b) / 2, a], dec = b - a < 10 ? 2 : 0;
  const scritta = v => '€' + new Intl.NumberFormat('it-IT', { minimumFractionDigits: dec, maximumFractionDigits: dec, useGrouping: 'always' }).format(v);
  // sotto: primo giorno, uno in mezzo se c'è spazio, ultimo giorno
  const meta = durata >= 2 * 864e5 ? new Date(t[0] + Math.round(durata / 2 / 864e5) * 864e5).toISOString().slice(0, 10) : null;
  const giorni = n < 2 ? [date[0]] : [date[0], ...(meta ? [meta] : []), date[n - 1]];
  let g = ''; for (let i = 6; i < W; i += (W - 14) / 8) g += `M${i} 0V${H}`;
  return `<div class="grafico" role="img" aria-label="Andamento del valore: ${giorno(date[0])} ${euro(serie[0])}${n > 1 ? `, ${giorno(date[n - 1])} ${euro(serie[n - 1])}` : ''}">
<div class="assey" aria-hidden="true">${tacche.map(v => `<span>${scritta(v)}</span>`).join('')}</div>
<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><path d="${tacche.map(v => `M0 ${y(v)}H${W}`).join('')}${g}" stroke="#cdd2ca"/><path d="M1 0V${H - 1}H${W}" fill="none" stroke="#1b1c22" stroke-width="1.5"/>
${spesa && n > 1 ? `<path d="${linea(spesa)}" fill="none" stroke="#55575f" stroke-width="1.5" stroke-dasharray="4 4"/>` : ''}<path d="${linea(serie)}" fill="none" stroke="#1b1c22" stroke-width="2.5" stroke-linejoin="round"/><circle cx="${x(n - 1)}" cy="${y(serie[n - 1])}" r="5" fill="#cf2e24"/></svg>
<div class="assex" aria-hidden="true">${giorni.map(d => `<span>${giorno(d)}</span>`).join('')}</div></div>`;
}

/* ---------- Schermate ---------- */
function casa() {
  const punto = d => filtro === 'tutto' ? S.totali[d] : S.totali[d][2]?.[filtro];
  const t = conti(filtro), date = Object.keys(S.totali).sort().filter(punto), lista = S.prodotti.filter(p => filtro === 'tutto' || dove(p) === filtro).sort((a, b) => (valore(b) ?? -1) - (valore(a) ?? -1)), g = cent(t.v - t.c);
  app.innerHTML = `<div class="marca">CardDance<span lang="ja" aria-hidden="true">札舞</span></div><header><h1>La mia collezione</h1><button class="ico dx" data-vai="aggiungi" aria-label="Aggiungi prodotto">${piu}</button></header>
${scena('カード収集', foto(lista[0]))}
${S.prodotti.length ? `<div class="scelte filtri" role="group" aria-label="Cosa mostrare">${Object.entries(FILTRI).map(([k, n]) => `<button data-filtro="${k}" aria-pressed="${k === filtro}">${n}</button>`).join('')}</div>` : ''}
<div class="tot">${euro(t.v)}</div>
${erroreDati ? `<p class="err" role="alert">${erroreDati}</p>` : ''}
${lista.length ? `<div class="riga sotto"><b class="${t.oggi < 0 ? 'giu' : ''}">${t.oggi == null ? 'Primo giorno' : segno(t.oggi) + ' oggi'}</b><span class="${g < 0 ? 'giu' : 'g'}">${segno(g)} dall’acquisto</span></div>
${grafico(date, date.map(d => punto(d)[0]), date.map(d => punto(d)[1]))}
${date.length < 2 ? '<p class="nota">Il grafico parte da oggi e cresce a ogni aggiornamento dei prezzi.</p>' : '<p class="nota">Linea tratteggiata: quanto hai speso.</p>'}
${t.senza ? `<p class="nota">${t.senza === 1 ? '1 prodotto è senza prezzo e non è' : t.senza + ' prodotti sono senza prezzo e non sono'} nel totale.</p>` : ''}
<div style="margin-top:12px">${lista.map(p => `<button class="voce" data-vai="p-${p.id}">${miniatura(p)}<span class="n"><b>${esc(p.nome)}</b><small>${esc(sigle(p))} · ${pezzi(p.q)}</small></span><span class="v"><b>${valore(p) == null ? '—' : euro(valore(p))}</b><small class="${guadagno(p) < 0 ? 'giu' : ''}">${guadagno(p) == null ? 'senza prezzo' : segno(guadagno(p))}</small></span></button>`).join('')}</div>`
  : S.prodotti.length ? `<p class="nota">${'Questa sezione è ancora vuota.'}</p><button class="pieno" data-vai="aggiungi">Aggiungi</button>`
  : '<p>Qui vedrai quanto vale la tua collezione.</p><button class="pieno" data-vai="aggiungi">Aggiungi il primo prodotto</button>'}
<div class="piede g">Prezzi Cardmarket del ${giorno(PREZZI.data)}<div class="riga"><button class="link" id="esporta">Salva una copia</button><button class="link" id="importa">Carica una copia</button></div><input type="file" id="file" accept=".json,application/json" hidden aria-label="File della copia"></div>`;
  app.querySelectorAll('[data-filtro]').forEach(b => b.onclick = () => { filtro = b.dataset.filtro; casa(); $(`[data-filtro=${filtro}]`).focus({ preventScroll: true }); });
  $('#esporta').onclick = () => {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(S)], { type: 'application/json' }));
    a.download = `collezione-${PREZZI.data}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  $('#importa').onclick = () => $('#file').click();
  $('#file').onchange = async e => {
    try {
      const d = JSON.parse(await e.target.files[0].text()); if (!valida(d)) throw 0;
      if (S.prodotti.length && !confirm('La copia sostituisce la collezione che vedi adesso. Continuo?')) return;
      S = d; salva();
    } catch (x) { erroreDati = 'Questo file non è una copia della collezione.'; }
    casa();
  };
}

// Campi quantità e prezzo, usati per aggiungere e modificare
const scelta = (id, nome, voci, ora) => `<div><label for="${id}">${nome}</label><select id="${id}">${ora ? '' : '<option value="">Da indicare</option>'}${voci.map(([k, t]) => `<option value="${k}"${k === ora ? ' selected' : ''}>${t}</option>`).join('')}</select></div>`;
const vociLingua = k => k.map(x => [x, LINGUE[x][1]]);
const campi = (q, p, x) => (x.tipo === 'carta' ? `<div class="et" style="margin-top:18px">Come l’hai avuta</div><div class="scelte" style="margin:6px 0 0"><button type="button" data-avuta="0" aria-pressed="${!x.sbustata}">Comprata</button><button type="button" data-avuta="1" aria-pressed="${!!x.sbustata}">Sbustata</button></div>` : '') + `<div class="due">${scelta('lin', 'Lingua', vociLingua(x.tipo === 'sealed' || x.gioco === 'ygo' ? Object.keys(LINGUE) : OCCIDENTALI.includes(x.lingua) || !x.lingua ? OCCIDENTALI : [x.lingua]), x.lingua)}${x.tipo === 'carta' ? scelta('con', 'Condizione', Object.entries(CONDIZIONI), x.cond) : ''}</div>${x.tipo === 'carta' && x.gioco !== 'ygo' ? `<div style="margin-top:18px">${scelta('rac', 'Raccoglitore', Object.entries(RACCOGLITORI), dove(x))}</div>` : ''}<div class="due"><div><label for="q">Quantità</label><div class="passo"><button type="button" data-q="-1" aria-label="Togli uno">−</button><input id="q" inputmode="numeric" value="${q}"><button type="button" data-q="1" aria-label="Aggiungi uno">+</button></div></div><div id="boxpag"${x.sbustata ? ' hidden' : ''}><label for="pag">Pagato l’uno</label><input id="pag" inputmode="decimal" placeholder="0,00" value="${p}"></div></div><p class="err" id="err" role="alert" hidden></p>`;
function leggiCampi() {
  const sbustata = $('[data-avuta="1"]')?.getAttribute('aria-pressed') === 'true';
  const q = +$('#q').value, pagato = sbustata ? 0 : numero($('#pag').value), err = $('#err');
  const m = !Number.isInteger(q) || q < 1 ? 'La quantità deve essere almeno 1.' : Number.isNaN(pagato) ? 'Scrivi quanto l’hai pagato, per esempio 12,50. Se era un regalo, scrivi 0.' : '';
  err.textContent = m; err.hidden = !m; return m ? null : { q, pagato, sbustata, lingua: $('#lin').value || null, cond: $('#con')?.value || null, racc: $('#rac')?.value || null };
}

let tipo = 'carta', lingua = 'it', cond = 'NM', giro = 0;
const dettagli = new Map(), setNomi = {};
const json = u => fetch(API + u).then(r => { if (!r.ok) throw Error(r.status); return r.json(); });
const digitale = id => /^(A\d|B\d|P-)/.test(id); // carte del gioco Pocket, non esistono di carta
async function caricaSet() {
  if (setNomi.ok) return;
  const [en, it] = await Promise.all([json('en/sets'), json('it/sets')]);
  for (const s of en.concat(it)) setNomi[s.id] = s.name.trim(); setNomi.ok = 1;
}
function aggiungi() {
  app.innerHTML = `${testa('Aggiungi prodotto')}${scena('追加', '<svg viewBox="0 0 128 128" aria-hidden="true"><circle cx="69" cy="64" r="58" fill="#e9a79c"/><circle cx="65" cy="62" r="58" fill="#cf2e24"/><path d="M65 38V86M41 62H89" stroke="#fbfbf6" stroke-width="9"/></svg>', 'bassa')}
<div id="ricerca"><div class="scelte"><button data-tipo="carta">Pokémon</button><button data-tipo="sealed">Sealed</button><button data-tipo="ygo">Yu-Gi-Oh!</button></div>
${scelta('linguaCerca', 'Lingua', vociLingua(Object.keys(LINGUE)), lingua)}
<label for="cerca" style="margin-top:14px"></label><input id="cerca" type="search" autocomplete="off" autocapitalize="off" spellcheck="false"></div><div id="esito" aria-live="polite"></div>`;
  const campo = $('#cerca'); let timer;
  const imposta = t => {
    tipo = t; app.querySelectorAll('[data-tipo]').forEach(b => b.tagName === 'BUTTON' && b.setAttribute('aria-pressed', b.dataset.tipo === t));
    $('label[for=cerca]').textContent = ({ carta: 'Nome della carta, anche col numero', sealed: 'Nome del prodotto, in inglese', ygo: 'Nome della carta, in inglese' })[t];
    campo.placeholder = ({ carta: 'charizard 199', sealed: '151 elite trainer box', ygo: 'dark magician' })[t]; cerca();
  };
  const cerca = () => { const n = ++giro, t = campo.value.trim(); $('#esito').innerHTML = ''; if (t.length > 1) ({ carta: cercaCarte, sealed: cercaSealed, ygo: (a, b) => cercaListino(a, b, 'ygo') })[tipo](t, n); };
  app.querySelectorAll('.scelte [data-tipo]').forEach(b => b.onclick = () => imposta(b.dataset.tipo));
  $('#linguaCerca').onchange = e => { lingua = e.target.value; cerca(); };
  campo.oninput = () => { clearTimeout(timer); timer = setTimeout(cerca, 350); };
  imposta(tipo);
}
const voceRis = (r, i) => `<button class="voce" data-i="${i}">${miniatura(r)}<span class="n"><b>${esc(r.nome)}</b><small>${esc(r.info)}</small></span><span class="v"><b>${r.attesa ? '…' : prezzo(r) == null ? '—' : euro(prezzo(r))}</b></span></button>`;
function mostra(ris, coda = '') {
  const e = $('#esito'); e.innerHTML = `<div style="margin-top:14px">${ris.map(voceRis).join('')}</div>${coda}`;
  e.querySelectorAll('[data-i]').forEach(b => b.onclick = () => scegli(ris[b.dataset.i]));
}
const parole = t => t.toLowerCase().split(/\s+/).filter(Boolean);
function cercaIn(lista, t, fai) {
  const w = parole(t), r = [];
  for (const x of lista) { const s = (x[1] + ' ' + x[2]).toLowerCase(); if (w.every(k => s.includes(k))) r.push(fai(x)); }
  return r;
}
const troppi = n => n > 60 ? `<p class="nota">Ne ho trovati ${n}: ti mostro i primi 60. Aggiungi una parola per restringere.</p>` : '';
function cercaSealed(t) {
  const r = cercaIn(SEALED, t, x => ({ pid: x[0], tipo: 'sealed', nome: x[1], info: 'Sealed', lingua })).sort((a, b) => a.nome.length - b.nome.length);
  if (!r.length) $('#esito').innerHTML = '<p class="nota">Nessun prodotto trovato. Prova con meno parole, in inglese.</p>'; else mostra(r.slice(0, 60), troppi(r.length));
}
const bottoneListino = '<button class="link" id="listino">Non la trovi? Cerca in tutto il listino Cardmarket</button>';
function collegaListino(t, n) { const b = $('#listino'); if (b) b.onclick = () => cercaListino(t, n); }
async function cercaCarte(t, n) {
  if (lingua === 'ko' || lingua === 'zh') return cercaListino(t, n); // catalogo con numeri non disponibile
  $('#esito').innerHTML = '<p class="nota">Cerco…</p>';
  let w = parole(t), num = null;
  if (w.length > 1 && /\d/.test(w.at(-1))) num = w.pop().split('/')[0].replace(/^0+(?=.)/, '');
  const q = encodeURIComponent(w.join(' '));
  try {
    const [it, en] = await Promise.all([json('it/cards?name=' + q), json('en/cards?name=' + q), caricaSet()]);
    if (n !== giro) return;
    const m = new Map(); for (const c of en.concat(it)) if (!digitale(c.id)) m.set(c.id, { ...m.get(c.id), ...c });
    if (lingua === 'ja') { await giapponesi(m); if (n !== giro) return; }
    let r = [...m.values()]; const sid = c => c.id.slice(0, c.id.lastIndexOf('-'));
    if (num) r = r.filter(c => c.localId.toLowerCase().replace(/^0+(?=.)/, '') === num || (sid(c) + ' ' + (setNomi[sid(c)] || '')).toLowerCase().includes(num));
    const ris = r.map(c => ({ tid: c.id, tipo: 'carta', nome: c.name, info: `${lingua !== 'ja' && setNomi[sid(c)] || sid(c)} · n. ${c.localId}`, img: c.image, attesa: true, lingua, cond }));
    if (!ris.length) { $('#esito').innerHTML = `<p class="nota">Nessuna carta trovata. Controlla il nome o togli il numero.</p>${bottoneListino}`; return collegaListino(t, n); }
    let fino = 0;
    const altre = async () => {
      const blocco = ris.slice(fino, fino += 20), vedi = () => {
        mostra(ris.slice(0, fino), (ris.length > fino ? `<button class="vuoto" id="altre">Mostra altre (${ris.length - fino})</button>` : '') + bottoneListino);
        const a = $('#altre'); if (a) a.onclick = altre; collegaListino(t, n);
      };
      vedi(); await Promise.all(blocco.map(dettaglio)); if (n === giro && !$('#pag')) vedi();
    };
    altre();
  } catch (e) {
    if (n !== giro) return;
    $('#esito').innerHTML = `<p class="err">Il catalogo delle carte non risponde. Controlla internet e riprova.</p>${bottoneListino}`; collegaListino(t, n);
  }
}
// Dal nome occidentale alle carte giapponesi: numero Pokédex -> nome giapponese -> carte
async function giapponesi(m) {
  const occ = [...m.values()], nomi = new Map(); m.clear();
  for (const c of occ.sort((a, b) => a.name.length - b.name.length)) { if (nomi.size > 2) break; const d = (await leggi(c.id, 'en').catch(() => null))?.dexId; if (d?.length === 1 && !nomi.has(d[0])) nomi.set(d[0], c.name.replace(/[- ](ex|gx|v|vmax|vstar)\b.*$/i, '').trim()); }
  for (const [d, nome] of nomi) {
    const a = await json('ja/cards?dexId=' + d), puri = a.map(c => c.name).filter(x => /^[\u30a0-\u30ff]+$/.test(x)).sort((x, y) => x.length - y.length);
    const b = puri[0] ? await json('ja/cards?name=' + encodeURIComponent(puri[0])) : [];
    // Nei testi uso il nome occidentale più la sigla finale (ex, GX, VMAX…)
    for (const c of a.concat(b)) if (!digitale(c.id)) m.set(c.id, { ...c, name: (nome + ' ' + (c.name.match(/(ex|GX|EX|VMAX|VSTAR|V|LV\.X)$/)?.[0] || '')).trim() });
  }
}
async function leggi(id, l = 'it') {
  const k = l + id; if (!dettagli.has(k)) dettagli.set(k, await json(l + '/cards/' + encodeURIComponent(id))); return dettagli.get(k);
}
// Legge le versioni di una carta e i relativi ID Cardmarket
async function dettaglio(r) {
  if (!r.tid || r.versioni) return;
  try {
    const c = r.lingua === 'ja' ? await leggi(r.tid, 'ja') : await leggi(r.tid).catch(() => leggi(r.tid, 'en')), v = [], visti = new Set();
    const metti = (pid, rev, nome) => { const k = pid + (rev ? 'r' : ''); if (pid && !visti.has(k)) { visti.add(k); v.push({ pid, rev, nome }); } };
    for (const x of c.variants_detailed || []) {
      const rev = /reverse/i.test(x.type || '');
      metti(x.thirdParty?.cardmarket, rev, [x.type, x.subtype, ...[x.stamp || []].flat()].filter(Boolean).join(', '));
    }
    if (!v.length) metti(c.pricing?.cardmarket?.idProduct, false, 'Normale');
    v.sort((a, b) => a.rev - b.rev); // prima le versioni normali
    r.versioni = v; if (v[0]) Object.assign(r, { pid: v[0].pid, rev: v[0].rev });
  } catch (e) { /* resta senza prezzo, si può riprovare toccandola */ }
  r.attesa = false;
}
function cercaListino(t, n, gioco) {
  const [nome, file] = gioco === 'ygo' ? ['LISTINO_YGO', 'listino-yugioh'] : ['LISTINO', 'listino'];
  const vai = () => {
    if (n !== giro) return;
    const r = cercaIn(window[nome], t, x => ({ pid: x[0], tipo: 'carta', gioco, nome: x[1], info: x[2] || 'Set non indicato', lingua, cond })).sort((a, b) => (prezzo(b) ?? 0) - (prezzo(a) ?? 0));
    r.length ? mostra(r.slice(0, 60), '<p class="nota">Qui mancano i numeri delle carte: riconosci la tua da set e prezzo.</p>' + troppi(r.length)) : $('#esito').innerHTML = '<p class="nota">Niente nel listino. Prova solo col nome inglese, senza numero.</p>';
  };
  if (window[nome]) return vai();
  $('#esito').innerHTML = '<p class="nota">Apro il listino completo…</p>';
  const s = document.createElement('script'); s.src = `dati/${file}.js`; s.onload = vai;
  s.onerror = () => { s.remove(); if (n === giro) $('#esito').innerHTML = '<p class="err">Non riesco ad aprire il listino. Riprova.</p>'; };
  document.head.append(s);
}
async function scegli(r) {
  bozza = r;
  const n = ++giro; $('#ricerca').hidden = true;
  if (r.tid && !r.versioni) { $('#esito').innerHTML = '<p class="nota">Leggo il prezzo…</p>'; await dettaglio(r); if (n !== giro) return; }
  const vs = r.versioni || [];
  const vedi = () => {
    const q = $('#q')?.value || 1, pg = $('#pag')?.value || '';
    $('#esito').innerHTML = `<div class="voce" style="border:0">${miniatura(r)}<span class="n"><b>${esc(r.nome)}</b><small>${esc(r.info)}</small></span><span class="v"><b>${prezzo(r) == null ? '—' : euro(prezzo(r))}</b></span></div>
<button class="link" id="cambia">Scegline un’altra</button>
${vs.length > 1 ? `<div class="et">Versione</div><div class="scelte" style="margin-top:6px">${vs.map((v, i) => `<button data-v="${i}" aria-pressed="${v.pid === r.pid && v.rev === r.rev}">${esc(v.nome)} ${prezzo(v) == null ? '—' : euro(prezzo(v))}</button>`).join('')}</div>` : ''}
${prezzo(r) == null ? '<p class="nota">Oggi non c’è un prezzo Cardmarket: puoi salvarlo, ma resta fuori dal totale.</p>' : ''}
${campi(esc(q), esc(pg), r)}<button class="pieno" id="salva">Salva nella collezione</button>`;
    $('#cambia').onclick = () => { $('#ricerca').hidden = false; $('#esito').innerHTML = ''; $('#cerca').dispatchEvent(new Event('input')); $('#cerca').focus(); };
    $('#lin').onchange = e => { r.lingua = e.target.value; if (r.tipo === 'carta') lingua = r.lingua; vedi(); };
    if ($('#rac')) $('#rac').onchange = e => { r.racc = e.target.value; };
    if ($('#con')) $('#con').onchange = e => { r.cond = e.target.value; vedi(); };
    app.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { const v = vs[b.dataset.v]; r.pid = v.pid; r.rev = v.rev; vedi(); });
    $('#salva').onclick = () => {
      const c = leggiCampi(); if (!c) return;
      const ver = vs.length > 1 ? vs.find(v => v.pid === r.pid && v.rev === r.rev)?.nome : '';
      const p = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), pid: r.pid || null, tid: r.tid || null, rev: !!r.rev, tipo: r.tipo, gioco: r.gioco || null, nome: r.nome, info: r.info + (ver ? ' · ' + ver : ''), img: r.img || null, ...c };
      S.prodotti.push(p);
      if (salva()) vai(''); else { S.prodotti.pop(); const e = $('#err'); e.hidden = false; e.textContent = erroreDati; }
    };
  };
  vedi(); scrollTo(0, 0);
}

function prodotto(id, modifica) {
  const p = S.prodotti.find(x => x.id === id); if (!p) return vai('');
  const st = S.storico[cod(p)] || {}, date = Object.keys(st).sort(), g = guadagno(p);
  app.innerHTML = `${testa(modifica ? 'Modifica' : 'Dettaglio')}${scena(p.tipo === 'sealed' ? '未開封' : 'カード', foto(p))}
<h2>${esc(p.nome)}</h2><div class="g">${esc(sigle(p))} · ${pezzi(p.q)}</div>
${modifica ? `${campi(p.q, p.sbustata ? '' : nf.format(p.pagato), p)}<button class="pieno" id="ok">Salva le modifiche</button>` : `
<div class="riga" style="align-items:baseline;flex-wrap:wrap"><div class="tot" style="font-size:42px">${valore(p) == null ? '—' : euro(valore(p))}</div><b class="${g < 0 ? 'giu' : ''}">${g == null ? 'senza prezzo' : segno(g)}</b></div>
${date.length ? grafico(date, date.map(d => st[d])) : ''}
<div style="margin-top:10px">${p.lingua ? `<div class="riga dato"><span class="g">Lingua</span><b>${LINGUE[p.lingua][1]}</b></div>` : ''}${p.cond ? `<div class="riga dato"><span class="g">Condizione</span><b>${CONDIZIONI[p.cond]}</b></div>` : ''}${p.tipo === 'carta' ? `<div class="riga dato"><span class="g">Raccoglitore</span><b>${RACCOGLITORI[dove(p)] || 'Manga'}</b></div>` : ''}<div class="riga dato"><span class="g">Valore di oggi, l’uno</span><b>${prezzo(p) == null ? '—' : euro(prezzo(p))}</b></div>${p.sbustata ? '<div class="riga dato"><span class="g">Pagato</span><b>Sbustata</b></div>' : `<div class="riga dato"><span class="g">Pagato, l’uno</span><b>${euro(p.pagato)}</b></div><div class="riga dato"><span class="g">Pagato in tutto</span><b>${euro(p.pagato * p.q)}</b></div>`}</div>
<p class="nota" style="margin:0">Prezzo: ${fonte(p)}.</p>
<div class="due"><button class="nero" id="mod">Modifica</button><button class="vuoto" id="eli">Elimina</button></div>`}`;
  if (modifica) $('#ok').onclick = () => {
    const c = leggiCampi(); if (!c) return; const prima = { sbustata: p.sbustata, q: p.q, pagato: p.pagato, lingua: p.lingua, cond: p.cond, racc: p.racc };
    Object.assign(p, c); if (salva()) prodotto(id); else { Object.assign(p, prima); const e = $('#err'); e.hidden = false; e.textContent = erroreDati; }
  };
  else {
    $('#mod').onclick = () => prodotto(id, true);
    $('#eli').onclick = e => { // il primo tocco chiede conferma
      const b = e.currentTarget; if (!b.dataset.ok) { b.dataset.ok = 1; b.textContent = 'Sì, elimina'; b.style.cssText = 'color:#b8231c;border-color:#b8231c'; return; }
      S.prodotti = S.prodotti.filter(x => x.id !== id); salva(); vai('');
    };
  }
}

/* ---------- Navigazione ---------- */
function vai(h) { if (location.hash.slice(1) === h) mostraPagina(); else location.hash = h; }
function mostraPagina() {
  giro++; bozza = null; const h = location.hash.slice(1);
  h === 'aggiungi' ? aggiungi() : h.startsWith('p-') ? prodotto(h.slice(2)) : casa(); scrollTo(0, 0);
}
app.addEventListener('click', e => {
  const v = e.target.closest('[data-vai]'); if (v) return vai(v.dataset.vai);
  const av = e.target.closest('[data-avuta]'); if (av) {
    app.querySelectorAll('[data-avuta]').forEach(b => b.setAttribute('aria-pressed', b === av)); $('#boxpag').hidden = av.dataset.avuta === '1'; $('#err').hidden = true;
    if (bozza) bozza.sbustata = av.dataset.avuta === '1'; return;
  }
  const q = e.target.closest('[data-q]'); if (q) { const i = $('#q'); i.value = Math.max(1, (parseInt(i.value, 10) || 0) + +q.dataset.q); }
});
addEventListener('hashchange', mostraPagina);
if (S.prodotti.length) salva(); // registra il punto del giorno appena apri
mostraPagina();
