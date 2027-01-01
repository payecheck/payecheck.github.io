/* PayeCheck web — lot 2 : Heures (semaine, mois), Paniers, formules de pause, correction d'une journée.
 * Règles recopiées du code Android (Heures.kt, Paniers.kt, Week.kt, HeuresUi.kt). */
'use strict';

// ---------- Fériés (Heures.kt › Feries)
const Feries = {
  easter(y) {
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(y, month - 1, day);
  },
  of(y) {
    const p = this.easter(y), o = {};
    const put = (d, n) => o[iso(d)] = n;
    put(new Date(y, 0, 1), "Jour de l'an"); put(addDays(p, 1), 'Lundi de Pâques'); put(new Date(y, 4, 1), 'Fête du travail');
    put(new Date(y, 4, 8), 'Victoire 1945'); put(addDays(p, 39), 'Ascension'); put(addDays(p, 50), 'Lundi de Pentecôte');
    put(new Date(y, 6, 14), 'Fête nationale'); put(new Date(y, 7, 15), 'Assomption'); put(new Date(y, 10, 1), 'Toussaint');
    put(new Date(y, 10, 11), 'Armistice'); put(new Date(y, 11, 25), 'Noël');
    return o;
  },
  name(day) { return this.of(day.getFullYear())[iso(day)] || null; },
};

// ---------- Missions : jours prévus (Store.kt › Mission)
function covers(m, day) {
  if (m.startDate && parseDate(m.startDate) > day) return false;
  if (m.endDate && parseDate(m.endDate) < day) return false;
  return true;
}
function worksOn(m, day) { if (!covers(m, day)) return false; const bit = (day.getDay() + 6) % 7; return ((m.workDays >> bit) & 1) === 1; }
function agenceOf(d) { const m = Store.mission(d.missionId); return (m && m.agence) || 'Sans agence'; }

// ---------- Heures : 35 h par semaine et par agence, +25 % jusqu'à 43 h, +50 % au-delà
const H35 = 35 * HOUR, H43 = 43 * HOUR;
function weeks(from, to) {
  const first = monday(from), last = addDays(monday(to), 6);
  const groups = {};
  for (const d of Store.days()) {
    if (!(d.start > 0)) continue;
    const date = parseDate(d.date); if (date < first || date > last) continue;
    const k = iso(monday(date)) + '|' + agenceOf(d);
    (groups[k] = groups[k] || []).push(d);
  }
  return Object.keys(groups).sort().map(k => {
    const [mon, agence] = k.split('|'); let acc = 0;
    const days = groups[k].sort((a, b) => a.start - b.start).map(d => {
      const w = workedMs(d);
      const normal = Math.max(0, Math.min(acc + w, H35) - acc);
      const s25 = Math.max(0, Math.min(acc + w, H43) - Math.max(acc, H35));
      const s50 = Math.max(0, acc + w - Math.max(acc, H43));
      acc += w;
      return { date: parseDate(d.date), day: d, agence, worked: w, normal, s25, s50, night: nightMs(d) };
    });
    const sum = f => days.reduce((s, x) => s + x[f], 0);
    return { monday: parseDate(mon), agence, days, worked: sum('worked'), normal: sum('normal'), s25: sum('s25'), s50: sum('s50') };
  });
}
function monthDays(y, mo) {
  const from = new Date(y, mo, 1), to = new Date(y, mo + 1, 0);
  return weeks(from, to).flatMap(w => w.days).filter(x => x.date >= from && x.date <= to).sort((a, b) => a.day.start - b.day.start);
}
const FERIE_DEFAULT_MIN = 7 * 60;
/** Férié payé sans être travaillé : pendant une mission un jour prévu, ou entre deux jours travaillés chez le même client */
function ferieChome(day) {
  const name = Feries.name(day); if (!name) return null;
  if (Store.daysOn(iso(day)).some(d => d.start > 0)) return null;
  const missions = Store.missions();
  let m = missions.find(x => worksOn(x, day));
  if (!m) {
    const b = Store.daysOn(iso(addDays(day, -1))).find(d => d.start > 0), a = Store.daysOn(iso(addDays(day, 1))).find(d => d.start > 0);
    if (b && a) { const mb = Store.mission(b.missionId), ma = Store.mission(a.missionId); if (mb && ma && mb.societe.toLowerCase() === ma.societe.toLowerCase()) m = mb; }
  }
  if (!m) return null;
  const set = Store.get('ferie_' + iso(day));
  if (m.contrat) {
    const start = m.startDate ? parseDate(m.startDate) : null;
    const premierMai = day.getMonth() === 4 && day.getDate() === 1;
    if (!premierMai && start && addMonths(start, 3) > day && set === undefined) return { date: day, name, minutes: 0, paid: false, agence: m.agence || 'Sans agence' };
  }
  const min = set === undefined ? FERIE_DEFAULT_MIN : set;
  return { date: day, name, minutes: Math.max(0, min), paid: min >= 0, agence: m.agence || 'Sans agence' };
}
function addMonths(day, n) { const d = new Date(day); d.setMonth(d.getMonth() + n); return d; }

