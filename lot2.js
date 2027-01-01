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

// ---------- Carte « Paniers du jour »
function paniersCard(d) {
  const list = Paniers.compute(d);
  const wrap = el('div', { class: 'col', style: 'gap:10px' });
  wrap.append(el('div', { class: 'row', style: 'margin:6px 4px -2px' }, el('div', { class: 'grow section', style: 'margin:0' }, 'Paniers du jour'),
    el('div', { class: 'bold', style: 'color:var(--accentText)' }, 'total ' + Paniers.euros(Paniers.total(list)))));
  const stateTxt = s => s === Paniers.OK ? ['✓ acquis', 'var(--green)'] : s === Paniers.EN_COURS ? ['en cours', 'var(--accentText)'] : s === Paniers.POSSIBLE ? ['possible', 'var(--muted)'] : s === Paniers.RETIRE ? ['retiré', 'var(--faint)'] : ['non', 'var(--faint)'];
  if (list.length) wrap.append(el('div', { class: 'rows' }, ...list.map(p => {
    const [t, c] = stateTxt(p.state);
    return el('div', { class: 'rowi click', onclick: () => panierMenu(d, p) },
      el('div', { class: 'grow' }, el('div', { class: 'bold', style: p.state >= Paniers.NON ? 'color:var(--muted)' : '' }, p.label), el('div', { class: 'sub' }, p.info)),
      el('div', { style: 'text-align:right' }, el('div', { class: 'bold' }, Paniers.euros(p.cents)), el('div', { class: 'small bold', style: 'color:' + c }, t)));
  })));
  else wrap.append(el('div', { class: 'caption' }, 'Aucun panier pour ce jour.'));
  wrap.append(el('button', { class: 'dashed', onclick: () => addPanier(d) }, '+ Ajouter un panier'));
  wrap.append(el('div', { class: 'caption' }, 'Pour un panier accordé exceptionnellement ce jour-là.'));
  return wrap;
}
function saveDayChange(d, f) { const x = Store.dayMap()[dayKey(d)]; if (!x) return; f(x); Store.saveDay(x); render(); }
function panierMenu(d, p) {
  if (p.state === Paniers.OK) sheet(p.label, p.info, [{ label: 'Retirer ce panier', kind: 'danger', go: () => saveDayChange(d, x => { x.added = (x.added || []).filter(k => k !== p.key); x.removed = [...new Set([...(x.removed || []), p.key])]; }) }, { label: 'Fermer', kind: 'link' }]);
  else if (p.state === Paniers.RETIRE) sheet(p.label, 'Retiré à la main.', [{ label: 'Remettre ce panier', kind: 'primary', go: () => saveDayChange(d, x => { x.removed = (x.removed || []).filter(k => k !== p.key); }) }, { label: 'Fermer', kind: 'link' }]);
  else sheet(p.label, p.info, [{ label: 'Fermer', kind: 'link' }]);
}
function addPanier(d) {
  sheet('Ajouter un panier', 'Accordé exceptionnellement ce jour-là.', [
    ...Paniers.ADDABLE.map(([k, l, bk]) => ({ label: l + ' · ' + Paniers.euros(Paniers.b(bk)), go: () => saveDayChange(d, x => { x.added = [...new Set([...(x.added || []), k])]; x.removed = (x.removed || []).filter(r => r !== k); }) })),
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

// ---------- Onglet Heures
const HV = { month: false, woff: 0, moff: 0 };
function periodBar(label, canNext, onPrev, onNext) {
  return el('div', { class: 'row', style: 'background:var(--card2);border-radius:14px;padding:4px' },
    el('button', { class: 'icon-btn', 'aria-label': 'Précédent', onclick: onPrev, style: 'font-size:26px' }, '‹'),
    el('div', { class: 'grow bold', style: 'text-align:center' }, label),
    el('button', { class: 'icon-btn', 'aria-label': 'Suivant', onclick: onNext, style: 'font-size:26px;' + (canNext ? '' : 'visibility:hidden') }, '›'));
}
function splitTiles(n, s25, s50) { return el('div', { class: 'tiles' }, tile('Normales', dur(n)), tile('Sup. +25 %', dur(s25)), tile('Sup. +50 %', dur(s50))); }
function agenceSplit(days) {
  const by = {}; days.forEach(x => (by[x.agence] = by[x.agence] || []).push(x));
  const names = Object.keys(by); if (names.length < 2) return null;
  const box = el('div', { class: 'col', style: 'gap:0;background:var(--card2);border-radius:12px;padding:2px 12px;display:none' },
    ...names.map(n => { const l = by[n], w = l.reduce((s, x) => s + x.worked, 0), s = l.reduce((s, x) => s + x.s25 + x.s50, 0);
      return el('div', { class: 'row', style: 'padding:8px 0' }, el('div', { class: 'grow bold small' }, n), el('div', { class: 'small' }, dur(w) + (s > 0 ? ' · sup ' + dur(s) : ''))); }));
  return el('div', { class: 'col', style: 'gap:8px' }, foldButton('▾ Par agence · ' + (names.length <= 3 ? names.join(', ') : names.length + ' agences'), [box]), box);
}
function foldButton(more, hidden, less = '▴ Réduire') {
  let open = false;
  const b = el('button', { class: 'btn secondary', onclick: () => { open = !open; hidden.forEach(h => h.style.display = open ? '' : 'none'); b.textContent = open ? less : more; } }, more);
  hidden.forEach(h => h.style.display = 'none');
  return b;
}
function ferieLine(chomes, workedMs, nWorked) {
  if (chomes.length + nWorked < 2 && !(chomes.length && nWorked)) {
    if (!chomes.length && !nWorked) return null;
  }
  const paid = chomes.filter(f => f.paid).reduce((s, f) => s + f.minutes * MIN, 0);
  const parts = [];
  if (chomes.length) parts.push(chomes.length + ' chômé' + (chomes.length > 1 ? 's' : '') + ' · ' + dur(paid) + ' payées');
  if (nWorked) parts.push(nWorked + ' travaillé' + (nWorked > 1 ? 's' : '') + ' · ' + dur(workedMs));
  return el('div', { class: 'band turq small' }, 'Fériés : ' + parts.join(' · '));
}
const MOIS_C = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
function rangeLabel(mon) { const sun = addDays(mon, 6); return mon.getDate() + ' ' + MOIS_C[mon.getMonth()] + ' – ' + sun.getDate() + ' ' + MOIS_C[sun.getMonth()]; }
function segBar(n, s25, s50, max) {
  const w = v => Math.min(100, v / max * 100) + '%';
  return el('div', { style: 'display:flex;height:9px;border-radius:5px;overflow:hidden;background:var(--card2)' },
    el('div', { style: 'width:' + w(n) + ';background:var(--green)' }), el('div', { style: 'width:' + w(s25) + ';background:var(--accent)' }), el('div', { style: 'width:' + w(s50) + ';background:var(--red)' }));
}

function HeuresView(col) {
  const seg = el('div', { class: 'choice' });
  [[false, 'Semaine'], [true, 'Mois']].forEach(([v, l]) => seg.append(el('button', { class: HV.month === v ? 'on' : '', onclick: () => { HV.month = v; render(); } }, l)));
  col.append(seg);
  if (HV.month) monthView(col); else weekView(col);
}

function weekView(col) {
  const today = dateOf(now()), mon = addDays(monday(today), HV.woff * 7);
  col.append(periodBar(rangeLabel(mon), HV.woff < 0, () => { HV.woff--; render(); }, () => { HV.woff++; render(); }));
  const days = [0, 1, 2, 3, 4, 5, 6].map(i => addDays(mon, i));
  const ws = weeks(mon, addDays(mon, 6));
  const all = ws.flatMap(w => w.days); const byKey = {}; all.forEach(x => byKey[dayKey(x.day)] = x);
  const services = days.flatMap(d => Store.daysOn(iso(d))).filter(d => d.start > 0);
  const total = services.reduce((s, d) => s + workedMs(d), 0);
  const nDays = days.filter(d => Store.daysOn(iso(d)).some(x => x.start > 0)).length;
  const card = el('div', { class: 'card' },
    el('div', { class: 'row' }, el('div', { class: 'grow' }, el('div', { class: 'muted small' }, 'Heures de la semaine'), el('div', { class: 'big' }, dur(total))),
      el('div', { class: 'muted small', style: 'text-align:right' }, nDays + ' jour' + (nDays > 1 ? 's' : ''), el('br'), [...new Set(ws.map(w => w.agence))].join(', '))));
  if (total > 0) card.append(splitTiles(ws.reduce((s, w) => s + w.normal, 0), ws.reduce((s, w) => s + w.s25, 0), ws.reduce((s, w) => s + w.s50, 0)));
  const as = agenceSplit(all); if (as) card.append(as);
  const wf = services.filter(d => Feries.name(parseDate(d.date)));
  const fl = ferieLine(days.filter(d => d <= today).map(ferieChome).filter(Boolean), wf.reduce((s, d) => s + workedMs(d), 0), new Set(wf.map(d => d.date)).size);
  if (fl) card.append(fl);
  col.append(card, el('div', { class: 'section' }, 'Détail par jour'));

  const missions = Store.missions();
  const rows = [];
  days.forEach(date => {
    const list = Store.daysOn(iso(date)); const isToday = iso(date) === iso(today); const future = date > today;
    const name = JOURS[date.getDay()].slice(0, 3) + ' ' + date.getDate();
    const worked = list.filter(d => d.start > 0);
    if (worked.length) worked.forEach(d => {
      const dh = byKey[dayKey(d)]; const ms = workedMs(d); const active = d.end == null;
      rows.push([isToday, dayRow(name + ((d.n || 1) > 1 ? ' · ' + d.n + 'e' : ''), isToday,
        active ? el('div', { style: 'height:9px;border-radius:5px;background:var(--green);width:' + Math.min(100, ms / (12 * HOUR) * 100) + '%' }) : segBar(dh ? dh.normal : ms, dh ? dh.s25 : 0, dh ? dh.s50 : 0, 12 * HOUR),
        active ? 'en cours' : dur(ms), () => push(() => DayDetail(date)))]);
    });
    else {
      const d = list[0]; const planned = missions.some(m => worksOn(m, date)); const f = !future ? ferieChome(date) : null;
      let mid;
      if (f) mid = el('span', { class: 'band turq small', style: 'padding:4px 10px' }, f.paid ? 'Férié chômé · ' + dur(f.minutes * MIN) + ' payées' : 'Férié chômé · non payé');
      else if (d && d.repos) mid = el('span', { class: 'muted small' }, 'repos ✓');
      else if (!planned && missions.some(m => !m.temp && covers(m, date))) mid = el('span', { class: 'small', style: 'color:' + (future ? 'var(--faint)' : 'var(--muted)') }, 'repos');
      else if (future) mid = el('span', { class: 'small', style: 'color:var(--faint)' }, planned ? 'prévu' : '');
      else if (planned && isToday) mid = el('span', { class: 'small', style: 'color:var(--faint)' }, 'prévu');
      else if (planned) mid = el('div', { class: 'row' }, el('span', { class: 'grow small', style: 'color:var(--red)' }, 'non pointé'),
        el('button', { class: 'btn secondary', style: 'min-height:40px;width:auto;padding:0 12px;font-size:13px', onclick: e => { e.stopPropagation(); const m = missions.find(x => worksOn(x, date)); Store.saveDay({ date: iso(date), missionId: m ? m.id : '', start: 0, end: null, pauses: [], sortiIdf: null, repos: true, repasMode: null, decouche: null, removed: [], added: [], n: 1, carte: 0 }); render(); } }, 'Repos'));
      else mid = el('span', { class: 'small', style: 'color:var(--faint)' }, '—');
      rows.push([isToday, dayRow(name, isToday, mid, '', future ? null : () => push(() => DayDetail(date)))]);
    }
  });
  const others = rows.filter(r => !r[0]).map(r => r[1]);
  if (rows.some(r => r[0]) && others.length) col.append(foldButton('▾ Voir toute la semaine (' + days.filter(d => iso(d) !== iso(today)).length + ' jours)', others));
  rows.forEach(r => col.append(r[1]));
  col.append(el('div', { class: 'caption' }, 'Touche un jour pour corriger. Jour prévu sans pointage ni « Repos » = oubli.'));
}
function dayRow(name, isToday, mid, value, onClick) {
  return el('div', { class: 'card', style: 'flex-direction:row;align-items:center;padding:12px 14px;gap:12px;' + (onClick ? 'cursor:pointer;' : '') + (isToday ? 'box-shadow:inset 0 0 0 1.5px var(--accent)' : ''), onclick: onClick || null },
    el('div', { class: 'bold', style: 'width:58px' + (isToday ? ';color:var(--accentText)' : '') }, name),
    el('div', { class: 'grow' }, mid),
    value ? el('div', { class: 'bold', style: 'font-variant-numeric:tabular-nums' }, value) : null,
    onClick ? el('span', { class: 'chev' }, '›') : null);
}

function monthView(col) {
  const t = new Date(); const ref = new Date(t.getFullYear(), t.getMonth() + HV.moff, 1);
  const y = ref.getFullYear(), mo = ref.getMonth();
  col.append(periodBar(MOIS[mo].charAt(0).toUpperCase() + MOIS[mo].slice(1) + ' ' + y, HV.moff < 0, () => { HV.moff--; render(); }, () => { HV.moff++; render(); }));
  const md = monthDays(y, mo);
  const total = md.reduce((s, x) => s + x.worked, 0);
  const card = el('div', { class: 'card' }, el('div', { class: 'muted small' }, 'Heures du mois'), el('div', { class: 'big' }, dur(total)));
  if (total > 0) card.append(splitTiles(md.reduce((s, x) => s + x.normal, 0), md.reduce((s, x) => s + x.s25, 0), md.reduce((s, x) => s + x.s50, 0)));
  const pans = md.map(x => Paniers.compute(x.day)).flat().filter(p => p.state === Paniers.OK);
  card.append(el('div', { class: 'row', style: 'background:var(--card2);border-radius:12px;padding:8px 12px' },
    el('div', { class: 'grow bold small' }, 'Paniers'), el('div', { class: 'bold small' }, pans.length + ' · ' + Paniers.euros(pans.reduce((s, p) => s + p.cents, 0)))));
  const as = agenceSplit(md); if (as) card.append(as);
  const last = new Date(y, mo + 1, 0); const today = dateOf(now());
  const chomes = []; for (let d = new Date(y, mo, 1); d <= last && d <= today; d = addDays(d, 1)) { const f = ferieChome(d); if (f) chomes.push(f); }
  const wf = md.filter(x => Feries.name(x.date));
  const fl = ferieLine(chomes, wf.reduce((s, x) => s + x.worked, 0), new Set(wf.map(x => iso(x.date))).size); if (fl) card.append(fl);
  col.append(card, el('div', { class: 'section' }, 'Par semaine'));
  const byWeek = {}; md.forEach(x => { const k = iso(monday(x.date)); (byWeek[k] = byWeek[k] || []).push(x); });
  const keys = Object.keys(byWeek).sort();
  if (!keys.length) col.append(el('div', { class: 'card soon' }, 'Aucune journée pointée ce mois-ci.'));
  const curMon = iso(monday(today));
  const rows = keys.map(k => { const l = byWeek[k]; const mon = parseDate(k);
    return [k === curMon, dayRow('S' + isoWeek(mon), k === curMon, el('span', { class: 'small muted' }, rangeLabel(mon) + ' · ' + new Set(l.map(x => iso(x.date))).size + ' j'), dur(l.reduce((s, x) => s + x.worked, 0)),
      () => { HV.month = false; HV.woff = Math.round((monday(today) - mon) / -604800000); render(); })]; });
  const others = rows.filter(r => !r[0]).map(r => r[1]);
  if (rows.some(r => r[0]) && others.length) col.append(foldButton('▾ Voir tout le mois (' + rows.length + ' semaines)', others));
  rows.forEach(r => col.append(r[1]));
}
function isoWeek(day) { const d = new Date(Date.UTC(day.getFullYear(), day.getMonth(), day.getDate())); const n = d.getUTCDay() || 7; d.setUTCDate(d.getUTCDate() + 4 - n); const y0 = new Date(Date.UTC(d.getUTCFullYear(), 0, 1)); return Math.ceil(((d - y0) / 86400000 + 1) / 7); }

// ---------- Corriger une journée (DayDetail)
function timeInput(ms, onChange) {
  const i = el('input', { class: 'in', type: 'time', value: ms ? hm(ms) : '' });
  i.addEventListener('change', () => onChange(i.value));
  return i;
}
/** « 05:30 » → instant, le jour donné ; si l'heure est avant le début, c'est le lendemain */
function toMs(day, v, after) { if (!/^\d\d:\d\d$/.test(v)) return null; const [h, m] = v.split(':').map(Number); let t = at(day, h, m); if (after && t < after) t = at(addDays(day, 1), h, m); return t; }
function DayDetail(date) {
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
    if (d.end != null) card.append(el('button', { class: 'link', onclick: () => upd(x => { const s = x.start + Math.floor((x.end - x.start) / 2); x.pauses.push({ start: s, end: s + 30 * MIN, planned: 30 }); }) }, '+ Ajouter une pause'));
    card.append(el('button', { class: 'link danger', onclick: () => sheet('Supprimer cette journée ?', 'Les heures et les paniers de ce service seront effacés.', [{ label: 'Supprimer', kind: 'danger', go: () => { const mm = Store.dayMap(); delete mm[key]; Store.set('days', JSON.stringify(mm), 's'); render(); } }, { label: 'Annuler', kind: 'link' }]) }, 'Supprimer la journée'));
    col.append(card);
    if (d.end != null) col.append(paniersCard(d));
  });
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
  const m0 = Store.mission(id); if (!m0) return el('div', {}, backHeader('Mission'));
  const m = state.medit && state.medit.id === id ? state.medit : (state.medit = JSON.parse(JSON.stringify(m0)));
  const sal = !!m.contrat;
  const col = el('div', { class: 'col' });
  col.append(backHeader(sal ? 'Mon employeur' : 'Ma mission'));
  const inp = (label, k, ph) => { const i = el('input', { class: 'in', value: m[k] || '', placeholder: ph || '' }); i.addEventListener('input', () => m[k] = i.value); return el('label', { class: 'f' }, label, i); };
  const choice = (label, k, opts) => { const c = el('div', { class: 'choice' }); opts.forEach(([v, l]) => c.append(el('button', { class: m[k] === v ? 'on' : '', onclick: () => { m[k] = v; render(); } }, l))); return el('label', { class: 'f' }, label, c); };
  col.append(el('div', { class: 'card' },
    inp(sal ? 'Employeur' : 'Agence', 'agence'), sal ? null : inp('Société', 'societe'),
    choice('Déplacement', 'type', [['regionale', 'Régionale'], ['nationale', 'Nationale'], ['internationale', 'Internat.']]),
    choice('Repas', 'repas', [['repas', 'Sur la route'], ['unique', 'Repas unique'], ['place', 'Sur place']])));
  const jours = el('div', { class: 'choice', style: 'flex-wrap:wrap' });
  ['L', 'M', 'M', 'J', 'V', 'S', 'D'].forEach((l, i) => jours.append(el('button', { class: ((m.workDays >> i) & 1) ? 'on' : '', style: 'flex:0 0 calc(14.28% - 7px);min-width:0', onclick: () => { m.workDays ^= (1 << i); render(); } }, l)));
  const date = (label, k) => { const i = el('input', { class: 'in', type: 'date', value: m[k] || '' }); i.addEventListener('change', () => m[k] = i.value); return el('label', { class: 'f grow' }, label, i); };
  const pt = el('input', { class: 'in', type: 'time', value: m.startTime || '' }); pt.addEventListener('change', () => m.startTime = pt.value);
  col.append(el('div', { class: 'card' }, el('label', { class: 'f' }, 'Jours travaillés', jours), el('div', { class: 'tiles' }, date('Début', 'startDate'), date('Fin (facultatif)', 'endDate')), el('label', { class: 'f' }, 'Prise de poste habituelle', pt)));
  col.append(el('button', { class: 'btn primary', onclick: () => { if (!m.agence.trim()) return toast('Écris l\'agence'); if (sal) m.societe = m.agence; Store.saveMission(m); state.medit = null; pop(); } }, 'Enregistrer'));
  return col;
}
