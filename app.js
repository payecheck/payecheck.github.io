/* PayeCheck web (iPhone) — lot 1 : base, Pointage (jour), sauvegarde.
 * Les données sont rangées comme dans l'appli Android (mêmes clés, mêmes formats),
 * pour qu'une sauvegarde passe de l'un à l'autre sans rien perdre. */
'use strict';

// ---------- Stockage : mêmes clés que les préférences Android { clé: { t, v } }
const KEY = 'payecheck';
const Store = {
  all() { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } },
  write(m) { localStorage.setItem(KEY, JSON.stringify(m)); },
  get(k, def) { const o = this.all()[k]; return o ? o.v : def; },
  set(k, v, t) { const m = this.all(); m[k] = { t: t || typeOf(v), v }; this.write(m); },
  del(k) { const m = this.all(); delete m[k]; this.write(m); },
  str(k, def = '') { const v = this.get(k); return typeof v === 'string' ? v : def; },
  bool(k, def = false) { const v = this.get(k); return typeof v === 'boolean' ? v : def; },

  missions() { try { return JSON.parse(this.str('missions', '[]')); } catch (e) { return []; } },
  saveMission(m) { const l = this.missions().filter(x => x.id !== m.id); l.push(m); this.set('missions', JSON.stringify(l), 's'); },
  mission(id) { return this.missions().find(m => m.id === id) || null; },
  currentMission() { return this.mission(this.str('currentMission')) || this.missions().find(m => !m.closed && !m.temp) || null; },

  dayMap() { try { return JSON.parse(this.str('days', '{}')); } catch (e) { return {}; } },
  saveDay(d) { const m = this.dayMap(); m[dayKey(d)] = d; this.set('days', JSON.stringify(m), 's'); },
  days() { return Object.values(this.dayMap()).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : (a.n || 1) - (b.n || 1)); },
  daysOn(date) { return this.days().filter(d => d.date === date); },
  activeDay() { const l = this.days().filter(d => d.start > 0 && d.end == null); return l[l.length - 1] || null; },
  lastFinished() { let best = null; for (const d of this.days()) if (d.start > 0 && d.end != null && (!best || d.end > best.end)) best = d; return best; },
  salarie() { return this.str('profil') === 'salarie'; },
};
function typeOf(v) { return typeof v === 'boolean' ? 'b' : typeof v === 'number' ? (Number.isInteger(v) ? 'l' : 'f') : 's'; }
function dayKey(d) { return (d.n || 1) <= 1 ? d.date : d.date + '#' + d.n; }
function uuid() { return (crypto.randomUUID ? crypto.randomUUID() : 'x' + Date.now() + Math.random().toString(16).slice(2)); }