// ---------- Paniers (Paniers.kt) — convention collective IDCC 16, barème 2026 avenant 81
const Paniers = {
  DEFAULTS: { repas: 1636, unique: 1007, uniqueNuit: 981, special: 442, casse: 887, gd1: 5231, gd2: 6867 },
  MAX_AMPLITUDE: 15 * HOUR,
  ADDABLE: [['midi', 'Repas midi', 'repas'], ['soir', 'Repas soir', 'repas'], ['unique', 'Repas unique', 'unique'], ['casse', 'Casse-croûte', 'casse'], ['special', 'Indemnité spéciale', 'special'], ['gd', 'Grand déplacement · 1 repas', 'gd1']],
  OK: 0, EN_COURS: 1, POSSIBLE: 2, NON: 3, RETIRE: 4,
  b(k) { const v = Store.get('bareme_' + k); return typeof v === 'number' ? v : this.DEFAULTS[k]; },
  euros(c) { return Math.floor(c / 100) + ',' + pad(c % 100) + ' €'; },
  baseMode(d, m) { return d.repasMode || (m && m.repas) || 'repas'; },
  mode(d, m) { const b = this.baseMode(d, m); return b === 'unique' && d.sortiIdf === true ? 'repas' : b; },
  fmt(h, m) { return m === 0 ? h + 'h' : h + 'h' + pad(m); },
  wins(d, h1, m1, h2, m2) { const f = dateOf(d.start); return [f, addDays(f, 1)].map(x => ({ start: at(x, h1, m1), end: at(x, h2, m2), label: this.fmt(h1, m1) + ' → ' + this.fmt(h2, m2) })); },
  longPauseIn(d, w, t) { return (d.pauses || []).some(p => Math.min(p.end ?? t, w.end) - Math.max(p.start, w.start) >= HOUR); },
  meal(d, key, label, cents, list, t, place) {
    const end = d.end ?? t, main = list[0];
    for (const w of list) if (d.start <= w.start && end >= w.end) {
      if (place && this.longPauseIn(d, w, t)) return { key, label, cents, state: this.NON, info: "Pause d'1 h ou plus pendant " + w.label, winStart: w.start, winEnd: w.end };
      return { key, label, cents, state: this.OK, info: 'Ta journée couvre ' + w.label, winStart: w.start, winEnd: w.end };
    }
    if (d.end == null) for (const w of list) if (d.start <= w.start && t < w.end && w.end <= d.start + this.MAX_AMPLITUDE) {
      const st = t >= w.start ? this.EN_COURS : this.POSSIBLE;
      return { key, label, cents, state: st, info: st === this.EN_COURS ? "Reste en service jusqu'à " + hm(w.end) : 'Si ta journée couvre ' + w.label, winStart: w.start, winEnd: w.end };
    }
    return { key, label, cents, state: this.NON, info: 'Ta journée ne couvre pas ' + main.label, winStart: main.start, winEnd: main.end };
  },
  mealNightMs(d, t) {
    const end = d.end ?? t; let total = 0;
    for (let day = addDays(dateOf(d.start), -1); day <= dateOf(end); day = addDays(day, 1)) {
      const ns = at(day, 22, 0), ne = at(addDays(day, 1), 7, 0);
      total += overlap(d.start, end, ns, ne);
      for (const p of d.pauses || []) total -= overlap(Math.max(p.start, d.start), Math.min(p.end ?? t, end), ns, ne);
    }
    return total;
  },
  compute(d, t = now()) {
    if (!(d.start > 0)) return [];
    const m = Store.mission(d.missionId); if (m && m.temp) return [];
    const b = k => this.b(k), out = [];
    const away = m && m.type !== 'regionale', intl = m && m.type === 'internationale';
    const regle = (m && m.regle) || 'convention', horaires = regle === 'horaires';
    const prise = regle === 'prise' ? ((m && m.prise) || []) : [];
    const hmOf = (v, dh, dm) => { if (horaires && v && /^\d\d:\d\d$/.test(v)) { const [h, mm] = v.split(':').map(Number); return [h, mm]; } return [dh, dm]; };
    const [a1, a2] = hmOf(m && m.midiDeb, 11, 45), [a3, a4] = hmOf(m && m.midiFin, 14, 15), [b1, b2] = hmOf(m && m.soirDeb, 18, 45), [b3, b4] = hmOf(m && m.soirFin, 21, 15);
    const dePrise = x => prise.includes(x.key) ? { ...x, state: this.OK, info: "Acquis dès la prise de poste (règle de l'entreprise)" } : x;
    const regleInfo = x => horaires && x.state === this.OK ? { ...x, info: x.info + " (règle de l'entreprise)" } : x;
    const midi = dePrise(regleInfo(this.meal(d, 'midi', 'Repas midi', b('repas'), this.wins(d, a1, a2, a3, a4), t, false)));
    const soir = dePrise(regleInfo(this.meal(d, 'soir', 'Repas soir', b('repas'), this.wins(d, b1, b2, b3, b4), t, false)));
    if (away && d.decouche === true) {
      const n = [midi, soir].filter(x => x.state === this.OK).length;
      let c = n >= 2 ? b('gd2') : b('gd1'); if (intl) c = Math.round(c * 1.18);
      out.push({ key: 'gd', label: 'Grand déplacement · ' + (n >= 2 ? '2 repas' : '1 repas'), cents: c, state: this.OK, info: 'Découché' + (intl ? ' · international +18 %' : '') });
      return this.applyRemoved(d, this.applyAdded(d, out));
    }
    const nuit = Math.floor(this.mealNightMs(d, t) / MIN) >= 4 * 60;
    if (nuit) out.push({ key: 'nuit', label: 'Repas unique de nuit', cents: b('uniqueNuit'), state: this.OK, info: '4 h ou plus entre 22h et 7h' });
    if (new Date(d.start).getHours() < 5 && !nuit) out.push({ key: 'casse', label: 'Casse-croûte', cents: b('casse'), state: this.OK, info: 'Début à ' + hm(d.start) + ', avant 5h' });
    else if (prise.includes('casse')) out.push({ key: 'casse', label: 'Casse-croûte', cents: b('casse'), state: this.OK, info: "Acquis dès la prise de poste (règle de l'entreprise)" });
    const mode = this.mode(d, m);
    if (mode === 'unique') { const best = [midi, soir].sort((x, y) => x.state - y.state)[0]; out.push({ ...best, key: 'unique', label: 'Repas unique', cents: b('unique') }); }
    else if (mode === 'place') {
      out.push(dePrise(this.meal(d, 'midi', 'Indemnité spéciale midi', b('special'), this.wins(d, 11, 0, 14, 30), t, true)));
      out.push(dePrise(this.meal(d, 'soir', 'Indemnité spéciale soir', b('special'), this.wins(d, 18, 30, 22, 0), t, true)));
    } else { out.push(midi); out.push(soir); }
    if (away && d.end == null && d.decouche == null) out.push({ key: 'gd', label: 'Découché', cents: b('gd1'), state: this.POSSIBLE, info: 'Question en fin de service' });
    return this.applyRemoved(d, this.applyAdded(d, out));
  },
  applyAdded(d, list) {
    const out = list.slice();
    for (const k of d.added || []) {
      const def = this.ADDABLE.find(x => x[0] === k); if (!def) continue;
      const i = out.findIndex(x => x.key === k);
      const p = { key: k, label: i >= 0 ? out[i].label : def[1], cents: i >= 0 ? out[i].cents : this.b(def[2]), state: this.OK, info: 'Ajouté à la main (accordé ce jour-là)' };
      if (i >= 0) out[i] = p; else out.push(p);
    }
    return out;
  },
  applyRemoved(d, list) { return list.map(x => (d.removed || []).includes(x.key) && x.state === this.OK ? { ...x, state: this.RETIRE } : x); },
  total(list) { return list.filter(x => x.state === this.OK).reduce((s, x) => s + x.cents, 0); },
};

