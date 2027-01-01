// PayeCheck iPhone — lot 3 : onglet Repos (ReposCalc / ReposView) et cloche « À voir » (Alertes), recopiés d'Android
'use strict';

// ---------- Calculs des repos (ReposCalc, règlement 561/2006)
const RC = {
  NORMAL: 11 * HOUR, REDUIT: 9 * HOUR, HEBDO: 45 * HOUR, HEBDO_REDUIT: 24 * HOUR, MAX_REDUITS: 3,
  TRANCHE: 3 * HOUR, PERIODE: 24 * HOUR, GAP: 72 * HOUR, SIX_JOURS: 6 * 24 * HOUR,
};
const K = { COURT: 'court', TRANCHE: 'tranche', REDUIT: 'reduit', FRACTIONNE: 'fract', NORMAL: 'normal', HEBDO_REDUIT: 'hebdoR', HEBDO: 'hebdo' };
const isTranche = ms => ms >= RC.TRANCHE && ms < RC.REDUIT;
function kindOf(ms, prevMs = 0, crew = false) {
  if (ms >= RC.HEBDO) return K.HEBDO;
  if (ms >= RC.HEBDO_REDUIT) return K.HEBDO_REDUIT;
  if (ms >= RC.NORMAL) return K.NORMAL;
  if (ms >= RC.REDUIT && crew) return K.NORMAL;
  if (ms >= RC.REDUIT && isTranche(prevMs)) return K.FRACTIONNE;
  if (ms >= RC.REDUIT) return K.REDUIT;
  if (ms >= RC.TRANCHE && !crew && !isTranche(prevMs)) return K.TRANCHE;
  return K.COURT;
}
const isWeekly = k => k === K.HEBDO || k === K.HEBDO_REDUIT;
const isFull = k => k === K.NORMAL || k === K.FRACTIONNE || isWeekly(k);
function mkRest(start, end, dayAfter, incomplete, prevMs = 0, crew = false, pauseTranche = false) {
  const r = { start, end, dayAfter, incomplete, prevMs, crew, pauseTranche };
  r.ms = t => Math.max(0, (r.end ?? t) - r.start);
  r.kind = t => kindOf(r.ms(t), r.prevMs, r.crew);
  r.secondPart = !crew && isTranche(prevMs);
  r.fullMs = () => (r.crew || r.secondPart) ? RC.REDUIT : RC.NORMAL;
  return r;
}
function pauseTrancheMs(d) { return Math.max(0, ...(d.pauses || []).filter(p => p.end != null).map(p => p.end - p.start).filter(isTranche)); }
function rests(days, planned, t, crew = () => false) {
  const worked = days.filter(d => d.start > 0).sort((a, b) => a.start - b.start);
  const byDate = {}; days.forEach(d => { byDate[d.date] = d; });
  const out = [];
  const prevOf = d => { const p = out[out.length - 1]; if (!p || p.end == null) return 0; return p.end === d.start && !p.incomplete ? p.end - p.start : 0; };
  const trancheBefore = (i, restStart) => {
    const d = worked[i]; const pz = pauseTrancheMs(d); let ms, period, fromPause;
    if (pz > 0) { ms = pz; period = d.start; fromPause = true; }
    else { const prev = prevOf(d); if (isTranche(prev) && i > 0) { ms = prev; period = worked[i - 1].start; fromPause = false; } else return [0, false]; }
    return restStart + RC.REDUIT <= period + RC.PERIODE ? [ms, fromPause] : [0, false];
  };
  const gapMissing = (a, b) => {
    for (let d = addDays(dateOf(a.start), 1), stop = dateOf(b.start); d < stop; d = addDays(d, 1)) {
      const rec = byDate[iso(d)]; if (planned(d) && (!rec || (!(rec.start > 0) && !rec.repos))) return true;
    }
    return false;
  };
  for (let i = 0; i < worked.length - 1; i++) {
    const a = worked[i], b = worked[i + 1]; if (a.end == null || b.start <= a.end) continue;
    const [tr, fp] = trancheBefore(i, a.end);
    out.push(mkRest(a.end, b.start, dateOf(b.start), gapMissing(a, b), tr, crew(a), fp));
  }
  const last = worked[worked.length - 1];
  if (last && last.end != null && t > last.end) { const [tr, fp] = trancheBefore(worked.length - 1, last.end); out.push(mkRest(last.end, null, addDays(dateOf(last.start), 1), false, tr, crew(last), fp)); }
  return out;
}
function restsOf(t) {
  const ms = Store.missions(); const crewIds = new Set(ms.filter(m => m.equipage).map(m => m.id));
  return rests(Store.days(), d => ms.some(m => worksOn(m, d)), t, d => crewIds.has(d.missionId));
}
function reducedSinceWeekly(rs, t) { let n = 0; for (const r of rs) { if (r.end == null) continue; const k = r.kind(t); if (isWeekly(k)) n = 0; else if (k === K.REDUIT && !r.incomplete) n++; } return n; }
function lastDayOf(r, today) { return r.end != null ? addDays(dateOf(r.end), -1) : today; }
function covering(rs, d, today) { return rs.find(r => iso(r.dayAfter) !== iso(d) && dateOf(r.start) < d && !(lastDayOf(r, today) < d)); }
function longGap(rs, mon, t) { const today = dateOf(t); return [...rs].reverse().find(r => r.ms(t) > RC.GAP && !(dateOf(r.start) > addDays(mon, 6)) && !(lastDayOf(r, today) < mon)); }
function gapDays(r, today) { return [addDays(dateOf(r.start), 1), lastDayOf(r, today)]; }
function lastWeekly(rs, t) { return [...rs].reverse().find(r => r.end != null && !r.incomplete && isWeekly(r.kind(t))); }
function mustBeRegular(rs, t) { const w = lastWeekly(rs, t); return !!w && w.kind(t) === K.HEBDO_REDUIT; }
function doubleReduced(rs, r, t) {
  if (r.end == null || r.kind(t) !== K.HEBDO_REDUIT) return false;
  const prev = [...rs].reverse().find(x => x !== r && x.end != null && x.end <= r.start && !x.incomplete && isWeekly(x.kind(t)));
  return !!prev && prev.kind(t) === K.HEBDO_REDUIT;
}
function compensation(r, t) {
  if (r.kind(t) !== K.HEBDO_REDUIT) return null;
  const ms = Math.floor(r.ms(t) / MIN) * MIN; const end = dateOf(r.end ?? t);
  return [RC.HEBDO - ms, addDays(monday(end), 27)];
}
function mkDebt(from, ms, deadline, paidBy = null) { const d = { from, ms, deadline, paidBy }; d.limit = at(addDays(deadline, 1), 0, 0); d.overdue = t => d.paidBy == null && t >= d.limit; return d; }
function payBase(ms) { return ms >= RC.HEBDO ? RC.HEBDO : ms < RC.HEBDO_REDUIT ? RC.NORMAL : null; }
function debts(rs, t) {
  const out = [];
  for (const r of rs) {
    if (r.end == null || r.incomplete) continue;
    const ms = Math.floor(r.ms(t) / MIN) * MIN; const base = payBase(ms);
    if (base != null) {
      let left = ms - base;
      out.map((d, i) => i).filter(i => out[i].paidBy == null).sort((a, b) => out[a].deadline - out[b].deadline).forEach(i => {
        const d = out[i]; if (r.end <= d.limit && left >= d.ms) { out[i] = mkDebt(d.from, d.ms, d.deadline, r); left -= d.ms; }
      });
    }
    const c = compensation(r, t); if (c) out.push(mkDebt(r, c[0], c[1]));
  }
  return out;
}
function visibleDebts(ds, t) { return ds.filter(d => { const paid = d.paidBy && d.paidBy.end; if (paid != null) return t - paid < 7 * 24 * HOUR; if (d.overdue(t)) return t - d.limit < 28 * 24 * HOUR; return true; }); }
function nextDebt(ds, t) { return ds.filter(d => d.paidBy == null && !d.overdue(t)).sort((a, b) => a.deadline - b.deadline)[0] || null; }
function weekService(days, mon, t) { const sun = addDays(mon, 6); return days.filter(d => d.start > 0).filter(d => { const x = parseDate(d.date); return !(x < mon) && !(x > sun); }).reduce((s, d) => s + workedMs(d, t), 0); }
const CATEGORIES = [['grand', 'Grand routier'], ['autre', 'Autres roulants'], ['messagerie', 'Messagerie']];
const avgMaxHours = c => c === 'grand' ? 53 : c === 'messagerie' ? 44 : 50;
const maxHours = c => c === 'grand' ? 56 : c === 'messagerie' ? 48 : 52;
const categorie = () => Store.str('categorie', 'autre') || 'autre';
function avgService(days, today, t) {
  const firsts = days.filter(d => d.start > 0).map(d => parseDate(d.date)); if (!firsts.length) return null;
  const first = new Date(Math.min(...firsts)); const cur = monday(today), fm = monday(first);
  const mons = [...Array(12).keys()].map(i => addDays(cur, -7 * i)).filter(m => !(m < fm)); if (!mons.length) return null;
  return [mons.reduce((s, m) => s + weekService(days, m, t), 0) / mons.length, mons.length];
}
function reducedBefore(rs, r, t) { let c = 0; for (let j = rs.indexOf(r) - 1; j >= 0; j--) { const k = rs[j].kind(t); if (isWeekly(k)) break; if (k === K.REDUIT) c++; } return c; }
const Marks = {
  weekly: () => ({ total: RC.HEBDO, marks: [RC.HEBDO_REDUIT, RC.HEBDO], labels: [[RC.HEBDO_REDUIT, '24 h'], [RC.HEBDO, '45 h']] }),
  withComp: (g, a) => ({ total: Math.max(g.total, a), marks: [...g.marks, a], labels: [...g.labels, [a, dur(a)]] }),
  of(r, reduits, grey) {
    if (r.secondPart) return { total: grey + RC.REDUIT, marks: [grey + RC.REDUIT], labels: [[grey, '3 h'], [grey + RC.REDUIT, '12 h']] };
    if (r.crew) return { total: RC.REDUIT, marks: [RC.REDUIT], labels: [[RC.REDUIT, '9 h']] };
    if (reduits < RC.MAX_REDUITS) return { total: 11 * HOUR, marks: [9 * HOUR, 11 * HOUR], labels: [[9 * HOUR, '9 h'], [11 * HOUR, '11 h']] };
    return { total: 11 * HOUR, marks: [11 * HOUR], labels: [[11 * HOUR, '11 h']] };
  },
};
const JC = ['dim', 'lun', 'mar', 'mer', 'jeu', 'ven', 'sam'];
const dayNum = x => { const d = typeof x === 'number' ? dateOf(x) : x; return JC[d.getDay()] + ' ' + d.getDate(); };
const ddMM = d => String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0');