// ---------- Calculs (mêmes règles que Calc.kt / Heures.kt)
const MIN = 60000, HOUR = 3600000;
const now = () => Date.now();
const pad = n => String(n).padStart(2, '0');
function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
function dateOf(ms) { const d = new Date(ms); d.setHours(0, 0, 0, 0); return d; }
function hm(ms) { const d = new Date(ms); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
function dur(ms) { const t = Math.floor(Math.max(0, ms) / MIN); return Math.floor(t / 60) + 'h' + pad(t % 60); }
function mmss(ms) { const s = Math.floor(Math.max(0, ms) / 1000); return Math.floor(s / 60) + ':' + pad(s % 60); }
function at(day, h, m) { const d = new Date(day); d.setHours(h, m, 0, 0); return d.getTime(); }
function addDays(day, n) { const d = new Date(day); d.setDate(d.getDate() + n); return d; }
function monday(day) { const d = dateOf(day.getTime()); const w = (d.getDay() + 6) % 7; return addDays(d, -w); }
const JOURS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
function longDate(day) { return JOURS[day.getDay()] + ' ' + day.getDate() + ' ' + MOIS[day.getMonth()]; }
function parseDate(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }

const runningPause = d => (d.pauses || []).slice().reverse().find(p => p.end == null) || null;
const pausesMs = (d, t = now()) => (d.pauses || []).reduce((s, p) => s + ((p.end ?? t) - p.start), 0);
function workedMs(d, t = now()) { if (!(d.start > 0)) return 0; return Math.max(0, (d.end ?? t) - d.start - pausesMs(d, t)); }
const overlap = (a1, a2, b1, b2) => Math.max(0, Math.min(a2, b2) - Math.max(a1, b1));
function nightMs(d, t = now()) {
  if (!(d.start > 0)) return 0;
  const end = d.end ?? t; let total = 0;
  for (let day = addDays(dateOf(d.start), -1); day <= dateOf(end); day = addDays(day, 1)) {
    const ns = at(day, 21, 0), ne = at(addDays(day, 1), 6, 0);
    total += overlap(d.start, end, ns, ne);
    for (const p of d.pauses || []) total -= overlap(Math.max(p.start, d.start), Math.min(p.end ?? t, end), ns, ne);
  }
  return Math.max(0, total);
}
/** Heures de la semaine pour la même agence, jusqu'au jour donné (les heures sup se comptent par agence) */
function weekAgence(d) {
  const m = Store.mission(d.missionId); const ag = m ? m.agence : '';
  const mon = monday(dateOf(d.start)), day = dateOf(d.start);
  let total = 0;
  for (const x of Store.days()) {
    if (!(x.start > 0)) continue;
    const xd = parseDate(x.date); if (xd < mon || xd > day) continue;
    const xm = Store.mission(x.missionId); if ((xm ? xm.agence : '') !== ag) continue;
    total += workedMs(x);
  }
  return { agence: ag, total };
}

// ---------- Service (mêmes actions que Service.kt)
const Service = {
  start(m) {
    const t = now(), date = iso(dateOf(t));
    const n = Math.max(0, ...Store.days().filter(d => d.date === date && d.start > 0).map(d => d.n || 1)) + 1;
    Store.saveDay({ date, missionId: m.id, start: t, end: null, pauses: [], sortiIdf: null, repos: false, repasMode: null, decouche: null, removed: [], added: [], n, carte: 0 });
  },
  startPause(min, formula) {
    const d = Store.activeDay(); if (!d || runningPause(d)) return;
    d.pauses.push({ start: now(), end: null, planned: min }); Store.saveDay(d);
    if (formula != null) { Store.set('formula', formula, 'i'); Store.set('formulaStep', 0, 'i'); }
  },
  endPause() {
    const d = Store.activeDay(); if (!d) return; const p = runningPause(d); if (!p) return;
    const t = now();
    if (t - p.start < MIN) {
      d.pauses = d.pauses.filter(x => x !== p); Store.saveDay(d); toast('Pause annulée (moins d\'une minute)');
      if (Store.get('formulaStep', 0) === 0) { Store.set('formula', 0, 'i'); }
      return;
    }
    p.end = t; Store.saveDay(d);
    // Formule 15+30 ou 30+30 : après une 1re partie valable (15 min ou plus), la 2e reste à faire
    const f = Store.get('formula', 0), step = Store.get('formulaStep', 0);
    if ((f === 2 || f === 3) && step === 0 && t - p.start >= 15 * MIN) Store.set('formulaStep', 1, 'i');
    else { Store.set('formula', 0, 'i'); Store.set('formulaStep', 0, 'i'); }
  },
  /** Fin de service ; pendant une coupure, la journée finit au début de la coupure (lot 46) */
  end(idf = null, dec = null) {
    const d = Store.activeDay(); if (!d) return; const p = runningPause(d);
    d.sortiIdf = idf; d.decouche = dec; Store.set('formula', 0, 'i'); Store.set('formulaStep', 0, 'i');
    if (p) { d.pauses = d.pauses.filter(x => x !== p); d.end = p.start; Store.set('endAtPause', p.start, 'l'); Store.set('endAtPauseAt', now(), 'l'); }
    else d.end = now();
    Store.saveDay(d);
  },
};

// ---------- Petits outils d'affichage
const el = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v; else if (k === 'onclick') e.addEventListener('click', v);
    else if (k === 'html') e.innerHTML = v; else if (v !== null && v !== undefined && v !== false) e.setAttribute(k, v);
  }
  for (const k of kids.flat()) if (k !== null && k !== undefined && k !== false) e.append(k.nodeType ? k : document.createTextNode(k));
  return e;
};
const ICONS = {
  gear: '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  clock: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M10 2h4"/>',
  truck: '<path d="M3 6h11v10H3zM14 9h4l3 3v4h-7"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/>',
  doc: '<path d="M6 3h9l4 4v14H6z"/><path d="M9 13l2 2 4-4"/>',
  folder: '<path d="M3 7h6l2 2h10v10H3z"/>',
  chev: '<path d="M9 6l6 6-6 6"/>',
  hammers: '<path d="M4 20l8-8M20 20l-8-8M9 4l-5 5 2 2 5-5zM15 4l5 5-2 2-5-5z"/>',
  bed: '<path d="M3 18V7M3 14h18v4M21 14v-2a3 3 0 0 0-3-3h-7v5"/><circle cx="7" cy="11" r="2"/>',
};
const icon = (name, size = 24) => el('span', { html: `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]}</svg>`, style: 'display:inline-flex' });
function toast(msg) { const t = el('div', { class: 'toast' }, msg); document.body.append(t); setTimeout(() => t.remove(), 2600); }
function sheet(title, msg, buttons) {
  const bg = el('div', { class: 'sheet-bg' });
  const close = () => bg.remove();
  const s = el('div', { class: 'sheet' }, el('h2', {}, title), msg ? el('div', { class: 'muted' }, msg) : null,
    ...buttons.map(b => el('button', { class: 'btn ' + (b.kind || 'secondary'), onclick: () => { close(); b.go && b.go(); } }, b.label)));
  bg.addEventListener('click', e => { if (e.target === bg) close(); });
  bg.append(s); document.body.append(bg);
}