// ---------- Carte « Paniers du jour » (PaniersUi.card) — showRule = false sur l'onglet Jour
function paniersCard(d, showRule = true) {
  const list = Paniers.compute(d).filter(p => p.state !== Paniers.NON), live = d.end == null;
  const wrap = el('div', { class: 'col', style: 'gap:8px' });
  wrap.append(el('div', { class: 'row', style: 'margin:6px 4px -2px' }, el('div', { class: 'grow section', style: 'margin:0' }, 'Paniers du jour'),
    el('div', { class: 'bold', style: 'color:' + (live ? 'var(--muted)' : 'var(--accentText)') }, (live ? 'acquis ' : 'total ') + Paniers.euros(Paniers.total(list)))));
  if (!list.length) wrap.append(el('div', { class: 'muted', style: 'font-size:14px' }, live ? "Aucun panier possible aujourd'hui." : 'Aucun panier pour cette journée.'));
  const m = Store.mission(d.missionId);
  if (m && showRule && typeof regleLabel === 'function') wrap.append(el('div', { class: 'row', style: 'gap:4px' },
    el('div', { class: 'grow caption', style: 'color:var(--muted);padding-left:4px' }, 'Règle : ' + regleLabel(m).toLowerCase()),
    el('button', { class: 'link', onclick: () => push(() => MissionEdit(m.id)) }, 'Modifier')));
  const stateTxt = s => s === Paniers.OK ? ['✓ acquis', 'var(--green)'] : s === Paniers.EN_COURS ? ['en cours', 'var(--accentText)'] : s === Paniers.POSSIBLE ? ['possible', 'var(--muted)'] : s === Paniers.RETIRE ? ['retiré', 'var(--faint)'] : ['non', 'var(--faint)'];
  list.forEach(p => {
    const [t, c] = stateTxt(p.state), dim = p.state !== Paniers.OK && p.state !== Paniers.EN_COURS;
    const bg = p.state === Paniers.EN_COURS ? 'background:var(--warnBg);box-shadow:inset 0 0 0 1px var(--accent)' : p.state === Paniers.POSSIBLE ? 'background:var(--card);border:1px dashed var(--border)' : 'background:var(--card);box-shadow:inset 0 0 0 1px var(--line)';
    wrap.append(el('div', { class: 'row click', style: 'gap:12px;border-radius:14px;padding:10px 16px;min-height:56px;cursor:pointer;' + bg, onclick: () => typeof PanierDetail === 'function' ? push(() => PanierDetail(p.key, dayKey(d))) : null },
      el('div', { class: 'grow' }, el('div', { class: 'bold', style: 'font-size:16px;' + (dim ? 'color:var(--muted)' : '') }, p.label), el('div', { class: 'caption', style: 'color:var(--muted)' }, p.info)),
      el('div', { style: 'text-align:right' }, el('div', { class: 'bold', style: 'font-size:16px;' + (dim ? 'color:var(--muted)' : '') }, Paniers.euros(p.cents)), el('div', { class: 'small bold', style: 'color:' + c }, t))));
  });
  const possibles = Paniers.ADDABLE.filter(([k]) => !list.some(p => p.key === k && p.state === Paniers.OK));
  if (possibles.length) { wrap.append(el('button', { class: 'dashed', style: 'min-height:48px', onclick: () => addPanier(d, possibles) }, '+ Ajouter un panier'));
    wrap.append(el('div', { class: 'caption' }, 'Pour un panier accordé exceptionnellement ce jour-là.')); }
  return wrap;
}
function saveDayChange(d, f) { const x = Store.dayMap()[dayKey(d)]; if (!x) return; f(x); Store.saveDay(x); render(); }
function addPanier(d, possibles = Paniers.ADDABLE) {
  sheet('Ajouter un panier', 'Accordé exceptionnellement ce jour-là.', [
    ...possibles.map(([k, l, bk]) => ({ label: l + ' · ' + Paniers.euros(Paniers.b(bk)), go: () => saveDayChange(d, x => { x.added = [...new Set([...(x.added || []), k])]; x.removed = (x.removed || []).filter(r => r !== k); }) })),
    { label: 'Annuler', kind: 'link' }]);
}

// ---------- Formules de pause (PauseChoice)
const FORMULA = { NONE: 0, F45: 1, F15_30: 2, F30_30: 3, F60: 4, F30: 5 };
function formulaFirst(f) { return f === FORMULA.F15_30 ? 15 : f === FORMULA.F30_30 ? 30 : f === FORMULA.F60 ? 60 : f === FORMULA.F30 ? 30 : 45; }
function nextPauseMinutes() { const f = Store.get('formula', 0), s = Store.get('formulaStep', 0); return (f === FORMULA.F15_30 || f === FORMULA.F30_30) && s === 1 ? 30 : null; }
function PauseScreen() {
  const col = el('div', { class: 'col' });
  col.append(backHeader('Pause'));
  const next = nextPauseMinutes();
  if (next) {
    col.append(el('div', { class: 'band green', style: 'align-self:flex-start' }, '✓ 1re pause faite'),
      el('div', { style: 'font-size:24px;font-weight:700' }, 'Pause 2 sur 2'),
      el('div', { class: 'card', style: 'text-align:center;background:var(--warnBg);box-shadow:inset 0 0 0 2px var(--accent)' },
        el('div', { class: 'huge', style: 'color:var(--accentText)' }, next + ' min'), el('div', { class: 'small', style: 'color:var(--warnText)' }, 'fin à ' + hm(now() + next * MIN))),
      el('div', { class: 'caption', style: 'text-align:center' }, 'Tout repart à zéro après cette pause.'),
      el('button', { class: 'btn primary', onclick: () => { Service.startPause(next, null); pop(); } }, 'Démarrer la pause'),
      el('button', { class: 'link', onclick: () => { Store.set('formula', 0, 'i'); Store.set('formulaStep', 0, 'i'); render(); } }, 'Changer de formule'));
    return col;
  }
  const sel = state.pauseSel ?? FORMULA.F45;
  col.append(el('div', { style: 'font-size:22px;font-weight:700' }, 'Choisis ta formule de pause'));
  [[FORMULA.F15_30, '15 + 30 min', '15 maintenant, 30 ensuite'], [FORMULA.F30_30, '30 + 30 min', '30 maintenant, 30 ensuite'], [FORMULA.F30, '30 min', 'en une seule fois'], [FORMULA.F45, '45 min', 'en une seule fois'], [FORMULA.F60, '1 h', 'en une seule fois']]
    .forEach(([f, t, s]) => col.append(el('div', { class: 'card', style: 'cursor:pointer;flex-direction:row;align-items:center;padding:12px 16px;' + (f === sel ? 'background:var(--warnBg);box-shadow:inset 0 0 0 1px var(--accent)' : 'background:var(--card2)'), onclick: () => { state.pauseSel = f; render(); } },
      el('div', { class: 'grow' }, el('div', { style: 'font-size:20px;font-weight:800;color:' + (f === sel ? 'var(--accentText)' : 'var(--text)') }, t), el('div', { class: 'small muted' }, s)),
      f === sel ? el('span', { class: 'bold', style: 'color:var(--accentText);font-size:20px' }, '✓') : null)));
  const first = formulaFirst(sel), two = sel === FORMULA.F15_30 || sel === FORMULA.F30_30;
  col.append(el('div', { class: 'small muted', style: 'text-align:center' }, (two ? 'Pause 1 sur 2 : ' : 'Pause : ') + first + ' min · fin à ' + hm(now() + first * MIN)),
    el('div', { class: 'caption', style: 'text-align:center' }, 'La plus longue est toujours la dernière'),
    el('button', { class: 'btn primary', onclick: () => { Service.startPause(first, sel); state.pauseSel = null; pop(); } }, 'Valider'));
  return col;
}