// ---------- Couleurs d'état (objet Etat d'Android)
function restColors(k, incomplete) {
  if (incomplete) return ['--red', '--redBg', '--faint'];
  if (isWeekly(k)) return ['--violet', '--violetBg', '--violetBar'];
  if (isFull(k)) return ['--green', '--greenBg', '--green'];
  if (k === K.REDUIT) return ['--blue', '--blueBg', '--blueBar'];
  if (k === K.TRANCHE) return ['--muted', '--card2', '--faint'];
  return ['--red', '--redBg', '--red'];
}
function markedBar(total, grey, ms, color, marks, h) {
  const gf = Math.min(1, grey / total), f = Math.min(1 - gf, ms / total);
  const bar = el('div', { style: 'position:relative;height:' + h + 'px' },
    el('div', { style: 'display:flex;height:100%;border-radius:5px;overflow:hidden;background:var(--card2)' },
      gf > 0 ? el('div', { style: 'flex:' + gf + ' 0 0;background:var(--faint);border-radius:5px' }) : null,
      f > 0 ? el('div', { style: 'flex:' + f + ' 0 0;background:' + color + ';border-radius:5px' }) : null));
  marks.forEach(mk => bar.append(el('div', { style: 'position:absolute;top:0;bottom:0;width:2px;background:var(--muted);left:calc(' + (Math.min(1, mk / total) * 100) + '% - ' + (mk >= total ? 2 : 1) + 'px)' })));
  return bar;
}
function markLabels(total, labels) {
  const box = el('div', { style: 'position:relative;height:17px' });
  labels.forEach(([ms, l]) => { const p = Math.min(1, ms / total) * 100; box.append(el('span', { class: 'caption', style: 'position:absolute;top:0;white-space:nowrap;' + (p > 90 ? 'right:' + (100 - p) + '%' : 'left:' + p + '%;transform:translateX(-50%)') }, l)); });
  return box;
}
const cssv = n => n.startsWith('--') ? 'var(' + n + ')' : n;