// ---------- Navigation
const state = { tab: 0, sub: 0, stack: [] };
function push(screen) { state.stack.push(screen); render(); window.scrollTo(0, 0); }
function pop() { state.stack.pop(); render(); }
let ticker = null;

function applyTheme() {
  const t = Store.str('theme', 'auto');
  const dark = t === 'dark' || (t !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', dark);
  document.querySelector('meta[name=theme-color]').setAttribute('content', dark ? '#0F1B2D' : '#F6F4EF');
}

function render() {
  applyTheme();
  clearInterval(ticker); ticker = null;
  const app = document.getElementById('app'); app.innerHTML = '';
  document.querySelector('nav.bottom')?.remove();
  if (!Store.bool('onboarded')) { app.append(Onboarding()); return; }
  const top = state.stack[state.stack.length - 1];
  if (top) { app.append(top()); return; }
  const tabs = [Pointage, typeof MissionsTab === 'function' ? MissionsTab : () => Soon('Missions'), typeof VerifyHome === 'function' ? VerifyHome : () => Soon('Vérifier'), typeof DossierHome === 'function' ? DossierHome : () => Soon('Mon dossier')];
  app.append(tabs[state.tab]());
  document.body.append(bottomNav());
}

function bottomNav() {
  const items = [['clock', 'Pointage'], ['truck', 'Missions'], ['doc', 'Vérifier'], ['folder', 'Dossier']];
  return el('nav', { class: 'bottom' }, el('div', { class: 'in' }, ...items.map(([ic, label], i) =>
    el('button', { class: state.tab === i ? 'on' : '', onclick: () => { state.tab = i; if (i === 0) state.sub = 0; render(); window.scrollTo(0, 0); } },
      el('span', { class: 'pill' }, icon(ic)), label))));
}

function appHeader(bell = false) {
  // Notes et cloche sur les 4 onglets, toujours à la même place ; chiffre des alertes pas encore vues (rouge si urgent), comme Ui.appHeader
  let b = null;
  if (typeof alertesList === 'function') {
    const neuves = alertesUnseen(alertesList()), n = neuves.length, urgent = neuves.some(a => a.urgent);
    b = el('button', { class: 'icon-btn', style: 'position:relative', 'aria-label': n ? n + ' nouvelle' + (n > 1 ? 's' : '') + ' alerte' + (n > 1 ? 's' : '') : 'À voir', onclick: () => push(AlertesScreen) }, icon('bell'),
      n ? el('span', { 'aria-hidden': 'true', style: 'position:absolute;top:6px;right:4px;min-width:18px;height:18px;box-sizing:border-box;padding:0 4px;border-radius:9px;font-size:11px;font-weight:700;line-height:18px;text-align:center;color:' + (urgent ? '#fff' : '#1A1200') + ';background:var(' + (urgent ? '--red' : '--accent') + ')' }, String(n)) : null);
  }
  return el('div', { class: 'hdr' }, el('div', { class: 'wordmark', html: 'Paye<b>Check</b>' }),
    el('div', { class: 'row', style: 'gap:0' }, typeof NotesScreen === 'function' ? el('button', { class: 'icon-btn', 'aria-label': 'Mes notes', onclick: () => push(NotesScreen) }, icon('note')) : null, b, el('button', { class: 'icon-btn', 'aria-label': 'Réglages', onclick: () => push(Reglages) }, icon('gear'))));
}
function backHeader(title) {
  return el('div', { class: 'back' }, el('button', { class: 'icon-btn', 'aria-label': 'Retour', onclick: pop }, icon('back')), el('h1', {}, title));
}
function Soon(title) {
  return el('div', { class: 'col' }, appHeader(), el('h1', { class: 'title' }, title),
    el('div', { class: 'card soon' }, 'Bientôt dans la version iPhone.', el('div', { class: 'caption' }, 'Tout est déjà dans l\'appli Android.')));
}

// ---------- Premier lancement
function Onboarding() {
  const o = state.ob || (state.ob = { step: 0, prenom: '', profil: 'interim', agence: '', societe: '' });
  const col = el('div', { class: 'col' });
  col.append(el('div', { class: 'hdr' }, el('div', { class: 'wordmark', html: 'Paye<b>Check</b>' })));
  if (o.step === 0) {
    col.append(el('h1', { class: 'title' }, 'Bienvenue'),
      el('div', { class: 'muted' }, 'Tes heures, tes repos et tes paniers, pour vérifier ta fiche de paie. Tout reste sur ton téléphone.'));
    const inp = el('input', { class: 'in', placeholder: 'Ex. Jean', value: o.prenom, autocomplete: 'given-name' });
    inp.addEventListener('input', () => o.prenom = inp.value);
    col.append(el('label', { class: 'f' }, 'Ton prénom', inp));
    const ch = el('div', { class: 'choice' });
    [['interim', 'Intérimaire'], ['salarie', 'Salarié']].forEach(([v, l]) => ch.append(el('button', { class: o.profil === v ? 'on' : '', onclick: () => { o.profil = v; render(); } }, l)));
    col.append(el('label', { class: 'f' }, 'Je travaille comme', ch));
    if (typeof truckRoad === 'function') col.append(truckRoad());
    col.append(el('button', { class: 'btn primary', onclick: () => { if (!o.prenom.trim()) return toast('Écris ton prénom'); o.step = 1; render(); } }, 'Continuer'));
    col.append(el('button', { class: 'link', onclick: restoreFile }, 'J\'ai déjà une sauvegarde PayeCheck'));
  } else {
    const sal = o.profil === 'salarie';
    col.append(el('h1', { class: 'title' }, sal ? 'Ton employeur' : 'Ta mission'),
      el('div', { class: 'muted' }, sal ? 'La société de transport qui t\'emploie.' : 'L\'agence d\'intérim et la société où tu travailles.'));
    const a = el('input', { class: 'in', placeholder: sal ? 'Ex. Transports Martin' : 'Ex. TLI', value: o.agence });
    a.addEventListener('input', () => o.agence = a.value);
    col.append(el('label', { class: 'f' }, sal ? 'Employeur' : 'Agence', a));
    if (!sal) {
      const s = el('input', { class: 'in', placeholder: 'Ex. Transports Martin', value: o.societe });
      s.addEventListener('input', () => o.societe = s.value);
      col.append(el('label', { class: 'f' }, 'Société', s));
    }
    col.append(el('button', { class: 'btn primary', onclick: () => {
      if (!o.agence.trim()) return toast(sal ? 'Écris ton employeur' : 'Écris ton agence');
      const m = newMission(o.agence.trim(), sal ? o.agence.trim() : o.societe.trim(), sal);
      Store.saveMission(m); Store.set('currentMission', m.id, 's');
      Store.set('prenom', o.prenom.trim(), 's'); Store.set('profil', o.profil, 's'); Store.set('onboarded', true, 'b');
      state.ob = null; if (typeof Tuto === 'object' && !Store.bool('tutoDone')) Tuto.start(); else render();
    } }, 'C\'est parti !'));
    if (typeof quickStartLink === 'function') col.append(...quickStartLink(o));
    col.append(el('button', { class: 'link', onclick: () => { o.step = 0; render(); } }, '‹ Retour'));
  }
  return col;
}
function newMission(agence, societe, salarie) {
  return { id: uuid(), agence, agenceMail: '', societe, type: 'regionale', repas: 'repas', startDate: iso(new Date()), endDate: '',
    startTime: '', workDays: 31, prolong: [], contrat: salarie ? 'CDI' : '', regle: 'convention', prise: [], midiDeb: '', midiFin: '',
    soirDeb: '', soirFin: '', equipage: false, closed: false, temp: false, taux: 0 };
}

// ---------- Pointage
function Pointage() {
  const col = el('div', { class: 'col' });
  col.append(appHeader(true));
  const seg = el('div', { class: 'seg' });
  ['Jour', 'Heures', 'Repos'].forEach((l, i) => seg.append(el('button', { class: state.sub === i ? 'on' : '', onclick: () => { state.sub = i; render(); } }, l)));
  col.append(seg);
  if (state.sub === 1) { HeuresView(col); return col; }
  if (state.sub === 2) { ReposView(col); return col; }

  const d = Store.activeDay();
  if (d && runningPause(d)) (typeof pauseCardX === 'function' ? pauseCardX : pauseCard)(col, d);
  else if (d) (typeof serviceCardX === 'function' ? serviceCardX : serviceCard)(col, d);
  else idleViews(col);
  return col;
}

function missionName(m) { return m ? (m.societe || m.agence) : 'Sans mission'; }

function idleViews(col) {
  const m = Store.currentMission();
  const last = Store.lastFinished();
  const t = now();
  const from = last ? (Store.get('endAtPause') === last.end ? Store.get('endAtPauseAt', last.end) : last.end) : 0;
  const summary = last && t - from < HOUR && Store.get('summaryClosed') !== last.end;
  if (summary) {
    const atPause = Store.get('endAtPause') === last.end;
    col.append(el('div', { class: 'card' },
      el('div', { class: 'row' }, el('div', { class: 'grow', style: 'font-size:20px;font-weight:700' }, 'Journée terminée ✓'),
        el('button', { class: 'icon-btn', 'aria-label': 'Fermer le résumé', onclick: () => { Store.set('summaryClosed', last.end, 'l'); render(); } }, '✕')),
      el('div', { class: 'muted small' }, hm(last.start) + ' → ' + hm(last.end)),
      atPause ? el('div', { class: 'caption' }, 'Fin mise au début de ta coupure') : null,
      last.sortiIdf === true ? el('div', {}, el('span', { class: 'pill2', style: 'color:var(--warnText);background:var(--warnBg)' }, 'Sorti de l\'Île-de-France : repas classique')) : null));
    col.append(hoursCard(last, last.end));
    col.append(last.missionId === SANS_MISSION && typeof sansDayBlock === 'function' ? sansDayBlock(last) : paniersCard(last, false));
    if (typeof restBannerX === 'function') col.append(el('button', { class: 'btn secondary', onclick: () => push(() => DayDetail(dateOf(last.start), last.n || 1)) }, 'Voir / modifier la journée'),
      el('button', { class: 'link', style: 'align-self:center', onclick: () => { const x = Store.dayMap()[dayKey(last)]; if (x) { x.end = null; Store.saveDay(x); } render(); } }, 'Reprendre le service (fin appuyée par erreur)'));
    ticker = setInterval(() => { if (now() - from >= HOUR) render(); }, 30000);
  }
  // Repos pas fini : le temps restant et le bouton gris, rien d'autre (Pointage.restCard)
  if (last && typeof restBannerX === 'function') { const b = restBannerX(); if (b && b.waitUntil > t) { restCardX(col, b, m, summary ? null : last); return; } }
  // Journées sans mission : dans la cloche « À voir », comme Android (plus de bandeau ici)
  const sw = typeof restBannerX !== 'function' && typeof sansWarnLine === 'function' ? sansWarnLine() : null; if (sw) col.append(sw);
  if (!m && Store.bool('quickStart') && typeof quickStartViews === 'function') return quickStartViews(col);
  if (!m && typeof noMissionCard === 'function') return noMissionCard(col);
  // Bonjour + mission (recopié de Pointage.greeting)
  const today = dateOf(t), tomorrow = addDays(today, 1);
  const hello = (new Date().getHours() >= 5 && new Date().getHours() <= 17 ? 'Bonjour' : 'Bonsoir') + (Store.str('prenom') ? ' ' + Store.str('prenom') : '');
  const g = el('div', { class: 'card', style: 'padding:12px 16px 4px;gap:2px' }, el('div', { style: 'font-size:19px;font-weight:700' }, hello));
  if (m) {
    const sal = Store.str('profil') === 'salarie';
    g.append(el('div', { style: 'font-size:16px;font-weight:600;padding-top:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis' }, sal ? (m.societe || m.contrat) : (m.societe || m.agence)));
    const saved = Store.daysOn(iso(today))[0];
    const via = sal ? (m.contrat || '') : (m.societe ? 'via ' + m.agence : '');
    const prise = saved && saved.repos && !(saved.start > 0) ? 'repos aujourd\'hui' : m.startTime ? 'prise de poste ' + m.startTime : '';
    const sub = [via, prise, m.equipage ? 'double équipage' : ''].filter(Boolean).join(' · ');
    if (sub) g.append(el('div', { style: 'font-size:13px;color:var(--muted)' }, sub));
    const sd = m.startDate ? parseDate(m.startDate) : null;
    const hint = sd && sd > today ? 'Ta mission commence le ' + sd.getDate() + '/' + String(sd.getMonth() + 1).padStart(2, '0')
      : covers(m, today) && !worksOn(m, today) ? 'Jour de repos dans ta mission' : !worksOn(m, today) ? 'Jour non prévu dans ta mission' : null;
    if (hint) g.append(el('div', { style: 'font-size:13px;font-weight:600;color:var(--accentText)' }, hint));
  } else g.append(el('div', { style: 'font-size:16px;font-weight:600;padding-top:4px' }, 'Sans mission'));
  g.append(el('div', { style: 'text-align:right' }, el('button', { class: 'link', onclick: () => push(MissionPicker) }, 'Changer')));
  col.append(g);
  if (typeof startCardX === 'function') return startCardX(col, m, today, tomorrow);
  // Commencer (recopié de Pointage.startCard)
  const sc = el('div', { class: 'card', style: 'padding:20px;gap:12px' },
    el('div', { style: 'font-size:14px;color:var(--muted)' }, longDate(new Date())),
    el('div', { style: 'font-size:24px;font-weight:700' }, 'Commencer ma journée'));
  const bn = m ? (ferieBanner(m, today) || endBanner(m, today)) : null; if (bn) sc.append(bn);
  sc.append(el('button', { class: 'btn primary', onclick: () => { if (!m) return push(MissionPicker); Service.start(m); render(); } }, icon('hammers'), 'Début de service'),
    el('div', { class: 'caption', style: 'color:var(--faint)' }, 'Heure de l\'appui, modifiable dans la journée.'));
  if (m) {
    const next = worksOn(m, tomorrow) ? null : Store.missions().find(x => x.id !== m.id && !x.temp && !x.closed && worksOn(x, tomorrow));
    const tSaved = Store.daysOn(iso(tomorrow))[0];
    if (next) sc.append(el('div', { class: 'caption', style: 'color:var(--muted)' }, 'Demain : ' + [(next.societe || next.agence) + (next.societe ? ' (' + next.agence + ')' : ''), next.startTime ? 'prise de poste ' + next.startTime : ''].filter(Boolean).join(' · ')));
    else if (covers(m, tomorrow) && !worksOn(m, tomorrow) && !(tSaved && tSaved.start > 0)) sc.append(el('div', { class: 'caption', style: 'color:var(--muted)' }, 'Demain : repos prévu dans ta mission.'));
  }
  col.append(sc);
}

/** Férié aujourd'hui ou demain (recopié de Pointage.ferieBanner) */
function ferieBanner(m, today) {
  const pick = [[today, 'Aujourd\'hui'], [addDays(today, 1), 'Demain']].find(x => Feries.name(x[0])); if (!pick) return null;
  const [d, quand] = pick; const saved = Store.daysOn(iso(d))[0];
  if (saved && saved.start > 0) return null;
  const chome = !!(saved && saved.repos), planned = worksOn(m, d), f = ferieChome(d);
  const pay = !f ? 'non payé (hors mission)' : !f.paid ? 'non payé' : chome ? dur(f.minutes * MIN) + ' payées' : dur(f.minutes * MIN) + ' payées si chômé';
  const sub = chome ? 'Chômé · ' + pay : planned ? 'Prévu travaillé dans ta mission · ' + pay : 'Pas prévu dans ta mission · ' + pay;
  const dd = String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0');
  const b = el('div', { class: 'fband' }, el('div', { class: 'a' }, quand + ' ' + dd + ' : férié (' + Feries.name(d) + ')'), el('div', { class: 'b' }, sub));
  if (planned && !saved) { b.style.paddingBottom = '4px'; b.append(el('div', { style: 'text-align:right' }, el('button', { class: 'link', onclick: () => { Store.saveDay({ date: iso(d), missionId: m.id, start: 0, end: null, pauses: [], sortiIdf: null, repos: true, repasMode: null, decouche: null, removed: [], added: [], n: 1, carte: 0 }); render(); } }, 'Je ne travaille pas'))); }
  return b;
}
/** Dernier jour de la mission (recopié de Pointage.endBanner) */
function endBanner(m, today) {
  if (!m.endDate || m.endDate !== iso(today)) return null;
  return el('div', { style: 'background:var(--card2);border-radius:12px;padding:9px 12px 4px' },
    el('div', { style: 'font-size:14px;font-weight:600' }, 'Dernier jour de ta mission'),
    el('div', { style: 'font-size:13px;color:var(--muted)' }, [m.societe, 'fin du contrat aujourd\'hui'].filter(Boolean).join(' · ')),
    el('div', { style: 'text-align:right' }, el('button', { class: 'link', onclick: () => push(() => typeof Prolonger === 'function' ? Prolonger(m.id) : MissionEdit(m.id)) }, 'Prolonger')));
}

function serviceCard(col, d) {
  const m = Store.mission(d.missionId);
  const t = now();
  col.append(el('div', { class: 'card' },
    el('div', { class: 'muted' }, 'En service depuis ' + hm(d.start) + ' · ' + missionName(m)),
    el('div', { class: 'huge' }, dur(workedMs(d, t))),
    el('div', { class: 'tiles' },
      tile('Amplitude', dur(t - d.start)), tile('Pauses', dur(pausesMs(d, t))), tile('Nuit 21h–6h', dur(nightMs(d, t)))),
    typeof pausesLigne === 'function' ? pausesLigne(d, t) : null,
    el('button', { class: 'btn secondary', onclick: () => push(PauseScreen) }, nextPauseMinutes() ? 'Pause 2 sur 2 · ' + nextPauseMinutes() + ' min' : 'Pause'),
    el('button', { class: 'btn primary', onclick: () => endFlow() }, 'Fin de service')));
  col.append(paniersCard(d, false));
  ticker = setInterval(render, 30000);
}

function pauseCard(col, d) {
  const p = runningPause(d); const t = now();
  const endAt = p.start + p.planned * MIN; const left = endAt - t;
  col.append(el('div', { class: 'card', style: 'text-align:center' },
    el('div', { class: 'muted' }, 'En pause depuis ' + hm(p.start)),
    el('div', { class: 'huge' }, left > 0 ? mmss(left) : '+' + mmss(-left)),
    el('div', { class: 'muted small' }, left > 0 ? 'fin prévue à ' + hm(endAt) : 'pause terminée à ' + hm(endAt)),
    typeof pausesPendant === 'function' ? pausesPendant(d, t) : null,
    el('button', { class: 'btn primary', onclick: () => { Service.endPause(); render(); } }, 'Reprendre'),
    el('button', { class: 'btn secondary', onclick: () => endFlow() }, 'Fin de service')));
  ticker = setInterval(render, 1000);
}

function tile(l, v) { return el('div', { class: 'tile' }, el('div', { class: 'l' }, l), el('div', { class: 'v' }, v)); }

function hoursCard(d, end) {
  const w = weekAgence(d);
  return el('div', { class: 'card' },
    el('div', { class: 'row' }, el('div', { class: 'grow muted small' }, 'Heures du jour'),
      el('button', { class: 'link', style: 'padding:0;min-height:0', onclick: () => { state.sub = 1; HV.month = false; HV.woff = 0; render(); window.scrollTo(0, 0); } }, 'Voir la semaine ›')),
    el('div', { class: 'big' }, dur(workedMs(d, end))),
    el('div', { class: 'tiles' }, tile('Amplitude', dur(end - d.start)), tile('Pauses', dur(pausesMs(d, end))), tile('Nuit 21h–6h', dur(nightMs(d, end)))),
    el('div', { class: 'row', style: 'background:var(--card2);border-radius:12px;padding:8px 12px' },
      el('div', { class: 'grow bold small' }, 'Semaine (' + w.agence + ') jusqu\'ici'), el('div', { class: 'bold small' }, dur(w.total) + ' / 35 h')));
}

// ---------- Choisir la mission
function MissionPicker() {
  const col = el('div', { class: 'col' });
  col.append(backHeader(Store.salarie() ? 'Mon employeur' : 'Ma mission'));
  const list = Store.missions().filter(m => !m.closed && !m.temp);
  const cur = Store.currentMission();
  if (list.length) col.append(el('div', { class: 'rows' }, ...list.map(m =>
    el('div', { class: 'rowi click', onclick: () => { Store.set('currentMission', m.id, 's'); pop(); } },
      el('div', { class: 'grow' }, el('div', { class: 'bold' }, missionName(m)), el('div', { class: 'sub' }, m.contrat ? m.agence : 'via ' + m.agence)),
      el('button', { class: 'link', style: 'padding:0 6px', onclick: e => { e.stopPropagation(); state.medit = null; push(() => MissionEdit(m.id)); } }, 'Modifier'),
      cur && cur.id === m.id ? el('span', { class: 'bold', style: 'color:var(--accentText)' }, '✓') : null))));
  const sal = Store.salarie();
  const a = el('input', { class: 'in', placeholder: sal ? 'Employeur' : 'Agence' });
  const s = el('input', { class: 'in', placeholder: 'Société' });
  col.append(el('div', { class: 'section' }, sal ? 'Nouvel employeur' : 'Nouvelle mission'),
    el('div', { class: 'card' }, a, sal ? null : s,
      el('button', { class: 'btn primary', onclick: () => {
        if (!a.value.trim()) return toast(sal ? 'Écris l\'employeur' : 'Écris l\'agence');
        const m = newMission(a.value.trim(), sal ? a.value.trim() : s.value.trim(), sal);
        Store.saveMission(m); Store.set('currentMission', m.id, 's'); pop();
      } }, 'Enregistrer')));
  return col;
}

// ---------- Réglages : sauvegarde, restauration, thème
function Reglages() {
  const col = el('div', { class: 'col' });
  col.append(backHeader('Réglages'));
  col.append(el('div', { class: 'section' }, 'Sauvegarde'));
  const last = Store.str('lastExport');
  col.append(el('div', { class: 'card' },
    el('div', { class: 'muted small' }, last ? 'Dernière sauvegarde : ' + last.split('-').reverse().join('/') : 'Aucune sauvegarde pour l\'instant'),
    el('button', { class: 'btn primary', onclick: saveFile }, 'Sauvegarder'),
    el('div', { class: 'caption' }, 'Choisis « Enregistrer dans Fichiers », puis un dossier (par ex. iCloud Drive › PayeCheck). Le fichier marche aussi sur l\'appli Android.'),
    el('button', { class: 'btn secondary', onclick: restoreFile }, 'Restaurer une sauvegarde')));
  if (typeof Agencies === 'function') col.append(el('div', { class: 'section' }, 'Missions'), el('div', { class: 'rows' }, el('div', { class: 'rowi click', onclick: () => push(Agencies) }, el('div', { class: 'grow', style: 'font-size:16px' }, 'Agences et sociétés'), el('span', { style: 'color:var(--faint);display:inline-flex' }, icon('chevR', 18)))));
  col.append(el('div', { class: 'section' }, 'Apparence'));
  const ch = el('div', { class: 'seg' });
  [['auto', 'Auto'], ['dark', 'Sombre'], ['light', 'Clair']].forEach(([v, l]) =>
    ch.append(el('button', { class: Store.str('theme', 'auto') === v ? 'on' : '', onclick: () => { Store.set('theme', v, 's'); render(); } }, l)));
  col.append(el('div', { class: 'card', style: 'padding:16px 16px 10px' }, el('div', { style: 'font-size:16px' }, 'Thème'), ch, el('div', { class: 'caption' }, 'Auto : suit le mode sombre ou clair du téléphone')));
  if (typeof reglagesMoi === 'function') col.append(...reglagesMoi(), ...reglagesCalculs());
  if (typeof reglagesAide === 'function') col.append(...reglagesAide());
  col.append(el('div', { class: 'caption', style: 'text-align:center' }, 'PayeCheck pour iPhone · version web 15'));
  return col;
}

function backupJson(photos = {}) {
  const t = new Date();
  Store.set('lastExport', iso(t), 's');
  return JSON.stringify({ app: 'PayeCheck', format: 2, date: iso(t), time: hm(t.getTime()), data: Store.all(), photos }, null, 1);
}
async function saveFile() {
  const name = 'PayeCheck-' + iso(new Date()) + '.json';
  const blob = new Blob([backupJson(typeof Photos === 'object' && Photos.exportAll ? await Photos.exportAll() : {})], { type: 'application/json' });
  const file = new File([blob], name, { type: 'application/json' });
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: name }); render(); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  const a = el('a', { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click(); a.remove();
  render();
}
function restoreFile() {
  const inp = el('input', { type: 'file', accept: '.json,application/json' });
  inp.addEventListener('change', async () => {
    const f = inp.files[0]; if (!f) return;
    try {
      const o = JSON.parse(await f.text());
      if (o.app !== 'PayeCheck' || !o.data || typeof o.data !== 'object') throw new Error('x');
      sheet('Restaurer cette sauvegarde ?', 'Sauvegarde du ' + (o.date || '?') + '. Elle remplace tout ce qui est dans l\'appli.', [
        { label: 'Restaurer', kind: 'primary', go: async () => { Store.write(o.data); if (o.photos && typeof o.photos === 'object' && Object.keys(o.photos).length && typeof Photos === 'object' && Photos.importAll) await Photos.importAll(o.photos); state.stack = []; state.ob = null; toast('Sauvegarde restaurée'); render(); } },
        { label: 'Annuler', kind: 'link' },
      ]);
    } catch (e) { toast('Ce fichier n\'est pas une sauvegarde PayeCheck'); }
  });
  inp.click();
}

// ---------- Démarrage
document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', render);
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
document.addEventListener('DOMContentLoaded', render);