// ---------- Fin de service : découché, puis Île-de-France (repas unique)
function endFlow() {
  const d = Store.activeDay(); if (!d) return; const p = runningPause(d);
  const m = Store.mission(d.missionId);
  const msg = p ? 'Fin de service à ' + hm(p.start) + ' (début de ta coupure).' : 'Fin de service à ' + hm(now()) + '.';
  const finish = (idf, dec) => { Service.end(idf, dec); render(); window.scrollTo(0, 0); };
  const askIdf = dec => {
    if (Paniers.baseMode(d, m) === 'unique') sheet("Es-tu sorti de l'Île-de-France aujourd'hui ?", 'Si oui, ce jour passe au repas classique (' + Paniers.euros(Paniers.b('repas')) + ') au lieu du repas unique. Sinon, rien ne change.',
      [{ label: 'Non', go: () => finish(false, dec) }, { label: 'Oui, sorti', kind: 'primary', go: () => finish(true, dec) }]);
    else finish(null, dec);
  };
  sheet('Terminer ta journée ?', msg, [
    { label: 'Terminer', kind: 'primary', go: () => {
      if (m && m.type !== 'regionale') sheet('Tu découches ce soir ?', 'Si oui : grand déplacement à la place des repas du jour (1 repas ' + Paniers.euros(Paniers.b('gd1')) + ', 2 repas ' + Paniers.euros(Paniers.b('gd2')) + ').',
        [{ label: 'Non, je rentre', go: () => askIdf(false) }, { label: 'Oui, découché', kind: 'primary', go: () => finish(null, true) }]);
      else askIdf(null);
    } },
    { label: 'Annuler', kind: 'link' },
  ]);
}

// ---------- Onglet Heures (recopié de HeuresUi.kt, Week.kt, MonthView)
const HV = { month: false, woff: 0, moff: 0 };
const MOIS_C = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
function dayMonth(d) { return d.getDate() + ' ' + MOIS_C[d.getMonth()]; }
function rangeLabel(from, to) { return dayMonth(from) + ' - ' + dayMonth(to || addDays(from, 6)); }
ICONS.calendar = '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>';
ICONS.chevR = '<path d="M9 6l6 6-6 6"/>';
function periodBar(label, canNext, onPrev, onNext) {
  return el('div', { class: 'pbar' },
    el('button', { class: 'icon-btn', 'aria-label': 'Période précédente', onclick: onPrev }, icon('back')),
    el('div', { class: 'pill', onclick: () => sheet('Afficher', null, [
      { label: 'Semaine', kind: HV.month ? 'secondary' : 'primary', go: () => { HV.month = false; render(); } },
      { label: 'Mois', kind: HV.month ? 'primary' : 'secondary', go: () => { HV.month = true; render(); } }]) },
      el('span', { style: 'color:var(--accentText);display:inline-flex' }, icon('calendar', 18)),
      el('span', { class: 'lbl' }, label), el('span', { class: 'badge sup' }, HV.month ? 'Mois' : 'Semaine')),
    el('button', { class: 'icon-btn', 'aria-label': 'Période suivante', onclick: () => { if (canNext) onNext(); }, style: canNext ? '' : 'color:var(--border)' }, icon('chevR')));
}
function colorTile(label, v, color) { return el('div', { class: 'tile' }, el('div', { class: 'l' }, el('span', { class: 'dot', style: 'background:var(' + color + ')' }), label.replace(/ /g, '\u00a0')), el('div', { class: 'v' }, dur(v))); }
function splitTiles(n, s25, s50) { return el('div', { class: 'tiles' }, colorTile('Normales', n, '--normal'), colorTile('Sup. +25 %', s25, '--s25'), colorTile('Sup. +50 %', s50, '--s50')); }
function segBar(n, s25, s50, minScale) {
  const w = n + s25 + s50, scale = Math.max(w, minScale);
  const part = (ms, c) => ms > 0 ? el('div', { style: 'flex:' + (ms / scale) + ' 0 0;background:var(' + c + ')' }) : null;
  return el('div', { class: 'segbar' }, part(n, '--normal'), part(s25, '--s25'), part(s50, '--s50'), scale - w > 0 ? el('div', { style: 'flex:' + ((scale - w) / scale) + ' 0 0' }) : null);
}
function badge(t, cls) { return el('span', { class: 'badge ' + cls }, t); }
function dayBadges(date, night) {
  const b = [];
  if (night >= 15 * MIN) b.push(badge('Nuit ' + dur(night), 'night'));
  if (date.getDay() === 0) b.push(badge('Dimanche', 'sup'));
  if (Feries.name(date)) b.push(badge('Férié', 'sup'));
  return b.length ? el('div', { class: 'row', style: 'gap:6px;flex-wrap:wrap' }, ...b) : null;
}
function listRow(title, sub, hl, mid, value, onClick, over = '') {
  return el('div', { class: 'lrow' + (hl ? ' hl' : '') + (onClick ? ' click' : ''), onclick: onClick || null },
    el('div', { class: 't' }, el('b', {}, title), el('span', {}, sub)),
    el('div', { class: 'mid' }, mid),
    value ? el('div', { class: 'val' + (over ? ' over' : ''), style: value.length > 6 ? 'font-size:13px' : '' }, value, over ? el('small', {}, over) : null) : null);
}
function agenceSplit(days) {
  const by = {}; days.forEach(x => (by[x.agence] = by[x.agence] || []).push(x));
  const names = Object.keys(by); if (names.length < 2) return null;
  const sorted = names.sort((a, b) => by[b].reduce((s, x) => s + x.worked, 0) - by[a].reduce((s, x) => s + x.worked, 0));
  const box = el('div', { class: 'col', style: 'gap:0;background:var(--card2);border-radius:12px;padding:2px 12px' },
    ...sorted.map((n, i) => { const l = by[n], sum = f => l.reduce((s, x) => s + x[f], 0);
      const det = [dur(sum('normal')) + ' norm.', sum('s25') > 0 ? dur(sum('s25')) + ' +25 %' : null, sum('s50') > 0 ? dur(sum('s50')) + ' +50 %' : null].filter(Boolean).join(' · ');
      return el('div', { class: 'row', style: 'padding:8px 0;' + (i ? 'border-top:1px solid var(--line)' : '') },
        el('div', { class: 'grow' }, el('div', { class: 'bold small' }, n), el('div', { class: 'caption', style: 'color:var(--muted)' }, det)),
        el('div', { class: 'bold', style: 'font-variant-numeric:tabular-nums' }, dur(sum('worked')))); }));
  return el('div', { class: 'col', style: 'gap:8px' }, foldButton('▾ Par agence · ' + (names.length <= 3 ? names.join(', ') : names.length + ' agences'), [box]), box);
}
function foldButton(more, hidden, less = '▴ Réduire') {
  let open = false;
  const b = el('button', { class: 'btn secondary', onclick: () => { open = !open; hidden.forEach(h => h.style.display = open ? '' : 'none'); b.textContent = open ? less : more; } }, more);
  hidden.forEach(h => h.style.display = 'none');
  return b;
}
/** Total des fériés : seulement à partir de 2 (un seul : sa pastille suffit) */
function ferieTotal(chomes, workedMs, nWorked) {
  const paid = chomes.filter(f => f.paid); if (paid.length + nWorked < 2) return null;
  const parts = []; if (paid.length) parts.push(dur(paid.reduce((s, f) => s + f.minutes * MIN, 0)) + ' payées'); if (nWorked) parts.push(dur(workedMs) + ' travaillées');
  return el('span', { class: 'pill2', style: 'background:var(--supBg);color:var(--supText);align-self:flex-start' }, (paid.length + nWorked > 1 ? 'Fériés : ' : 'Férié : ') + parts.join(' · '));
}
function headerLink(title, link, onClick) { return el('div', { class: 'hlink' }, el('div', { class: 'ttl' }, title), link ? el('button', { onclick: onClick }, link) : null); }
function Legende() {
  const col = el('div', { class: 'col' }); col.append(backHeader('Légende'));
  const line = (dot, t, s) => el('div', { class: 'rowi' }, dot, el('div', { class: 'grow' }, el('div', { class: 'bold' }, t), el('div', { class: 'sub' }, s)));
  const d = c => el('span', { class: 'dot', style: 'display:inline-block;width:12px;height:12px;border-radius:6px;background:var(' + c + ')' });
  col.append(el('div', { class: 'rows' }, line(d('--normal'), 'Normales', 'Jusqu\'à 35 h dans la semaine, par agence'), line(d('--s25'), 'Sup. +25 %', 'De la 36e à la 43e heure'), line(d('--s50'), 'Sup. +50 %', 'À partir de la 44e heure'),
    line(badge('Nuit', 'night'), 'Nuit', 'Travail entre 21h et 6h'), line(badge('Férié', 'sup'), 'Férié / Dimanche', 'À comparer avec ta fiche de paie'),
    line(el('span', { style: 'color:var(--red);font-weight:700' }, '+0h30'), 'Journée trop longue', 'Au-delà de 12 h, ou 10 h la nuit')));
  return col;
}