// ---------- Onglet Repos (ReposView)
let reposTicker = null;
function ReposView(col) {
  const t = now(), rs = restsOf(t), active = Store.activeDay(), open = [...rs].reverse().find(r => r.end == null);
  const closed = rs.filter(r => r.end != null);
  // 1. Repos en cours
  const c1 = el('div', { class: 'card', style: 'padding:18px;gap:8px' });
  if (active || !open) {
    c1.append(el('div', { style: 'font-size:13px;color:var(--muted)' }, active ? 'En service' : 'Pas encore de repos à suivre'),
      el('div', { style: 'font-size:16px;font-weight:600' }, active ? 'Ton repos commencera à la fin du service' : 'Pointe une journée : le repos se comptera dès la fin de service.'));
  } else {
    const head = el('div', { class: 'row', style: 'gap:6px' }); const big = el('div', { style: 'font-size:44px;font-weight:700;font-variant-numeric:tabular-nums;line-height:1.1' });
    const extra = el('div', { style: 'font-size:16px;font-weight:700;color:var(--muted);padding-bottom:8px' }, open.secondPart ? '+ ' + dur(Math.min(open.prevMs, RC.TRANCHE)) : '');
    const barBox = el('div', { class: 'col', style: 'gap:4px' }), stateEl = el('div', { style: 'font-size:13px;font-weight:700;padding:4px 10px;border-radius:9px;align-self:flex-start' }), info = el('div', { style: 'font-size:13px;color:var(--muted);white-space:pre-line' });
    const reduitsNow = reducedSinceWeekly(rs, t), lastW = lastWeekly(closed, t), mustReg = mustBeRegular(closed, t);
    const weeklyDue = !!(lastW && lastW.end != null && t - lastW.end >= 3 * 24 * HOUR);
    const debt = nextDebt(debts(closed, t), t);
    c1.append(head, el('div', { class: 'row', style: 'gap:10px;align-items:flex-end' }, big, extra), barBox, stateEl, info);
    const refresh = () => {
      const n = now(), ms = open.ms(n), msMin = Math.floor(ms / MIN) * MIN, k = open.kind(n);
      big.textContent = dur(ms);
      let c, bg, txt;
      if (ms >= RC.HEBDO_REDUIT) [c, bg, txt] = ['--violet', '--violetBg', '✓ Repos hebdo en cours · ' + dur(ms) + ' / 45 h'];
      else if (k === K.FRACTIONNE) [c, bg, txt] = ['--green', '--greenBg', '✓ Repos fractionné 3 h + 9 h complet · tu peux reprendre'];
      else if (k === K.NORMAL && open.crew && ms < RC.NORMAL) [c, bg, txt] = ['--green', '--greenBg', '✓ 9 h atteintes (double équipage) · tu peux reprendre'];
      else if (k === K.NORMAL) [c, bg, txt] = ['--green', '--greenBg', '✓ Repos complet · tu peux reprendre'];
      else if (k === K.REDUIT) [c, bg, txt] = ['--blue', '--blueBg', 'Reprise en repos réduit · reste ' + dur(RC.NORMAL - msMin) + ' avant 11 h'];
      else if (open.secondPart) [c, bg, txt] = ['--warn', '--warnBg2', 'Repos fractionné · encore ' + dur(RC.REDUIT - msMin) + ' avant 9 h'];
      else [c, bg, txt] = ['--warn', '--warnBg2', 'Encore ' + dur(RC.REDUIT - msMin) + ' avant 9 h'];
      stateEl.textContent = txt.replace(/ h\b/g, '\u00a0h'); stateEl.style.color = cssv(c); stateEl.style.background = cssv(bg);
      head.replaceChildren(el('span', { style: 'color:' + cssv(c) + ';display:inline-flex' }, icon('bed', 18)),
        el('span', { class: 'grow', style: 'font-size:13px;font-weight:600;color:' + cssv(c) }, 'Repos en cours · depuis ' + hm(open.start) + (open.crew ? ' · double équipage' : '')));
      const weekly = ms >= RC.HEBDO_REDUIT;
      const barColor = weekly ? '--violetBar' : isFull(k) ? '--green' : k === K.REDUIT ? '--blueBar' : '--warnBar';
      const grey = open.secondPart && !weekly ? Math.min(open.prevMs, RC.TRANCHE) : 0;
      const g0 = weekly ? Marks.weekly() : Marks.of(open, reduitsNow, grey);
      const payAt = debt ? (weekly ? RC.HEBDO : RC.NORMAL) + debt.ms : null;
      const g = payAt == null ? g0 : Marks.withComp(g0, payAt);
      barBox.replaceChildren(markedBar(g.total, grey, ms, cssv(barColor), g.marks, 10), markLabels(g.total, g.labels));
      const H45 = open.start + RC.HEBDO;
      let s = weekly && ms >= RC.HEBDO ? 'Repos hebdo normal (45 h) atteint'
        : weekly && mustReg ? '⚠ 24 h atteintes, mais ton dernier repos hebdo était réduit : il te faut 45 h, jusqu\'à ' + dayNum(H45) + ' ' + hm(H45)
        : weekly ? 'Repos hebdo réduit (24 h) atteint · normal (45 h) ' + dayNum(H45) + ' ' + hm(H45)
        : open.crew ? 'Double équipage : 9 h dans les 30 h · reprise dès ' + hm(open.start + RC.REDUIT)
        : open.secondPart && open.pauseTranche ? 'Repos fractionné 3 h + 9 h : ' + dur(open.prevMs) + ' faites en pause · complet dès ' + hm(open.start + RC.REDUIT)
        : open.secondPart ? 'Repos fractionné 3 h + 9 h · 9 h dès ' + hm(open.start + RC.REDUIT)
        : 'Réduit (9 h) dès ' + hm(open.start + RC.REDUIT) + ' · complet (11 h) dès ' + hm(open.start + RC.NORMAL);
      if (!weekly && mustReg && weeklyDue) s += '\n⚠ Repos hebdo : 45 h minimum (le dernier était réduit), jusqu\'à ' + dayNum(H45) + ' ' + hm(H45);
      if (debt && payAt != null) s += ms >= payAt ? '\n✓ ' + dur(debt.ms) + ' compensées si tu reprends maintenant' : '\nHeures compensées (' + dur(debt.ms) + ') si tu reprends après ' + dayNum(open.start + payAt) + ' ' + hm(open.start + payAt);
      info.textContent = s;
    };
    refresh(); clearInterval(reposTicker); reposTicker = setInterval(() => { if (!document.body.contains(big)) return clearInterval(reposTicker); refresh(); }, 30000);
  }
  col.append(c1);
  // Jours depuis le dernier repos hebdo
  const sw = sinceWeeklyCard(rs, open, t); if (sw) col.append(sw);
  // 2. Compteurs
  const reduits = reducedSinceWeekly(rs, t), cat = categorie(), max = maxHours(cat) * HOUR, mon = monday(dateOf(t)), service = weekService(Store.days(), mon, t);
  const ctile = (l, v, sub, bad) => el('div', { class: 'tile', style: bad ? 'background:var(--redBg)' : '' }, el('div', { class: 'l', style: bad ? 'color:var(--red)' : '' }, l), el('div', { class: 'v', style: bad ? 'color:var(--red)' : '' }, v), el('div', { class: 'caption', style: 'color:' + (bad ? 'var(--red)' : 'var(--muted)') }, sub));
  const left = RC.MAX_REDUITS - reduits;
  col.append(el('div', { class: 'tiles' },
    ctile('Repos réduits', reduits + ' sur ' + RC.MAX_REDUITS, left <= 0 ? 'plus aucun' : 'encore ' + left, reduits >= RC.MAX_REDUITS),
    ctile('Service semaine', dur(service) + ' / ' + (max / HOUR) + ' h', service >= max ? 'dépassé de ' + dur(service - max) : 'reste ' + dur(max - service), service >= max)));
  const av = averageCard(cat, t); if (av) col.append(av);
  // 3. Repos de la semaine
  col.append(el('div', { class: 'hlink' }, el('span', { style: 'color:var(--muted);display:inline-flex;margin-right:6px' }, icon('bed', 16)), el('div', { class: 'ttl' }, 'Repos de la semaine'), el('button', { onclick: () => push(LegendeRepos) }, '? Légende')));
  const days = [0, 1, 2, 3, 4, 5, 6].map(i => addDays(mon, i)), today = dateOf(t);
  const rowDay = r => r.end == null ? today : r.dayAfter;
  const perDay = days.map(d => [...rs].reverse().find(r => iso(rowDay(r)) === iso(d)));
  const suite = days.map(d => rs.some(r => iso(rowDay(r)) === iso(d)) ? null : covering(rs, d, today));
  if (perDay.every(x => !x) && suite.every(x => !x)) col.append(el('div', { class: 'card', style: 'padding:16px' }, el('div', { style: 'font-size:14px;color:var(--muted)' }, 'Pas encore de repos cette semaine.')));
  const ga = gapAlert(rs, mon, t); if (ga) col.append(ga);
  const rows = [];
  days.forEach((d, i) => {
    const name = JOURS[d.getDay()].slice(0, 3), isT = iso(d) === iso(today);
    const pill = (txt, fg, bg, minW) => el('span', { style: 'font-size:12px;font-weight:700;border-radius:10px;padding:4px 8px;white-space:nowrap;color:' + cssv(fg) + ';background:' + cssv(bg) + (minW ? ';min-width:66px;text-align:center;display:inline-block' : '') }, txt);
    if (suite[i]) {
      const s = suite[i]; const [, sbg, sbar] = restColors(s.kind(t), s.incomplete);
      const mid = el('div', { class: 'col', style: 'gap:6px' }, el('div', { style: 'opacity:.6' }, markedBar(1, 0, 1, cssv(sbar), [], 9)),
        el('div', {}, pill(s.incomplete ? 'Non pointé' : 'Repos · suite', s.incomplete ? '--red' : '--muted', s.incomplete ? sbg : '--card2')));
      const r = listRow(name, String(d.getDate()), isT, mid, '', () => push(() => DayDetail(d))); r.style.opacity = '.75';
      rows.push([r, false]); return;
    }
    const r = perDay[i]; if (!r) return;
    const ms = r.ms(t), k = r.kind(t), running = r.end == null;
    const [fg, bg, bar] = running && !isFull(k) && k !== K.REDUIT ? ['--muted', '--card2', '--warnBar'] : restColors(k, r.incomplete);
    const twice = doubleReduced(rs, r, t);
    const label = r.incomplete ? 'Jour non pointé' : twice ? 'Hebdo ⚠' : isWeekly(k) ? 'Hebdo' : k === K.FRACTIONNE ? 'Fractionné ✓'
      : k === K.NORMAL ? (r.crew && ms < RC.NORMAL ? 'Équipage 9 h' : 'Complet') : k === K.REDUIT ? 'Réduit' : k === K.TRANCHE ? 'Fractionné 3 h' : 'Trop court';
    const from = (dateOf(r.start) < addDays(d, -1) ? dayNum(r.start) + ' ' : '') + hm(r.start);
    const times = running ? 'depuis ' + from : from + ' → ' + hm(r.end ?? t);
    const rg = r.secondPart ? Math.min(r.prevMs, RC.TRANCHE) : 0, rm = Marks.of(r, reducedBefore(rs, r, t), rg);
    const mid = el('div', { class: 'col', style: 'gap:6px' }, markedBar(Math.max(rm.total, 16 * HOUR), rg, ms, cssv(bar), rm.marks, 9),
      el('div', { class: 'row', style: 'gap:6px;min-width:0' }, pill(running ? 'En cours' : label, twice ? '--red' : fg, twice ? '--redBg' : bg, true),
        el('span', { class: 'caption', style: 'color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis' }, times)));
    rows.push([listRow(name, String(d.getDate()), isT, mid, dur(ms), null), running]);
  });
  let keep = rows.findIndex(x => x[1]); if (keep < 0) keep = rows.length - 1;
  const hidden = rows.filter((x, i) => i !== keep).map(x => x[0]);
  if (hidden.length) col.append(foldButton('▾ Voir toute la semaine (' + rows.length + ' jours)', hidden));
  rows.forEach(x => col.append(x[0]));
  // 4. Repos hebdomadaire
  const w = lastWeekly(rs, t), all = debts(rs, t);
  const shown = [...all.filter(d => d.from === w), ...visibleDebts(all, t).filter(d => d.from !== w)].sort((a, b) => a.deadline - b.deadline);
  const infraction = !!w && doubleReduced(rs, w, t);
  const late = shown.filter(d => d.paidBy == null && d.overdue(t)), due = shown.filter(d => d.paidBy == null && !d.overdue(t));
  col.append(headerLink('Repos hebdomadaire', (infraction || late.length) && typeof FicheScreen === 'function' ? 'Mes droits ›' : null, () => push(() => FicheScreen('repos-hebdo'))));
  const c4 = el('div', { class: 'card', style: 'gap:6px' });
  const line = (txt, c, sz = 13, w8 = 600) => el('div', { style: 'font-size:' + sz + 'px;font-weight:' + w8 + ';color:' + cssv(c) }, txt);
  const debtLines = (box, d, own) => {
    const pre = own ? '' : 'Hebdo du ' + dayNum(d.from.start) + ' · ';
    if (d.paidBy) box.append(line(pre + '✓ Compensé le ' + ddMM(dateOf(d.paidBy.end ?? t)) + ' (repos de ' + dur(d.paidBy.ms(t)) + ')', '--green'));
    else if (d.overdue(t)) box.append(line(pre + dur(d.ms) + ' non rendues (limite ' + ddMM(d.deadline) + ')', '--red'));
    else box.append(line(pre + '⚠ ' + dur(d.ms) + ' à compenser avant le ' + ddMM(d.deadline), '--warn'), el('div', { class: 'caption', style: 'color:var(--muted)' }, 'À rendre : repos de ' + dur(RC.NORMAL + d.ms) + ' ou hebdo de ' + dur(RC.HEBDO + d.ms)));
  };
  if (shown.length > 1) { const det = el('div', { class: 'col', style: 'gap:6px' }); shown.forEach(d => debtLines(det, d, d.from === w)); c4.append(foldButton('▾ Détail des compensations (' + shown.length + ')', [det]), det); }
  if (!w) c4.append(el('div', { style: 'font-size:14px;color:var(--muted)' }, 'Pas encore de repos de 24 h ou plus pointé.'));
  else {
    const e = w.end ?? t;
    c4.append(el('div', { class: 'row', style: 'gap:8px' }, el('div', { class: 'grow', style: 'font-size:15px;font-weight:600' }, dayNum(w.start) + ' ' + hm(w.start) + ' → ' + dayNum(e) + ' ' + hm(e)), el('div', { style: 'font-size:16px;font-weight:700' }, dur(w.ms(t)))));
    if (!compensation(w, t)) c4.append(line('✓ Repos normal (45 h ou plus)', '--green'));
    if (infraction) c4.append(line('⚠ Infraction : 2e hebdo réduit de suite (45\u00a0h obligatoires)', '--red'));
  }
  if (shown.length <= 1) shown.forEach(d => debtLines(c4, d, d.from === w));
  else {
    if (late.length) c4.append(line(dur(late.reduce((s, d) => s + d.ms, 0)) + ' non rendues (limite dépassée le ' + ddMM(new Date(Math.min(...late.map(d => d.deadline)))) + ')', '--red'));
    if (due.length) c4.append(line('⚠ ' + dur(due.reduce((s, d) => s + d.ms, 0)) + ' à compenser' + (due.length > 1 ? ' · la 1re avant le ' : ' avant le ') + ddMM(new Date(Math.min(...due.map(d => d.deadline)))), '--warn'));
  }
  col.append(c4, el('div', { class: 'caption' }, 'Calculé avec ton pointage. Le chronotachygraphe fait foi.'));
}
function sinceWeeklyCard(rs, open, t) {
  if (open && open.ms(t) >= RC.HEBDO_REDUIT) return null;
  const w = lastWeekly(rs, t); if (!w || w.end == null) return null;
  const elapsed = t - w.end, day = Math.floor(elapsed / (24 * HOUR)) + 1; if (day < 4) return null;
  const limit = w.end + RC.SIX_JOURS, late = t > limit;
  return el('div', { class: 'card', style: 'gap:6px' }, el('div', { style: 'font-size:13px;color:var(--muted)' }, 'Jours depuis ton repos hebdo'),
    el('div', { class: 'row', style: 'gap:6px;align-items:flex-end' }, el('div', { style: 'font-size:24px;font-weight:700' }, day > 6 ? 'Plus de 6 jours' : day + 'e jour'), day <= 6 ? el('div', { style: 'font-size:14px;color:var(--muted);padding-bottom:3px' }, '/ 6 jours') : null),
    el('div', { style: 'height:8px;border-radius:4px;background:var(--card2);overflow:hidden' }, el('div', { style: 'height:100%;width:' + Math.min(100, elapsed / RC.SIX_JOURS * 100) + '%;background:' + (late ? 'var(--red)' : 'var(--warnBar)') })),
    el('div', { style: 'font-size:13px;font-weight:600;color:' + (late ? 'var(--red)' : 'var(--warn)') }, late ? 'Repos hebdo en retard depuis ' + dayNum(limit) + ' ' + hm(limit) : (mustBeRegular(rs, t) ? '⚠ Repos hebdo de 45 h à commencer avant ' : '⚠ Repos hebdo à commencer avant ') + dayNum(limit) + ' ' + hm(limit)));
}
function averageCard(cat, t) {
  const a = avgService(Store.days(), dateOf(t), t); if (!a) return null;
  const [avg, n] = a, max = avgMaxHours(cat) * HOUR, ratio = avg / max;
  const [c, tc, txt] = avg > max ? ['--red', '--red', 'Au-dessus du plafond de ' + (max / HOUR) + ' h en moyenne'] : ratio >= 0.9 ? ['--warnBar', '--warn', '⚠ Proche du plafond : ' + dur(max - avg) + ' de marge en moyenne'] : ['--green', '--green', '✓ Dans la limite'];
  return el('div', { class: 'card', style: 'gap:6px' }, el('div', { class: 'row' }, el('div', { class: 'grow', style: 'font-size:13px;color:var(--muted)' }, n >= 12 ? 'Moyenne sur 12 semaines' : 'Moyenne sur ' + n + ' semaine' + (n > 1 ? 's' : '') + ' (sur 12)'), el('div', { style: 'font-size:13px;color:var(--muted)' }, (max / HOUR) + ' h max')),
    el('div', { style: 'font-size:24px;font-weight:700;font-variant-numeric:tabular-nums' }, dur(avg)),
    el('div', { style: 'height:8px;border-radius:4px;background:var(--card2);overflow:hidden' }, el('div', { style: 'height:100%;width:' + Math.min(100, ratio * 100) + '%;background:' + cssv(c) })),
    el('div', { style: 'font-size:13px;font-weight:600;color:' + cssv(tc) }, txt));
}
function gapDismissed(start) { return (Store.str('gapDismissed', '') || '').split(',').includes(String(start)); }
function gapAlert(rs, mon, t) {
  const r = longGap(rs, mon, t); if (!r || gapDismissed(r.start)) return null;
  const [first, last] = gapDays(r, dateOf(t)); if (last < first) return null;
  const txt = r.end == null ? 'Rien de pointé depuis le ' + dayNum(first) + '.' : iso(first) === iso(last) ? 'Rien de pointé le ' + dayNum(first) + '.' : 'Rien de pointé du ' + dayNum(first) + ' au ' + dayNum(last) + '.';
  return el('div', { class: 'row', style: 'gap:6px;background:var(--warnBg2);border-radius:14px;padding:10px 4px 10px 14px' },
    el('div', { class: 'grow col', style: 'gap:2px' }, el('div', { style: 'font-size:14px;font-weight:600;color:var(--warn)' }, '⚠ ' + txt + ' Oubli ?'), el('div', {}, el('button', { class: 'link', onclick: () => push(() => DayDetail(first)) }, 'Ajouter une journée ›'))),
    el('button', { class: 'icon-btn', 'aria-label': 'Masquer l\'alerte', style: 'color:var(--warn);font-size:18px;font-weight:700', onclick: () => { Store.set('gapDismissed', ((Store.str('gapDismissed', '') || '') + ',' + r.start).replace(/^,/, ''), 's'); render(); } }, '✕'));
}
function LegendeRepos() {
  const col = el('div', { class: 'col' }); col.append(backHeader('Légende · Repos'));
  const p = (t, fg, bg) => el('span', { style: 'font-size:12px;font-weight:700;border-radius:10px;padding:4px 8px;min-width:66px;text-align:center;display:inline-block;color:var(' + fg + ');background:var(' + bg + ')' }, t);
  const line = (b, t, s) => el('div', { class: 'rowi' }, b, el('div', { class: 'grow' }, el('div', { class: 'bold' }, t), el('div', { class: 'sub' }, s)));
  col.append(el('div', { class: 'rows' },
    line(p('Complet', '--green', '--greenBg'), 'Repos complet', '11 h ou plus entre deux services'),
    line(p('Réduit', '--blue', '--blueBg'), 'Repos réduit', 'De 9 h à 11 h · 3 au plus entre deux repos hebdo'),
    line(p('Fractionné ✓', '--green', '--greenBg'), 'Repos fractionné', '3 h puis 9 h dans les 24 h'),
    line(p('Hebdo', '--violet', '--violetBg'), 'Repos hebdo', '45 h (normal) ou 24 h (réduit, à compenser)'),
    line(p('Trop court', '--red', '--redBg'), 'Trop court', 'Moins de 9 h'),
    line(p('Non pointé', '--red', '--redBg'), 'Jour non pointé', 'Un jour prévu sans pointage : le repos n\'est pas compté')));
  col.append(el('div', { class: 'caption' }, 'Les traits sur les barres : 9 h, 11 h, 24 h, 45 h, ou l\'heure où les heures dues sont compensées.'));
  return col;
}