function HeuresView(col) { if (HV.month) monthView(col); else weekView(col); }

function weekView(col) {
  const today = dateOf(now()), mon = addDays(monday(today), HV.woff * 7), sun = addDays(mon, 6);
  col.append(periodBar(rangeLabel(mon, sun), HV.woff < 0, () => { HV.woff--; render(); }, () => { HV.woff++; render(); }));
  const days = [0, 1, 2, 3, 4, 5, 6].map(i => addDays(mon, i));
  const recs = days.map(d => Store.daysOn(iso(d)));
  const services = recs.flat().filter(d => d.start > 0);
  const total = services.reduce((s, d) => s + workedMs(d), 0);
  const nWorked = recs.filter(r => r.some(d => d.start > 0)).length;
  const ws = weeks(mon, sun); const byKey = {}; ws.flatMap(w => w.days).forEach(x => byKey[dayKey(x.day)] = x);
  const ags = [...new Set(ws.map(w => w.agence))];
  const card = el('div', { class: 'card', style: 'gap:8px' },
    el('div', { class: 'row', style: 'align-items:flex-start' }, el('div', { class: 'grow' }, el('div', { style: 'font-size:13px;color:var(--muted)' }, 'Heures de la semaine'), el('div', { style: 'font-size:32px;font-weight:700;font-variant-numeric:tabular-nums' }, dur(total))),
      el('div', { style: 'font-size:13px;color:var(--muted);text-align:right;white-space:pre-line' }, nWorked + ' jour' + (nWorked > 1 ? 's' : '') + (ags.length ? '\n' + ags.join(', ') : ''))));
  if (total > 0) card.append(splitTiles(ws.reduce((s, w) => s + w.normal, 0), ws.reduce((s, w) => s + w.s25, 0), ws.reduce((s, w) => s + w.s50, 0)));
  const as = agenceSplit(ws.flatMap(w => w.days)); if (as) card.append(as);
  const wf = services.filter(d => Feries.name(parseDate(d.date)));
  const ft = ferieTotal(days.filter(d => d <= today).map(ferieChome).filter(Boolean), wf.reduce((s, d) => s + workedMs(d), 0), new Set(wf.map(d => d.date)).size); if (ft) card.append(ft);
  col.append(card, headerLink('Détail par jour', '? Légende', () => push(typeof LegendeFiche === 'function' ? () => LegendeFiche('heures') : Legende)));

  const missions = Store.missions(); const rows = [];
  days.forEach((date, i) => {
    const list = recs[i]; const isToday = iso(date) === iso(today); const future = date > today;
    const name = JOURS[date.getDay()].slice(0, 3);
    const worked = list.filter(d => d.start > 0);
    if (worked.length) { worked.forEach(d => {
      const dh = byKey[dayKey(d)]; const ms = workedMs(d); const active = d.end == null;
      const mid = el('div', { class: 'col', style: 'gap:6px' },
        active ? el('div', { class: 'segbar' }, el('div', { style: 'flex:' + Math.min(1, ms / (12 * HOUR)) + ' 0 0;background:var(--green)' })) : segBar(dh ? dh.normal : ms, dh ? dh.s25 : 0, dh ? dh.s50 : 0, 12 * HOUR),
        dayBadges(date, dh ? dh.night : nightMs(d)));
      const over = active ? 0 : Math.max(0, ms - limitHours(d) * HOUR);
      rows.push([isToday, listRow(name, date.getDate() + ((d.n || 1) > 1 ? ' · ' + d.n + 'e' : ''), isToday, mid, active ? 'en cours' : dur(ms), () => push(() => DayDetail(date)), over > 0 ? '+' + dur(over) : '')]);
    }); return; }
    const d = list[0]; const planned = missions.some(m => worksOn(m, date)); const f = !future ? ferieChome(date) : null;
    const txt = (t, c) => el('span', { style: 'font-size:14px;color:var(' + c + ')' }, t);
    let mid;
    if (f) mid = el('div', {}, badge(f.paid ? 'Férié chômé · ' + dur(f.minutes * MIN) + ' payées' : 'Férié chômé · non payé', 'sup'));
    else if (d && d.repos) mid = txt('repos ✓', '--muted');
    else if (!planned && missions.some(m => !m.temp && covers(m, date))) mid = txt('repos', future ? '--faint' : '--muted');
    else if (future) mid = txt(planned ? 'prévu' : '', '--faint');
    else if (planned && isToday) { const m = missions.find(x => worksOn(x, date)); mid = txt('prévu' + (m && m.startTime ? ' · ' + m.startTime : ''), '--faint'); }
    else if (planned) mid = el('div', { class: 'row', style: 'gap:8px' }, el('span', { class: 'grow', style: 'font-size:14px;color:var(--red)' }, 'non pointé'),
      el('button', { style: 'font:inherit;font-size:13px;font-weight:600;border:1px solid var(--border);background:none;color:var(--text);border-radius:10px;min-height:40px;padding:0 12px;cursor:pointer', onclick: e => { e.stopPropagation(); const m = missions.find(x => worksOn(x, date)); Store.saveDay({ date: iso(date), missionId: m ? m.id : '', start: 0, end: null, pauses: [], sortiIdf: null, repos: true, repasMode: null, decouche: null, removed: [], added: [], n: 1, carte: 0 }); render(); } }, 'Repos'));
    else mid = txt('—', '--faint');
    rows.push([isToday, listRow(name, String(date.getDate()), isToday, mid, '', future ? null : () => push(() => DayDetail(date)))]);
  });
  const others = rows.filter(r => !r[0]).map(r => r[1]);
  if (rows.some(r => r[0]) && others.length) col.append(foldButton('▾ Voir toute la semaine (' + days.filter(x => iso(x) !== iso(today)).length + ' jours)', others));
  rows.forEach(r => col.append(r[1]));
  col.append(el('div', { class: 'caption' }, 'Touche un jour pour corriger. Jour prévu sans pointage ni « Repos » = oubli.'));
}

function monthView(col) {
  const t = new Date(); const ref = new Date(t.getFullYear(), t.getMonth() + HV.moff, 1);
  const y = ref.getFullYear(), mo = ref.getMonth(), first = new Date(y, mo, 1), last = new Date(y, mo + 1, 0), today = dateOf(now());
  col.append(periodBar(rangeLabel(first, last), HV.moff < 0, () => { HV.moff--; render(); }, () => { HV.moff++; render(); }));
  const md = monthDays(y, mo);
  const feries = []; for (let d = new Date(first); d <= last; d = addDays(d, 1)) { const f = ferieChome(d); if (f) feries.push(f); }
  if (!md.length && !feries.length) { col.append(el('div', { class: 'card' }, el('div', { style: 'font-size:18px;font-weight:700' }, 'Aucune journée pointée ce mois-ci'), el('div', { class: 'small muted' }, 'Les heures, heures sup, nuits, dimanches et paniers apparaîtront ici.'))); return; }
  const sum = f => md.reduce((s, x) => s + x[f], 0);
  const ags = [...new Set(md.map(x => x.agence))], nDates = new Set(md.map(x => iso(x.date))).size;
  const card = el('div', { class: 'card', style: 'padding:18px;gap:12px' },
    el('div', { class: 'row', style: 'align-items:flex-start' }, el('div', { class: 'grow' }, el('div', { style: 'font-size:13px;color:var(--muted)' }, 'Heures du mois'), el('div', { style: 'font-size:38px;font-weight:700;font-variant-numeric:tabular-nums' }, dur(sum('worked')))),
      el('div', { style: 'font-size:13px;color:var(--muted);text-align:right;white-space:pre-line' }, nDates + ' jour' + (nDates > 1 ? 's' : '') + '\n' + ags.length + ' agence' + (ags.length > 1 ? 's' : ''))));
  if (sum('worked') > 0) card.append(splitTiles(sum('normal'), sum('s25'), sum('s50')));
  const as = agenceSplit(md); if (as) card.append(as);
  card.append(el('div', { class: 'caption', style: 'color:var(--muted)' }, ags.length > 1 ? 'Sup comptées par semaine et par agence, au-delà de 35 h.' : 'Sup comptées par semaine, au-delà de 35 h.'));
  card.append(el('div', { class: 'row', style: 'background:var(--card2);border-radius:12px;padding:8px 12px' }, el('div', { class: 'grow' }, el('div', { class: 'small bold', style: 'color:var(--muted)' }, 'dont nuit 21h–6h'), el('div', { class: 'caption', style: 'color:var(--muted)' }, 'comprises dans les heures ci-dessus')), el('div', { class: 'bold' }, dur(sum('night')))));
  const wf = md.filter(x => Feries.name(x.date));
  const ft = ferieTotal(feries.filter(f => f.date <= today), wf.reduce((s, x) => s + x.worked, 0), new Set(wf.map(x => iso(x.date))).size); if (ft) card.append(ft);
  const pills = []; const sundays = md.filter(x => x.date.getDay() === 0);
  if (sundays.length) pills.push(badge('Dimanche · ' + sundays.length + ' j · ' + dur(sundays.reduce((s, x) => s + x.worked, 0)), 'sup'));
  wf.forEach(x => pills.push(badge('Férié ' + x.date.getDate() + '/' + (x.date.getMonth() + 1) + ' travaillé · ' + dur(x.worked), 'sup')));
  feries.forEach(f => pills.push(badge(f.date > today ? 'Férié ' + f.date.getDate() + '/' + (f.date.getMonth() + 1) + ' à venir' + (f.paid ? ' · ' + dur(f.minutes * MIN) + ' si chômé' : '') : f.paid ? 'Férié ' + f.date.getDate() + '/' + (f.date.getMonth() + 1) + ' chômé · ' + dur(f.minutes * MIN) + ' payées' : 'Férié ' + f.date.getDate() + '/' + (f.date.getMonth() + 1) + ' chômé · non payé', 'sup')));
  if (pills.length) card.append(el('div', { class: 'col', style: 'gap:6px;align-items:flex-start' }, ...pills));
  col.append(card);
  if (typeof paniersMoisCard === 'function') { const pc = paniersMoisCard(md, y, mo); if (pc) col.append(pc); } else {
  const pans = md.map(x => Paniers.compute(x.day)).flat().filter(p => p.state === Paniers.OK);
  if (pans.length) col.append(el('div', { class: 'card', style: 'gap:8px' }, el('div', { style: 'font-size:15px;color:var(--muted)' }, 'Paniers du mois'),
    el('div', { class: 'row', style: 'align-items:flex-end' }, el('div', { class: 'grow' }, el('div', { style: 'font-size:36px;font-weight:700' }, String(pans.length)), el('div', { class: 'caption', style: 'color:var(--muted)' }, pans.length > 1 ? 'paniers' : 'panier')),
      el('div', { style: 'text-align:right' }, el('div', { style: 'font-size:22px;font-weight:700' }, Paniers.euros(Paniers.total(pans))), el('div', { class: 'caption', style: 'color:var(--muted)' }, 'montant')))));
  }
  col.append(headerLink(typeof paniersMoisCard === 'function' ? 'Détail par semaine' : 'Par semaine', '? Légende', () => push(typeof LegendeFiche === 'function' ? () => LegendeFiche('heures') : Legende)));
  const byWeek = {}; md.forEach(x => { const k = iso(monday(x.date)); (byWeek[k] = byWeek[k] || []).push(x); });
  const curMon = iso(monday(today));
  const rows = Object.keys(byWeek).sort().map(k => { const l = byWeek[k], m = parseDate(k), s = f => l.reduce((a, x) => a + x[f], 0);
    return [k === curMon, listRow('S' + isoWeek(m), dayMonth(m), k === curMon, segBar(s('normal'), s('s25'), s('s50'), 50 * HOUR), dur(s('worked')), () => { HV.month = false; HV.woff = Math.round((m - monday(today)) / 604800000); render(); })]; });
  const others = rows.filter(r => !r[0]).map(r => r[1]);
  if (rows.some(r => r[0]) && others.length) col.append(foldButton('▾ Voir tout le mois (' + rows.length + ' semaines)', others));
  rows.forEach(r => col.append(r[1]));
  if (typeof parAgenceSection === 'function') col.append(...parAgenceSection(md, y, mo));
}
function isoWeek(day) { const d = new Date(Date.UTC(day.getFullYear(), day.getMonth(), day.getDate())); const n = d.getUTCDay() || 7; d.setUTCDate(d.getUTCDate() + 4 - n); const y0 = new Date(Date.UTC(d.getUTCFullYear(), 0, 1)); return Math.ceil(((d - y0) / 86400000 + 1) / 7); }
/** Limite du jour : 10 h si une partie du service tombe entre minuit et 5 h, sinon 12 h */
function limitHours(d, t = now()) {
  if (!(d.start > 0)) return 12; const end = d.end ?? t;
  for (let day = addDays(dateOf(d.start), -1); day <= dateOf(end); day = addDays(day, 1)) if (d.start < at(day, 5, 0) && end > at(day, 0, 0)) return 10;
  return 12;
}