// ---------- Cloche « À voir » (Alertes)
function alertesList(t = now()) {
  const out = [], today = dateOf(t), rs = restsOf(t);
  const toRepos = () => { state.stack = []; state.tab = 0; state.sub = 2; render(); };
  const toJour = () => { state.stack = []; state.tab = 0; state.sub = 0; render(); };
  const w = lastWeekly(rs, t);
  if (w && doubleReduced(rs, w, t)) out.push({ urgent: true, title: 'Infraction : 2e repos hebdo réduit de suite', sub: 'Repos du ' + ddMM(dateOf(w.start)) + ' → ' + ddMM(dateOf(w.end ?? t)) + ' · ' + dur(w.ms(t)), where: 'Repos', go: toRepos });
  const ds = visibleDebts(debts(rs, t), t).filter(d => d.paidBy == null), late = ds.filter(d => d.overdue(t)), due = ds.filter(d => !d.overdue(t));
  if (late.length) out.push({ urgent: true, title: dur(late.reduce((s, d) => s + d.ms, 0)) + ' de repos non rendues', sub: 'Limite dépassée le ' + ddMM(new Date(Math.min(...late.map(d => d.deadline)))), where: 'Repos', go: toRepos });
  if (due.length) out.push({ urgent: false, title: dur(due.reduce((s, d) => s + d.ms, 0)) + ' de repos à compenser', sub: (due.length > 1 ? due.length + ' compensations · ' : '') + 'avant le ' + ddMM(new Date(Math.min(...due.map(d => d.deadline)))), where: 'Repos', go: toRepos });
  const g = longGap(rs, monday(today), t);
  if (g && !gapDismissed(g.start)) { const [f, l] = gapDays(g, today); if (!(l < f)) out.push({ urgent: false, title: 'Rien de pointé' + (iso(f) === iso(l) ? ' le ' + ddMM(f) : ' du ' + ddMM(f) + ' au ' + ddMM(l)), sub: 'Oubli ?', where: 'Ajouter', go: () => push(() => DayDetail(f)) }); }
  Store.missions().filter(m => !m.temp && !m.closed && m.endDate).forEach(m => {
    const left = Math.round((parseDate(m.endDate) - today) / 86400000);
    if (left >= 0 && left <= 2 && !(m.startDate && parseDate(m.startDate) > today)) out.push({ urgent: false, title: 'Contrat fini ' + (left === 0 ? 'aujourd\'hui' : left === 1 ? 'demain' : 'dans ' + left + ' jours'), sub: (m.societe || m.agence) + ' · prolonger ?', where: 'Mission', go: () => push(() => MissionEdit(m.id)) });
  });
  const fp = [[today, 'aujourd\'hui'], [addDays(today, 1), 'demain']].find(x => Feries.name(x[0]));
  if (fp) { const [d, q] = fp; const m = Store.missions().find(x => !x.temp && !x.closed && !(x.endDate && parseDate(x.endDate) < today) && worksOn(x, d)); if (m && !Store.daysOn(iso(d)).length) out.push({ urgent: false, title: 'Férié ' + q + ' (' + Feries.name(d) + ')', sub: 'Prévu travaillé dans ta mission', where: 'Jour', go: toJour }); }
  const act = Store.activeDay();
  if (act && act.start > 0 && t - act.start >= 14 * HOUR) out.push({ urgent: true, title: 'Service pas terminé', sub: 'En cours depuis ' + dur(t - act.start) + ' · fin oubliée ?', where: 'Jour', go: toJour });
  const ids = new Set(Store.missions().map(m => m.id));
  const sans = Store.days().filter(d => d.start > 0 && d.end != null && (!d.missionId || !ids.has(d.missionId)));
  if (sans.length) out.push({ urgent: false, title: sans.length === 1 ? 'Journée sans mission' : sans.length + ' journées sans mission', sub: 'À compléter pour calculer tes paniers', where: 'Compléter', go: () => typeof openSansMission === 'function' ? openSansMission() : push(() => DayDetail(parseDate(sans[0].date))) });
  const st = staleDays(t);
  if (st != null) out.push({ urgent: false, title: 'Pas de sauvegarde depuis ' + st + ' jours', sub: 'Pour ne rien perdre si tu changes de téléphone', where: 'Sauvegarder', go: saveFile });
  return out.sort((a, b) => (b.urgent ? 1 : 0) - (a.urgent ? 1 : 0));
}
/** Jours sans sauvegarde (plus de 7), comptés depuis la dernière sauvegarde ou la 1re journée pointée */
function staleDays(t) {
  const last = Store.str('lastExport', ''); let from = last ? parseDate(last) : null;
  if (!from) { const f = Store.days().filter(d => d.start > 0).map(d => parseDate(d.date)); if (!f.length) return null; from = new Date(Math.min(...f)); }
  const n = Math.floor((dateOf(t) - from) / 86400000); return n > 7 ? n : null;
}
const alKey = a => a.title.replace(/\d+/g, '#');
function alertesUnseen(list) { const seen = new Set((Store.str('alertesVues', '') || '').split('\n')); return list.filter(a => !seen.has(alKey(a))); }
function AlertesScreen() {
  const col = el('div', { class: 'col' }); col.append(backHeader('À voir'));
  const all = alertesList(); Store.set('alertesVues', all.map(alKey).join('\n'), 's');
  if (!all.length) { col.append(el('div', { class: 'card' }, el('div', { style: 'font-size:15px;font-weight:600;color:var(--green)' }, '✓ Rien à voir pour l\'instant.'))); return col; }
  const row = a => el('div', { class: 'rowi', style: 'cursor:pointer;gap:12px', onclick: a.go },
    el('span', { style: 'width:10px;height:10px;border-radius:5px;flex:none;background:var(' + (a.urgent ? '--red' : '--warn') + ')' }),
    el('div', { class: 'grow' }, el('div', { style: 'font-size:15px;font-weight:600' }, a.title), a.sub ? el('div', { class: 'caption', style: 'color:var(--muted)' }, a.sub) : null),
    el('span', { style: 'font-size:13px;font-weight:600;color:var(--accentText);white-space:nowrap' }, a.where + ' ›'));
  const u = all.filter(a => a.urgent), f = all.filter(a => !a.urgent);
  if (u.length) col.append(el('div', { class: 'hlink' }, el('div', { class: 'ttl' }, 'Urgent')), el('div', { class: 'rows' }, ...u.map(row)));
  if (f.length) col.append(el('div', { class: 'hlink' }, el('div', { class: 'ttl' }, 'À faire')), el('div', { class: 'rows' }, ...f.map(row)));
  col.append(el('div', { class: 'caption' }, 'Chaque ligne disparaît quand c\'est réglé.'));
  return col;
}
ICONS.bell = '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/>';