// ---------- Corriger une journée (DayDetail)
function timeInput(ms, onChange) {
  const i = el('input', { class: 'in', type: 'time', value: ms ? hm(ms) : '' });
  i.addEventListener('change', () => onChange(i.value));
  return i;
}
/** « 05:30 » → instant, le jour donné ; si l'heure est avant le début, c'est le lendemain */
function toMs(day, v, after) { if (!/^\d\d:\d\d$/.test(v)) return null; const [h, m] = v.split(':').map(Number); let t = at(day, h, m); if (after && t < after) t = at(addDays(day, 1), h, m); return t; }
function DayDetail(date, n) {
  if (typeof DayDetailX === 'function') return DayDetailX(date, n || 1);
  const col = el('div', { class: 'col' });
  col.append(backHeader(longDate(date)));
  const f = Feries.name(date); if (f) col.append(el('div', { class: 'band turq' }, 'Férié : ' + f));
  const list = Store.daysOn(iso(date)).filter(d => d.start > 0);
  list.forEach(d => {
    const key = dayKey(d); const m = Store.mission(d.missionId);
    const card = el('div', { class: 'card' });
    card.append(el('div', { class: 'row' }, el('div', { class: 'grow bold' }, (list.length > 1 ? 'Service ' + (d.n || 1) + ' · ' : '') + missionName(m)), el('div', { class: 'bold' }, d.end == null ? 'en cours' : dur(workedMs(d)))));
    const upd = f2 => { const x = Store.dayMap()[key]; f2(x); Store.saveDay(x); render(); };
    card.append(el('div', { class: 'tiles' },
      el('label', { class: 'f grow' }, 'Début', timeInput(d.start, v => { const t = toMs(date, v); if (t) upd(x => { x.start = t; if (x.end != null && x.end < t) x.end = t; }); })),
      el('label', { class: 'f grow' }, 'Fin', d.end == null ? el('div', { class: 'in', style: 'display:flex;align-items:center;color:var(--muted)' }, 'en service') : timeInput(d.end, v => { const t = toMs(date, v, d.start); if (t) upd(x => { x.end = t; }); }))));
    card.append(el('div', { class: 'small muted' }, 'Pauses · ' + dur(pausesMs(d))));
    (d.pauses || []).forEach((p, i) => card.append(el('div', { class: 'row' },
      timeInput(p.start, v => { const t = toMs(date, v, d.start); if (t) upd(x => { x.pauses[i].start = t; }); }),
      el('span', { class: 'muted' }, '→'),
      p.end == null ? el('span', { class: 'grow muted small' }, 'en cours') : timeInput(p.end, v => { const t = toMs(date, v, d.start); if (t) upd(x => { x.pauses[i].end = t; }); }),
      el('button', { class: 'icon-btn', 'aria-label': 'Supprimer la pause', onclick: () => upd(x => { x.pauses.splice(i, 1); }) }, '✕'))));
    if (typeof pausesLigne === 'function' && ((d.pauses || []).length || workedMs(d) >= 6 * HOUR)) card.append(pausesLigne(d));
    if (d.end != null) card.append(el('button', { class: 'link', onclick: () => upd(x => { const s = x.start + Math.floor((x.end - x.start) / 2); x.pauses.push({ start: s, end: s + 30 * MIN, planned: 30 }); }) }, '+ Ajouter une pause'));
    card.append(el('button', { class: 'link danger', onclick: () => sheet('Supprimer cette journée ?', 'Les heures et les paniers de ce service seront effacés.', [{ label: 'Supprimer', kind: 'danger', go: () => { const mm = Store.dayMap(); delete mm[key]; Store.set('days', JSON.stringify(mm), 's'); render(); } }, { label: 'Annuler', kind: 'link' }]) }, 'Supprimer la journée'));
    col.append(card);
    if (d.end != null) col.append(paniersCard(d));
  });
  if (list.length && typeof photosSection === 'function') col.append(...photosSection(date));
  if (!list.length) {
    const rec = Store.daysOn(iso(date))[0];
    if (rec && rec.repos) col.append(el('div', { class: 'card' }, el('div', { class: 'bold' }, 'Repos ✓'), el('button', { class: 'link', onclick: () => { const mm = Store.dayMap(); delete mm[dayKey(rec)]; Store.set('days', JSON.stringify(mm), 's'); render(); } }, 'Ce n\'était pas un repos')));
    const st = { s: '', e: '' };
    const m = Store.missions().find(x => worksOn(x, date)) || Store.currentMission();
    col.append(el('div', { class: 'section' }, 'Ajouter une journée oubliée'),
      el('div', { class: 'card' },
        el('div', { class: 'tiles' }, el('label', { class: 'f grow' }, 'Début', timeInput(0, v => st.s = v)), el('label', { class: 'f grow' }, 'Fin', timeInput(0, v => st.e = v))),
        el('button', { class: 'btn primary', onclick: () => {
          const s = toMs(date, st.s); const e = toMs(date, st.e, s);
          if (!s || !e) return toast('Choisis le début et la fin');
          if (!m) return toast('Crée d\'abord ta mission');
          const mm = Store.dayMap(); if (rec) delete mm[dayKey(rec)]; Store.set('days', JSON.stringify(mm), 's');
          Store.saveDay({ date: iso(date), missionId: m.id, start: s, end: e, pauses: [], sortiIdf: null, repos: false, repasMode: null, decouche: null, removed: [], added: [], n: 1, carte: 0 }); render();
        } }, 'Enregistrer'),
        !rec ? el('button', { class: 'btn secondary', onclick: () => { Store.saveDay({ date: iso(date), missionId: m ? m.id : '', start: 0, end: null, pauses: [], sortiIdf: null, repos: true, repasMode: null, decouche: null, removed: [], added: [], n: 1, carte: 0 }); render(); } }, 'C\'était un repos') : null));
  }
  return col;
}

// ---------- Modifier la mission (ce qui sert aux paniers)
function MissionEdit(id) {
  const isNew = id === 'new';
  if (isNew && !(state.medit && !Store.mission(state.medit.id))) state.medit = newMission('', '', Store.salarie());
  const m0 = isNew ? state.medit : Store.mission(id); if (!m0) return el('div', {}, backHeader('Mission'));
  const m = isNew ? state.medit : state.medit && state.medit.id === id ? state.medit : (state.medit = JSON.parse(JSON.stringify(m0)));
  const sal = !!m.contrat;
  const col = el('div', { class: 'col' });
  col.append(backHeader(isNew ? (sal ? 'Nouvel employeur' : 'Nouvelle mission') : sal ? 'Mon employeur' : 'Ma mission'));
  const inp = (label, k, ph) => { const i = el('input', { class: 'in', value: m[k] || '', placeholder: ph || '' }); i.addEventListener('input', () => m[k] = i.value); return el('label', { class: 'f' }, label, i); };
  const choice = (label, k, opts) => { const c = el('div', { class: 'choice' }); opts.forEach(([v, l]) => c.append(el('button', { class: m[k] === v ? 'on' : '', onclick: () => { m[k] = v; render(); } }, l))); return el('label', { class: 'f' }, label, c); };
  col.append(el('div', { class: 'card' },
    inp(sal ? 'Employeur' : 'Agence', 'agence'), sal ? null : inp('Société', 'societe'),
    inp(sal ? 'Mail du service paie (facultatif)' : 'Mail de l\'agence (facultatif · réclamations)', 'agenceMail', 'paie@agence.fr'),
    choice('Déplacement', 'type', [['regionale', 'Régionale'], ['nationale', 'Nationale'], ['internationale', 'Internat.']]),
    choice('Repas', 'repas', [['repas', 'Sur la route'], ['unique', 'Repas unique'], ['place', 'Sur place']])));
  const jours = el('div', { class: 'choice', style: 'flex-wrap:wrap' });
  ['L', 'M', 'M', 'J', 'V', 'S', 'D'].forEach((l, i) => jours.append(el('button', { class: ((m.workDays >> i) & 1) ? 'on' : '', style: 'flex:0 0 calc(14.28% - 7px);min-width:0', onclick: () => { m.workDays ^= (1 << i); render(); } }, l)));
  const date = (label, k) => { const i = el('input', { class: 'in', type: 'date', value: m[k] || '' }); i.addEventListener('change', () => m[k] = i.value); return el('label', { class: 'f grow' }, label, i); };
  const pt = el('input', { class: 'in', type: 'time', value: m.startTime || '' }); pt.addEventListener('change', () => m.startTime = pt.value);
  col.append(el('div', { class: 'card' }, el('label', { class: 'f' }, 'Jours travaillés', jours), el('div', { class: 'tiles' }, date('Début', 'startDate'), date('Fin (facultatif)', 'endDate')), el('label', { class: 'f' }, 'Prise de poste habituelle', pt),
    el('label', { class: 'row', style: 'gap:10px;min-height:44px;font-size:15px' }, (() => { const c = el('input', { type: 'checkbox' }); c.checked = !!m.equipage; c.addEventListener('change', () => m.equipage = c.checked); return c; })(), 'Double équipage')));
  if (typeof regleInputs === 'function') col.append(regleInputs(m));
  col.append(el('button', { class: 'btn primary', onclick: () => { if (!m.agence.trim()) return toast('Écris l\'agence'); if (sal) m.societe = m.agence; if (m.endDate && m.startDate && m.endDate < m.startDate) m.endDate = m.startDate;
    m.agence = m.agence.trim(); m.societe = (m.societe || '').trim(); m.agenceMail = (m.agenceMail || '').trim();
    Store.saveMission(m); if (isNew) Store.set('currentMission', m.id, 's');
    if (!sal && m.agence) { let l = []; try { l = JSON.parse(Store.str('agencies', '[]')); } catch (e) {} const o = l.find(a => a.name.toLowerCase() === m.agence.toLowerCase()); l = l.filter(a => a !== o); l.push({ name: m.agence, mail: m.agenceMail || (o ? o.mail : '') }); Store.set('agencies', JSON.stringify(l), 's'); }
    if (!sal && m.societe) { let l = []; try { l = JSON.parse(Store.str('companies', '[]')); } catch (e) {} l = l.filter(c => c.name.toLowerCase() !== m.societe.toLowerCase()); l.push({ name: m.societe, type: m.type, repas: m.repas }); Store.set('companies', JSON.stringify(l), 's'); }
    state.medit = null; if (typeof sansAfterSave === 'function' && sansAfterSave(m.id)) { state.stack.splice(-3, 3); render(); } else pop(); } }, 'Enregistrer'));
  return col;
}
