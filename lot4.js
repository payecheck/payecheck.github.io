// PayeCheck iPhone — lot 4 : onglet Missions (Missions.kt, Contrat.kt) et onglet Vérifier (Verif.kt, Recap.kt), recopiés d'Android
'use strict';

// ---------- Outils mission (Mission dans Store.kt)
const SANS_MISSION = 'sans-mission';
const MOIS_L = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
const shortDate = d => d.getDate() + ' ' + MOIS_C[d.getMonth()] + ' ' + d.getFullYear();
const monthLabel = (y, mo) => MOIS_L[mo] + ' ' + y;
const isSal = m => !!m.contrat;
const mEnded = (m, today = dateOf(now())) => !!m.closed || (!!m.endDate && parseDate(m.endDate) < today);
const typeLabel = m => m.type === 'nationale' ? 'Nationale' : m.type === 'internationale' ? 'Internationale' : 'Régionale';
const repasLabel = m => m.repas === 'unique' ? 'Repas unique' : m.repas === 'place' ? 'Indemnité spéciale' : 'Repas';
const datesLabel = m => (m.startDate ? shortDate(parseDate(m.startDate)) : '?') + ' → ' + (m.endDate ? shortDate(parseDate(m.endDate)) : 'sans fin');
const mName = m => (isSal(m) ? [m.societe, m.contrat] : [m.agence, m.societe]).filter(x => x && x.trim()).join(' · ');
const daysOfMission = id => Store.days().filter(d => d.missionId === id);
const daysLeft = m => m.endDate ? Math.round((parseDate(m.endDate) - dateOf(now())) / 86400000) : null;
function startsAt(m, t = now()) {
  if (!m.startDate) return null; const start = parseDate(m.startDate), today = dateOf(t);
  const tm = m.startTime && /^\d\d:\d\d$/.test(m.startTime) ? m.startTime.split(':').map(Number) : null;
  if (start > today) return tm ? at(start, tm[0], tm[1]) : at(start, 0, 0);
  if (iso(start) !== iso(today) || !tm) return null;
  const a = at(today, tm[0], tm[1]); if (t >= a) return null;
  if (Store.daysOn(iso(today)).some(d => d.start > 0 && d.missionId === m.id)) return null;
  return a;
}
const mUpcoming = m => !mEnded(m) && startsAt(m) != null;
function mPill(m) {
  const a = mEnded(m) ? null : startsAt(m);
  const [t, fg, bg] = mEnded(m) ? [isSal(m) ? 'Terminé' : 'Terminée', '--muted', '--card2'] : a != null && iso(dateOf(a)) === iso(dateOf(now())) ? ['À ' + hm(a), '--accentText', '--warnBg']
    : a != null ? ['À venir', '--accentText', '--warnBg'] : isSal(m) ? ['En poste', '--green', '--greenBg'] : ['En cours', '--green', '--greenBg'];
  return el('span', { class: 'pill2', style: 'flex:none;color:var(' + fg + ');background:var(' + bg + ')' }, t);
}
function anciennete(soc, start, today = dateOf(now())) {
  const chez = 'Chez ' + (soc || 'ton employeur'); if (start > today) return chez + ' à partir du ' + shortDate(start) + '.';
  let months = (today.getFullYear() - start.getFullYear()) * 12 + today.getMonth() - start.getMonth(); if (today.getDate() < start.getDate()) months--;
  const y = Math.floor(months / 12); return chez + ' depuis ' + (y >= 1 ? y + (y > 1 ? ' ans' : ' an') : months >= 1 ? months + ' mois' : 'moins d\'un mois') + '.';
}
function daysFor(s, e) {
  if (!s || !e) return 31; const st = parseDate(s), en = parseDate(e); if (en < st || (en - st) / 86400000 > 6) return 31;
  let b = 0; for (let d = st; d <= en; d = addDays(d, 1)) b |= 1 << ((d.getDay() + 6) % 7); return b;
}
const daysAfterProlong = (m, newEnd) => m.workDays === daysFor(m.startDate, m.endDate) ? daysFor(m.startDate, newEnd) : m.workDays;
const chev = () => el('span', { style: 'color:var(--faint);display:inline-flex;flex:none' }, icon('chevR', 18));
const kv = (l, v, sub, go) => el('div', { class: 'rowi' + (go ? ' click' : ''), onclick: go || null }, el('div', { class: 'grow' }, el('div', { style: 'font-size:16px' }, l), sub ? el('div', { class: 'sub' }, sub) : null), v != null ? el('div', { style: 'font-size:15px;color:var(--muted);text-align:right' }, v) : null, go ? chev() : null);
const sect = t => el('div', { class: 'section' }, t);
function confirmSheet(title, msg, label, go) { sheet(title, msg, [{ label, kind: 'danger', go }, { label: 'Annuler', kind: 'link' }]); }
function supMs(m, days) {
  const ds = days.map(d => parseDate(d.date)); if (!ds.length) return 0;
  return weeks(new Date(Math.min(...ds)), new Date(Math.max(...ds))).flatMap(w => w.days).filter(x => x.day.missionId === m.id).reduce((s, x) => s + x.s25 + x.s50, 0);
}

// ---------- Onglet Missions (MissionsTab)
function MissionsTab() {
  const col = el('div', { class: 'col' }); col.append(appHeader());
  const sal = Store.salarie();
  col.append(el('h1', { class: 'title' }, sal ? 'Mon emploi' : 'Mes missions'));
  const all = Store.missions().filter(m => !m.temp);
  const ids = new Set(all.map(m => m.id));
  const sans = Store.days().filter(d => d.start > 0 && d.end != null && (!d.missionId || !ids.has(d.missionId)));
  if (typeof sansWarnLine === 'function') { const w = sansWarnLine(); if (w) col.append(w); }
  else if (sans.length) col.append(el('div', { class: 'row', style: 'gap:8px;background:var(--warnBg2);border-radius:14px;padding:10px 14px;cursor:pointer', onclick: () => push(() => DayDetail(parseDate(sans[0].date))) },
    el('div', { class: 'grow', style: 'font-size:14px;font-weight:600;color:var(--warn)' }, '⚠ ' + (sans.length === 1 ? 'Journée sans mission' : sans.length + ' journées sans mission') + ' · à compléter'), chev()));
  const ended = all.filter(m => mEnded(m)).sort((a, b) => (b.endDate || '').localeCompare(a.endDate || ''));
  const notEnded = all.filter(m => !mEnded(m)).reverse();
  const upcoming = notEnded.filter(mUpcoming).sort((a, b) => a.startDate.localeCompare(b.startDate));
  const current = notEnded.filter(m => !mUpcoming(m));
  const today = (Store.currentMission() || {}).id;
  const row = (m, sub) => el('div', { class: 'rowi click', style: 'min-height:64px', onclick: () => push(() => MissionDetail(m.id)) },
    el('div', { class: 'grow' }, el('div', { style: 'font-size:16px;font-weight:600' }, mName(m) || 'Mission'), el('div', { class: 'sub' }, sub)), mPill(m), chev());
  const horaire = m => m.startTime ? ' · prise de poste ' + m.startTime : '';
  const newBtn = label => el('button', { class: 'btn primary', onclick: () => { state.medit = null; push(() => MissionEdit('new')); } }, label);
  if (sal) {
    const cur = Store.currentMission();
    const m = (cur && isSal(cur) ? cur : null) || current.find(isSal) || upcoming[0];
    if (!m) col.append(el('div', { class: 'small muted' }, 'Aucun employeur enregistré.'));
    else {
      const since = m.startDate ? anciennete(m.societe, parseDate(m.startDate)).replace(/\.$/, '') : '';
      col.append(sect('Mon employeur'), el('div', { class: 'rows' }, row(m, [m.contrat, since].filter(Boolean).join(' · ')),
        kv('Horaires', m.startTime ? 'Prise de poste ' + m.startTime : 'Non renseignés', ['L', 'M', 'M', 'J', 'V', 'S', 'D'].filter((x, i) => (m.workDays >> i) & 1).join(' '), () => { state.medit = null; push(() => MissionEdit(m.id)); })),
        el('button', { class: 'btn primary', onclick: () => { state.medit = null; push(() => MissionEdit(m.id)); } }, 'Modifier mon emploi'));
    }
    col.append(el('button', { class: 'dashed', style: 'min-height:52px', onclick: () => { state.medit = null; push(() => MissionEdit('new')); } }, '+ Changer d\'employeur'),
      el('div', { class: 'caption' }, 'L\'ancien employeur reste dans l\'historique, avec ses journées.'));
    const others = all.filter(x => !m || x.id !== m.id);
    if (others.length) col.append(sect('Anciens employeurs'), el('div', { class: 'rows' }, ...others.map(x => row(x, datesLabel(x)))));
    return col;
  }
  col.append(sect('En cours'));
  if (!current.length) col.append(el('div', { class: 'small muted' }, 'Aucune mission en cours.'));
  else col.append(el('div', { class: 'rows' }, ...current.map(m => row(m, typeLabel(m) + ' · ' + (m.endDate ? datesLabel(m) : 'depuis le ' + (m.startDate ? shortDate(parseDate(m.startDate)) : '')) + (m.id === today && current.length > 1 ? ' · aujourd\'hui' : '')))));
  if (upcoming.length) col.append(sect('À venir'), el('div', { class: 'rows' }, ...upcoming.map(m => row(m, (m.startDate === iso(dateOf(now())) ? 'Aujourd\'hui' : datesLabel(m)) + horaire(m)))));
  col.append(newBtn('+ Nouvelle mission'));
  if (ended.length) {
    const rows = ended.slice(0, 3).map(m => row(m, datesLabel(m)));
    if (ended.length > 3) rows.push(el('div', { class: 'rowi click', style: 'justify-content:center;min-height:48px;font-size:14px;font-weight:600;color:var(--muted)', onclick: () => push(MissionsHistory) }, 'Voir tout l\'historique (' + ended.length + ')'));
    col.append(sect('Terminées'), el('div', { class: 'rows' }, ...rows));
  }
  return col;
}

/** Historique complet (MissionsScreen) */
function MissionsHistory() {
  const col = el('div', { class: 'col' }); col.append(backHeader('Mes missions'));
  const all = Store.missions().filter(m => !m.temp), cur = (Store.currentMission() || {}).id;
  const active = all.filter(m => !mEnded(m)).reverse(), ended = all.filter(m => mEnded(m)).sort((a, b) => (b.endDate || '').localeCompare(a.endDate || ''));
  col.append(sect('En cours · touche pour la choisir aujourd\'hui'));
  if (!active.length) col.append(el('div', { class: 'small muted' }, 'Aucune mission en cours.'));
  active.forEach(m => {
    const on = m.id === cur;
    col.append(el('div', { class: 'card', style: 'padding:12px 8px 2px 16px;gap:3px;cursor:pointer;' + (on ? 'box-shadow:inset 0 0 0 2px var(--warnBorder)' : ''), onclick: () => { Store.set('currentMission', m.id, 's'); pop(); } },
      el('div', { class: 'row', style: 'gap:12px;align-items:flex-start' }, el('div', { class: 'grow' }, el('div', { style: 'font-size:16px;font-weight:700' }, m.agence),
        el('div', { style: 'font-size:13px;color:var(--muted)' }, [m.societe, typeLabel(m), repasLabel(m)].filter(Boolean).join(' · ')), el('div', { class: 'caption' }, datesLabel(m))), mUpcoming(m) ? mPill(m) : null),
      el('div', { class: 'row', style: 'justify-content:flex-end;gap:16px' }, on && !mUpcoming(m) ? el('span', { style: 'font-size:13px;font-weight:700;color:var(--accentText)' }, 'Aujourd\'hui') : null,
        el('button', { class: 'link', onclick: e => { e.stopPropagation(); push(() => MissionDetail(m.id)); } }, 'Détail'))));
  });
  col.append(el('button', { class: 'dashed', onclick: () => { state.medit = null; push(() => MissionEdit('new')); } }, '+ Nouvelle mission'));
  col.append(sect('Historique · missions terminées'));
  if (!ended.length) col.append(el('div', { class: 'caption' }, 'Les missions terminées apparaîtront ici. Rien n\'est effacé.'));
  const views = ended.map(m => { const ds = daysOfMission(m.id).filter(d => d.start > 0); return el('div', { class: 'card row', style: 'padding:12px;gap:12px;cursor:pointer;flex-direction:row', onclick: () => push(() => MissionDetail(m.id)) },
    el('div', { class: 'grow' }, el('div', { style: 'font-size:15px;font-weight:700' }, mName(m)), el('div', { style: 'font-size:13px;color:var(--muted)' }, datesLabel(m) + ' · ' + new Set(ds.map(d => d.date)).size + ' j · ' + dur(ds.reduce((s, d) => s + workedMs(d), 0)))), chev()); });
  const older = views.slice(3);
  if (older.length) col.append(foldButton(older.length === 1 ? '▾ Voir la mission plus ancienne' : '▾ Voir les ' + older.length + ' missions plus anciennes', older));
  views.forEach(v => col.append(v));
  return col;
}

// ---------- Détail d'une mission (MissionDetailScreen)
function MissionDetail(id) {
  const col = el('div', { class: 'col' }); const m = Store.mission(id);
  col.append(backHeader(m ? (m.societe || m.agence || 'Mission') : 'Mission'));
  if (!m) { col.append(el('div', { class: 'muted' }, 'Mission introuvable.')); return col; }
  const sal = isSal(m), days = daysOfMission(m.id).filter(d => d.start > 0).sort((a, b) => b.date.localeCompare(a.date));
  const hours = days.reduce((s, d) => s + workedMs(d), 0), ended = mEnded(m), upcoming = mUpcoming(m);
  col.append(el('div', { class: 'row', style: 'gap:8px' }, mPill(m), el('div', { class: 'grow', style: 'font-size:13px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis' }, (sal ? m.contrat : m.agence) + ' · ' + typeLabel(m) + ' · ' + repasLabel(m))));
  col.append(sect(sal ? 'Contrat · ' + m.contrat : 'Contrat d\'intérim'));
  const rows = [kv(sal ? 'Date d\'embauche' : 'Début du contrat', m.startDate ? shortDate(parseDate(m.startDate)) : '—', sal && m.startDate ? anciennete(m.societe, parseDate(m.startDate)) : null)];
  if (!sal || m.contrat === 'CDD') rows.push(kv('Fin du contrat', m.endDate ? shortDate(parseDate(m.endDate)) : 'sans date de fin'));
  if ((m.prolong || []).length) { const l = m.prolong[m.prolong.length - 1]; rows.push(kv('Prolongations', String(m.prolong.length), 'Dernière notée le ' + (l.date ? shortDate(parseDate(l.date)) : '?') + ' (fin d\'avant : ' + (l.from ? shortDate(parseDate(l.from)) : 'sans fin') + ')')); }
  if (m.agenceMail) rows.push(kv(sal ? 'Mail du service paie' : 'Mail de l\'agence', null, m.agenceMail));
  col.append(el('div', { class: 'rows' }, ...rows));
  const left = daysLeft(m);
  if (!ended && !upcoming && left != null && left <= 7) col.append(el('div', { class: 'row', style: 'gap:10px;background:var(--warnBg);box-shadow:inset 0 0 0 1px var(--warnBorder);border-radius:14px;padding:10px 10px 10px 14px;min-height:48px' },
    el('div', { class: 'grow', style: 'font-size:14px;font-weight:600;color:var(--warnText)' }, left === 0 ? 'Le contrat finit aujourd\'hui' : left === 1 ? 'Le contrat finit demain' : 'Le contrat finit dans ' + left + ' jours'),
    el('button', { class: 'link', onclick: () => push(() => Prolonger(m.id)) }, 'Prolonger'),
    el('button', { class: 'link', onclick: () => confirmSheet('Clôturer la mission ?', mName(m) + '. Elle passe dans « Terminées ». Ses journées restent.', 'Clôturer', () => closeMission(m.id)) }, 'Clôturer')));
  col.append(sect('Horaires'), el('div', { class: 'rows' }, kv('Prise de poste', m.startTime || '—'), kv('Jours', ['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim'].filter((x, i) => (m.workDays >> i) & 1).join(' · ') || '—')));
  const sup = supMs(m, days), pan = days.flatMap(d => Paniers.compute(d)).filter(p => p.state === Paniers.OK);
  col.append(sect('Cette mission'), el('div', { class: 'rows' }, kv('Jours pointés', String(new Set(days.map(d => d.date)).size)), kv('Heures', dur(hours) + (sup > 0 ? ' · sup ' + dur(sup) : '')), kv('Paniers', pan.length + ' · ' + Paniers.euros(pan.reduce((s, p) => s + p.cents, 0)))));
  if (!ended && m.endDate) col.append(el('button', { class: 'btn primary', onclick: () => push(() => Prolonger(m.id)) }, 'Prolonger le contrat'));
  col.append(el('button', { class: 'btn secondary', onclick: () => { state.medit = null; push(() => MissionEdit(m.id)); } }, 'Modifier'),
    el('button', { class: 'btn secondary', onclick: () => sheet(sal ? 'Reprendre cet emploi' : 'Reprendre la mission', null, [
      { label: 'Continuer la même mission', kind: 'primary', go: () => { reopenMission(m.id); toast('Mission reprise'); render(); } },
      { label: 'Nouveau contrat (mêmes agence et société)', kind: 'secondary', go: () => { const c = Object.assign(JSON.parse(JSON.stringify(m)), { id: uuid(), startDate: iso(new Date()), endDate: '', prolong: [], closed: false }); state.medit = c; push(() => MissionEdit('new')); } },
      { label: 'Annuler', kind: 'link' }]) }, sal ? 'Reprendre cet emploi' : 'Reprendre cette mission'),
    el('button', { class: 'link danger', style: 'align-self:center;min-height:48px', onclick: () => deleteMissionFlow(m) }, sal ? 'Supprimer cet employeur' : 'Supprimer la mission'));
  col.append(sect('Journées'));
  if (!days.length) col.append(el('div', { class: 'caption' }, 'Aucune journée pointée pour cette mission.'));
  else {
    const dayRow = d => { const date = parseDate(d.date); return kv(longDate(date), d.end == null ? 'en cours' : dur(workedMs(d)), null, () => push(() => DayDetail(date))); };
    const mon = monday(dateOf(now()));
    const week = days.filter(d => parseDate(d.date) >= mon), before = days.filter(d => parseDate(d.date) < mon);
    if (week.length) col.append(el('div', { class: 'rows' }, ...week.map(dayRow)));
    const groups = {}; before.forEach(d => { const k = d.date.slice(0, 7); (groups[k] = groups[k] || []).push(d); });
    Object.keys(groups).sort().reverse().forEach(k => {
      const list = groups[k], n = new Set(list.map(d => d.date)).size, [y, mo] = k.split('-').map(Number);
      const label = monthLabel(y, mo - 1) + ' · ' + (n === 1 ? '1 jour' : n + ' jours'), card = el('div', { class: 'rows' }, ...list.map(dayRow));
      col.append(foldButton('▾ ' + label, [card], '▴ ' + label), card);
    });
  }
  return col;
}
function closeMission(id) { const m = Store.mission(id); if (!m) return; m.closed = true; Store.saveMission(m); if (m.endDate) Store.set('endok_' + m.id + '_' + m.endDate, true, 'b'); toast('Mission clôturée'); render(); }
function reopenMission(id) {
  const m = Store.mission(id); if (!m) return; const today = dateOf(now());
  if (m.endDate && parseDate(m.endDate) < today) { m.prolong = [...(m.prolong || []), { date: iso(today), from: m.endDate, to: '' }]; m.endDate = ''; }
  m.closed = false; Store.saveMission(m); Store.set('currentMission', id, 's');
}
function deleteMissionFlow(m) {
  const n = daysOfMission(m.id).filter(d => d.start > 0).length, title = isSal(m) ? 'Supprimer cet employeur ?' : 'Supprimer la mission ?', name = [m.agence, m.societe].filter(Boolean).filter((x, i, a) => a.indexOf(x) === i).join(' · ');
  const done = withDays => {
    const map = Store.dayMap();
    Object.keys(map).forEach(k => { const d = map[k]; if (d.missionId !== m.id) return; if (withDays && d.end != null) delete map[k]; else d.missionId = SANS_MISSION; });
    Store.set('days', JSON.stringify(map), 's'); Store.set('missions', JSON.stringify(Store.missions().filter(x => x.id !== m.id)), 's');
    if (Store.str('currentMission') === m.id) Store.del('currentMission');
    toast(isSal(m) ? 'Employeur supprimé' : 'Mission supprimée'); state.stack = state.stack.slice(0, -1); render();
  };
  if (!n) return confirmSheet(title, name || null, 'Supprimer', () => done(false));
  const j = n + ' journée' + (n > 1 ? 's' : '');
  sheet(title, name, [{ label: 'Garder ses ' + j + ' (à rattacher)', kind: 'secondary', go: () => done(false) },
    { label: 'Supprimer aussi ses ' + j, kind: 'danger', go: () => confirmSheet('Effacer ' + j + ' ?', 'C\'est définitif : ces heures et ces paniers disparaissent.', 'Effacer', () => done(true)) },
    { label: 'Annuler', kind: 'link' }]);
}

// ---------- Prolonger le contrat (Contrat.prolong)
function Prolonger(id) {
  const m = Store.mission(id); const col = el('div', { class: 'col' }); col.append(backHeader('Prolonger le contrat')); if (!m) return col;
  const today = dateOf(now()), oldEnd = m.endDate ? parseDate(m.endDate) : today, base = oldEnd < today ? today : oldEnd;
  const addM = (d, n) => { const x = new Date(d); x.setMonth(x.getMonth() + n); return x; };
  const st = state.prol && state.prol.id === id ? state.prol : (state.prol = { id, choice: 1, target: iso(addDays(base, 14)) });
  col.append(el('div', { class: 'muted small' }, 'Fin actuelle : ' + (m.endDate ? shortDate(oldEnd) : 'sans date') + '. Mets la nouvelle date de ton avenant.'));
  const opts = [['+1 semaine', () => iso(addDays(base, 7))], ['+2 semaines', () => iso(addDays(base, 14))], ['+1 mois', () => iso(addM(base, 1))]];
  const grid = el('div', { style: 'display:grid;grid-template-columns:1fr 1fr;gap:8px' });
  opts.forEach(([l, f], i) => grid.append(el('button', { class: 'btn ' + (st.choice === i && st.target ? 'primary' : 'secondary'), style: 'min-height:44px;font-size:14px', onclick: () => { st.choice = i; st.target = f(); render(); } }, l)));
  const di = el('input', { type: 'date', min: iso(today), value: st.target || '', style: 'position:absolute;inset:0;opacity:0' });
  di.addEventListener('change', () => { if (di.value && parseDate(di.value) >= today) { st.choice = 3; st.target = di.value; } else toast('Choisis une date à partir d\'aujourd\'hui'); render(); });
  grid.append(el('label', { class: 'btn ' + (st.choice === 3 && st.target ? 'primary' : 'secondary'), style: 'position:relative;min-height:44px;font-size:14px;display:flex;align-items:center;justify-content:center' }, 'Autre date…', di));
  col.append(grid, el('div', { class: 'row', style: 'gap:8px;border-radius:14px;box-shadow:inset 0 0 0 1px var(--accent);padding:12px 14px' }, el('div', { class: 'grow', style: 'font-size:14px;color:var(--muted)' }, 'Nouvelle fin'), el('div', { style: 'font-size:17px;font-weight:700' }, st.target ? shortDate(parseDate(st.target)) : 'sans date de fin')));
  const cb = el('input', { type: 'checkbox' }); cb.checked = !st.target; cb.addEventListener('change', () => { st.target = cb.checked ? '' : iso(addDays(base, 14)); st.choice = 1; render(); });
  col.append(el('label', { class: 'row', style: 'gap:10px;min-height:48px;font-size:15px' }, cb, 'Sans date de fin (mission longue)'));
  col.append(el('button', { class: 'btn primary', onclick: () => {
    const newEnd = st.target || ''; state.prol = null; if (newEnd === m.endDate) return pop();
    const f = Store.mission(id); f.prolong = [...(f.prolong || []), { date: iso(today), from: f.endDate, to: newEnd }]; f.workDays = daysAfterProlong(f, newEnd); f.endDate = newEnd; f.closed = false;
    Store.saveMission(f); toast('Contrat prolongé'); pop();
  } }, 'Enregistrer'), el('button', { class: 'link', style: 'align-self:center;min-height:44px', onclick: () => { state.prol = null; pop(); } }, 'Annuler'));
  return col;
}

// ---------- Mes agences (AgenciesScreen)
const agencies = () => { try { return JSON.parse(Store.str('agencies', '[]')); } catch (e) { return []; } };
const companies = () => { try { return JSON.parse(Store.str('companies', '[]')); } catch (e) { return []; } };
function agencyList() {
  const list = agencies(), names = new Set(list.map(a => a.name.toLowerCase()));
  Store.missions().filter(m => !m.temp && !isSal(m) && m.agence).forEach(m => { if (!names.has(m.agence.toLowerCase())) { names.add(m.agence.toLowerCase()); list.push({ name: m.agence, mail: m.agenceMail || '' }); } });
  return list.sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()));
}
function Agencies() {
  const col = el('div', { class: 'col' }); col.append(backHeader('Mes agences'));
  const ms = Store.missions().filter(m => !m.temp);
  const avatar = typeof agencyAvatar === 'function' ? n => agencyAvatar(n, 38) : n => el('span', { style: 'width:38px;height:38px;border-radius:19px;flex:none;display:flex;align-items:center;justify-content:center;background:var(--warnBg);color:var(--accentText);font-weight:700;font-size:14px' }, n.split(/\s+/).map(w => w[0] || '').join('').slice(0, 2).toUpperCase());
  const rows = agencyList().map(x => { const n = ms.filter(m => m.agence === x.name).length;
    return el('div', { class: 'rowi click', onclick: () => push(() => AgencyEdit(x.name)) }, avatar(x.name),
      el('div', { class: 'grow', style: 'min-width:0' }, el('div', { style: 'font-size:16px;font-weight:600' }, x.name), el('div', { class: 'caption', style: 'color:var(--muted)' }, [x.mail, n === 0 ? 'aucune mission' : n === 1 ? '1 mission' : n + ' missions'].filter(Boolean).join(' · '))),
      !x.mail ? el('span', { class: 'pill2', style: 'flex:none;color:var(--warn);background:var(--warnBg2)' }, '⚠ sans mail') : null, chev()); });
  rows.push(el('div', { class: 'rowi click', style: 'font-size:16px;font-weight:700;color:var(--accentText)', onclick: () => push(() => AgencyEdit(null)) }, '+ Ajouter une agence'));
  col.append(el('div', { class: 'rows' }, ...rows), el('div', { class: 'caption' }, 'Touche une agence pour son nom, son mail ou son logo.'));
  col.append(sect('Sociétés')); const co = companies();
  if (!co.length) col.append(el('div', { class: 'small muted' }, 'Aucune société.'));
  else col.append(el('div', { class: 'rows' }, ...co.map(x => kv(x.name, 'Retirer', x.repas === 'unique' ? 'Repas unique' : x.repas === 'place' ? 'Indemnité spéciale' : 'Repas',
    () => confirmSheet('Retirer ' + x.name + ' ?', 'Elle ne sera plus proposée.', 'Retirer', () => { Store.set('companies', JSON.stringify(companies().filter(c => c.name !== x.name)), 's'); render(); })))));
  col.append(el('div', { class: 'caption' }, 'Retirer un nom l\'enlève des choix. Les journées restent.'));
  return col;
}
function AgencyEdit(old) {
  const x = old ? agencyList().find(a => a.name === old) : null;
  const col = el('div', { class: 'col' }); col.append(backHeader(x ? 'Modifier l\'agence' : 'Ajouter une agence'));
  const n = el('input', { class: 'in', value: x ? x.name : '', placeholder: 'Ex. nom de l\'agence', autocapitalize: 'words' });
  const mail = el('input', { class: 'in', type: 'email', value: x ? x.mail : '', placeholder: 'paie@agence.fr', autocapitalize: 'off' });
  col.append(el('div', { class: 'card' }, typeof agencyLogoHead === 'function' ? agencyLogoHead(old, n, mail) : null, el('label', { class: 'f' }, 'Nom de l\'agence', n), el('label', { class: 'f' }, 'Mail (facultatif · pour les réclamations)', mail)));
  col.append(el('button', { class: 'btn primary', onclick: async () => {
    const nm = n.value.trim(), ml = mail.value.trim();
    if (!nm) return toast('Écris le nom de l\'agence');
    if (ml && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ml)) return toast('Le mail n\'est pas valide');
    if (agencyList().some(a => a.name.toLowerCase() === nm.toLowerCase() && a.name !== old)) return toast('Cette agence existe déjà');
    const list = agencies().filter(a => a.name !== old && a.name.toLowerCase() !== nm.toLowerCase()); list.push({ name: nm, mail: ml }); Store.set('agencies', JSON.stringify(list), 's');
    if (old) {
      Store.set('missions', JSON.stringify(Store.missions().map(m => m.agence === old && !isSal(m) ? Object.assign(m, { agence: nm, agenceMail: ml }) : m)), 's');
      if (nm !== old) { const all = Store.all(); Object.keys(all).filter(k => k.startsWith('fiche_') && k.endsWith('_' + old)).forEach(k => { all[k.slice(0, -old.length) + nm] = all[k]; delete all[k]; }); Store.write(all); }
    }
    if (typeof agencyLogoSave === 'function') await agencyLogoSave(old, nm);
    pop();
  } }, 'Enregistrer'));
  if (x) col.append(el('button', { class: 'link danger', style: 'align-self:center;min-height:48px', onclick: () => confirmSheet('Retirer ' + x.name + ' ?', 'Elle ne sera plus proposée. Tes missions et tes journées restent.', 'Retirer', () => { Store.set('agencies', JSON.stringify(agencies().filter(a => a.name !== x.name)), 's'); pop(); }) }, 'Retirer l\'agence'));
  return col;
}

// ---------- Vérifier (Verif.kt)
const V = {
  TOL: 0.05, HOUR_KEYS: [['normal', 'Normales'], ['s25', 'Sup. +25 %'], ['s50', 'Sup. +50 %'], ['nuit', 'Nuit']],
  REPAS: 'Indemnité repas', MIDI: 'Repas midi', SOIR: 'Repas soir',
  hours: ms => Math.floor(Math.max(0, ms) / MIN) / 60,
  fmt: h => h.toFixed(2).replace('.', ','),
  parse: s => { const t = String(s).trim().replace(',', '.').replace(/\s/g, ''); if (!t) return null; const v = Number(t); return isNaN(v) ? null : v; },
  agencies(y, mo) { return [...new Set(monthDays(y, mo).filter(x => x.day.missionId !== SANS_MISSION).map(x => x.agence))]; },
  pointe(y, mo, ag) {
    const ds = monthDays(y, mo).filter(x => x.agence === ag), pan = ds.flatMap(x => Paniers.compute(x.day)).filter(p => p.state === Paniers.OK);
    const paniers = {}, prix = {}; pan.forEach(p => { paniers[p.label] = (paniers[p.label] || 0) + 1; prix[p.label] = p.cents; });
    const s = f => ds.reduce((a, x) => a + x[f], 0);
    return { normal: V.hours(s('normal')), s25: V.hours(s('s25')), s50: V.hours(s('s50')), nuit: V.hours(s('night')), jours: new Set(ds.map(x => iso(x.date))).size, paniers, prix };
  },
  due: (p, l) => l === V.REPAS ? (p.paniers[V.MIDI] || 0) + (p.paniers[V.SOIR] || 0) : p.paniers[l] || 0,
  unit: (p, l) => l === V.REPAS ? (p.prix[V.MIDI] || p.prix[V.SOIR] || 0) : p.prix[l] || 0,
  fichePaniers(f) {
    const src = f.paniers || {}, out = {}; Object.keys(src).forEach(k => { if (k !== V.MIDI && k !== V.SOIR) out[k] = src[k]; });
    if (!(V.REPAS in out) && (V.MIDI in src || V.SOIR in src)) out[V.REPAS] = (src[V.MIDI] || 0) + (src[V.SOIR] || 0); return out;
  },
  shortLabel: l => ({ 'Indemnité repas': 'Repas', 'Repas unique de nuit': 'Repas nuit', 'Indemnité spéciale midi': 'Spéciale midi', 'Indemnité spéciale soir': 'Spéciale soir', 'Grand déplacement · 1 repas': 'Gd dépl. 1 repas', 'Grand déplacement · 2 repas': 'Gd dépl. 2 repas' })[l] || l,
  panierLabels(p, fp) { const pointed = Object.keys(p.paniers).map(l => l === V.MIDI || l === V.SOIR ? V.REPAS : l); return [...new Set([...pointed, ...Object.keys(fp)])].sort((a, b) => (a === V.REPAS ? 0 : 1) - (b === V.REPAS ? 0 : 1)); },
  value: (p, k) => p[k],
  ym: (y, mo) => y + '-' + pad(mo + 1),
  fiche(y, mo, ag) { const s = Store.str('fiche_' + V.ym(y, mo) + '_' + ag, ''); if (!s) return null; try { return JSON.parse(s); } catch (e) { return null; } },
  saveFiche(y, mo, ag, f) { Store.set('fiche_' + V.ym(y, mo) + '_' + ag, JSON.stringify(f), 's'); },
  validated: (y, mo) => Store.get('valide_' + V.ym(y, mo), 0) || 0,
  setValidated(y, mo, on) { if (on) Store.set('valide_' + V.ym(y, mo), Date.now(), 'l'); else Store.del('valide_' + V.ym(y, mo)); },
  locked(y, mo) { const t = new Date(); const cur = y > t.getFullYear() || (y === t.getFullYear() && mo >= t.getMonth()); return cur && !Store.bool('ficheOuverte_' + V.ym(y, mo)) && V.summary(y, mo) == null; },
  summary(y, mo) {
    let any = false, count = 0, cents = 0;
    V.agencies(y, mo).forEach(ag => {
      const f = V.fiche(y, mo, ag); if (!f) return; any = true; const p = V.pointe(y, mo, ag);
      V.HOUR_KEYS.forEach(([k]) => { if (k in f && Math.abs(f[k] - p[k]) > V.TOL) count++; });
      if ('jours' in f && f.jours !== p.jours) count++;
      const fp = V.fichePaniers(f);
      V.panierLabels(p, fp).forEach(l => { if (!(l in fp)) return; const d = fp[l] - V.due(p, l); if (d !== 0) count++; if (d < 0) cents += -d * V.unit(p, l); });
    });
    return any ? [count, cents] : null;
  },
};
const Recap = {
  visible(y, mo, today = new Date()) { return y < today.getFullYear() || (y === today.getFullYear() && mo < today.getMonth()) || (y === today.getFullYear() && mo === today.getMonth() && today.getDate() >= 28); },
  provisional: (y, mo, t = new Date()) => y === t.getFullYear() && mo === t.getMonth(),
  totals(y, mo) { const ds = monthDays(y, mo), pan = ds.flatMap(x => Paniers.compute(x.day)).filter(p => p.state === Paniers.OK); return { worked: ds.reduce((s, x) => s + x.worked, 0), sup: ds.reduce((s, x) => s + x.s25 + x.s50, 0), days: new Set(ds.map(x => iso(x.date))).size, paniers: pan.length, cents: Paniers.total(pan) }; },
  pl: n => n + ' panier' + (n > 1 ? 's' : ''),
  summaryLine(y, mo) { const t = Recap.totals(y, mo); return dur(t.worked) + ' · ' + Recap.pl(t.paniers) + (Recap.provisional(y, mo) ? ' · provisoire' : ''); },
  text(y, mo, t, prov) { return 'Total ' + monthLabel(y, mo) + (prov ? ' (provisoire)' : '') + '\nHeures : ' + dur(t.worked) + ' (' + (t.worked / HOUR).toFixed(2).replace('.', ',') + ' h)\nJours travaillés : ' + t.days + '\nPaniers : ' + Recap.pl(t.paniers) + ' · ' + Paniers.euros(t.cents); },
  totalCard(y, mo) {
    const t = Recap.totals(y, mo), prov = Recap.provisional(y, mo);
    const tile = (l, v, s) => el('div', { class: 'tile' }, el('div', { class: 'caption', style: 'color:var(--muted)' }, l), el('div', { style: 'font-size:18px;font-weight:700;font-variant-numeric:tabular-nums' }, v), el('div', { class: 'caption', style: 'color:var(--muted)' }, s));
    return el('div', { class: 'card', style: 'padding:14px;gap:10px' },
      el('div', { class: 'row', style: 'gap:8px' }, el('div', { class: 'grow', style: 'font-size:18px;font-weight:700' }, 'Total du mois'), el('button', { class: 'link', onclick: async () => { try { await navigator.clipboard.writeText(Recap.text(y, mo, t, prov)); toast('Total copié'); } catch (e) { toast('Copie impossible'); } } }, 'Copier')),
      el('div', {}, el('span', { class: 'pill2', style: prov ? 'color:var(--warnText);background:var(--warnBg)' : 'color:var(--green);background:var(--greenBg)' }, prov ? 'provisoire' : 'mois terminé')),
      el('div', { class: 'tiles' }, tile('Heures', dur(t.worked), t.days + ' jour' + (t.days > 1 ? 's' : '') + (t.sup > 0 ? ' · dont ' + dur(t.sup) + ' sup' : '')), tile('Paniers', Recap.pl(t.paniers), Paniers.euros(t.cents))),
      el('div', { class: 'caption' }, prov ? 'Le mois n\'est pas fini : les jours qui restent ne sont pas encore comptés.' : 'Toutes missions du mois. À recopier pour ton actualisation (avant le 15).'));
  },
};

function VerifyHome() {
  const col = el('div', { class: 'col' }); col.append(appHeader(), el('h1', { class: 'title' }, 'Vérifier ma paie'), el('div', { class: 'small muted' }, 'Recopie ta fiche de paie : l\'appli la compare à tes pointages, par agence.'));
  const t = new Date(), months = []; for (let i = 0; i < 12; i++) { const d = new Date(t.getFullYear(), t.getMonth() - i, 1); months.push([d.getFullYear(), d.getMonth()]); }
  const [py, pm] = months[1];
  if (V.agencies(py, pm).length && V.summary(py, pm) == null) col.append(el('div', { class: 'col', style: 'gap:4px;background:var(--warnBg);box-shadow:inset 0 0 0 1px var(--warnBorder);border-radius:18px;padding:12px 14px' },
    el('div', { style: 'font-size:15px;font-weight:700' }, 'Fiche de ' + monthLabel(py, pm).toLowerCase() + ' attendue'), el('div', { style: 'font-size:13px;color:var(--warnText)' }, 'Elle arrive en général entre le 12 et le 16. Regarde la cloche à partir du 12.')));
  const list = months.filter(([y, mo]) => V.agencies(y, mo).length);
  col.append(sect('Mes mois'));
  if (!list.length) { col.append(el('div', { class: 'card' }, el('div', { style: 'font-size:18px;font-weight:700' }, 'Aucun mois à vérifier pour l\'instant'), el('div', { class: 'small muted' }, 'Dès que tu as pointé des journées, le mois apparaît ici.'))); return col; }
  const monthRow = ([y, mo]) => {
    const s = V.summary(y, mo);
    const [tx, fg, bg] = V.validated(y, mo) > 0 ? ['✓ validé', '--green', '--greenBg'] : s == null && V.locked(y, mo) ? ['pas encore fini', '--muted', '--card2'] : s == null ? ['à saisir', '--accentText', '--warnBg']
      : s[0] === 0 ? ['✓ tout correspond', '--green', '--greenBg'] : s[1] > 0 ? ['écart ' + Paniers.euros(s[1]), '--red', '--redBg'] : [s[0] + ' écart' + (s[0] > 1 ? 's' : ''), '--red', '--redBg'];
    return el('div', { class: 'rowi click', style: 'min-height:64px', onclick: () => { state.vag = null; push(() => VerifyMonth(y, mo)); } },
      el('div', { class: 'grow', style: 'min-width:0' }, el('div', { style: 'font-size:16px;font-weight:600' }, monthLabel(y, mo)), el('div', { class: 'caption', style: 'white-space:nowrap;overflow:hidden;text-overflow:ellipsis' }, V.agencies(y, mo).join(' · ')),
        Recap.visible(y, mo) ? el('div', { class: 'caption', style: 'color:var(--muted)' }, Recap.summaryLine(y, mo)) : null),
      el('span', { class: 'pill2', style: 'flex:none;color:var(' + fg + ');background:var(' + bg + ')' }, tx), chev());
  };
  const isNow = ([y, mo]) => y === t.getFullYear() && mo === t.getMonth();
  const settled = ym => !isNow(ym) && (V.validated(...ym) > 0 || ((V.summary(...ym) || [1])[0] === 0));
  const done = list.filter(settled), open = list.filter(x => !settled(x));
  if (done.length) { const r = el('div', { class: 'rows' }, ...done.map(monthRow)); col.append(foldButton('▾ Voir les mois réglés (' + done.length + ')', [r]), r); }
  if (open.length) col.append(el('div', { class: 'rows' }, ...open.map(monthRow)));
  return col;
}

function VerifyMonth(y, mo) {
  const col = el('div', { class: 'col', style: 'gap:10px' }); col.append(backHeader(monthLabel(y, mo)));
  const ags = V.agencies(y, mo);
  if (!ags.length) { col.append(el('div', { class: 'muted' }, 'Aucune journée pointée ce mois-ci.')); return col; }
  if (Recap.visible(y, mo)) col.append(Recap.totalCard(y, mo));
  const validAt = V.validated(y, mo);
  if (validAt > 0) col.append(el('div', { class: 'col', style: 'gap:2px;background:var(--greenBg);border-radius:18px;padding:12px 16px 4px' }, el('div', { style: 'font-size:15px;font-weight:700;color:var(--green)' }, '✓ Validé le ' + dayMonth(new Date(validAt))),
    el('div', {}, el('button', { class: 'link', onclick: () => { V.setValidated(y, mo, false); render(); } }, 'Rouvrir ce mois'))));
  const ag = ags.includes(state.vag) ? state.vag : ags[0]; state.vag = ag;
  if (ags.length > 1) {
    const days = monthDays(y, mo);
    const pickAg = () => sheet('Choisir l\'agence', null, [...ags.map(a => {
      const ds = days.filter(x => x.agence === a), n = new Set(ds.map(x => iso(x.date))).size, cl = [...new Set(ds.map(x => (Store.mission(x.day.missionId) || {}).societe).filter(Boolean))];
      return { label: a + ' · ' + (cl.length ? cl.join(', ') + ' · ' : '') + n + (n > 1 ? ' jours' : ' jour'), kind: a === ag ? 'primary' : 'secondary', go: () => { state.vag = a; render(); } }; }), { label: 'Annuler', kind: 'link' }]);
    col.append(typeof pickField12 === 'function' ? pickField12('Agence', ag, pickAg) : el('div', { class: 'card row', style: 'flex-direction:row;padding:10px 14px;gap:8px;cursor:pointer', onclick: pickAg },
      el('div', { class: 'grow' }, el('div', { class: 'caption', style: 'color:var(--muted)' }, 'Agence'), el('div', { style: 'font-size:16px;font-weight:700;color:var(--accentText)' }, ag)), el('span', { style: 'color:var(--muted);transform:rotate(90deg);display:inline-flex' }, icon('chevR', 18))),
      el('div', { class: 'caption', style: 'color:var(--muted)' }, ags.length + ' agences ce mois-ci'));
  }
  const pt = V.pointe(y, mo, ag), fiche = V.fiche(y, mo, ag) || {}, fp = V.fichePaniers(fiche); fiche.paniers = fp;
  const save = () => V.saveFiche(y, mo, ag, fiche);
  const locked = V.locked(y, mo);
  if (locked) { const nx = new Date(y, mo + 1, 1);
    col.append(el('div', { class: 'col', style: 'gap:4px;background:var(--card2);border-radius:14px;padding:12px 14px 10px' }, el('div', { style: 'font-size:15px;font-weight:700' }, '🔒 ' + MOIS_L[mo] + ' n\'est pas terminé'),
      el('div', { style: 'font-size:13px;color:var(--muted)' }, 'Tu pourras recopier ta fiche de paie à partir du 1er ' + MOIS_L[nx.getMonth()].toLowerCase() + '. En attendant, tes heures pointées s\'affichent.'),
      el('div', {}, el('button', { class: 'link', style: 'min-height:40px', onclick: () => sheet('Ta fiche est déjà arrivée ?', 'Saisie ouverte. Les heures peuvent encore changer jusqu\'à la fin du mois.', [{ label: 'Ouvrir la saisie', kind: 'primary', go: () => { Store.set('ficheOuverte_' + V.ym(y, mo), true, 'b'); render(); } }, { label: 'Annuler', kind: 'link' }]) }, 'Ma fiche est déjà arrivée (fin de mission) ›')))); }
  const bLabel = el('span', { style: 'font-size:14px;font-weight:600' }), bValue = el('span', { class: 'grow', style: 'font-size:15px;font-weight:700;text-align:right' });
  const banner = el('div', { class: 'row', style: 'gap:8px;padding:10px 14px;min-height:48px;border-radius:14px' }, bLabel, bValue);
  if (!locked) col.append(banner);
  const sentClaim = typeof claimsAll === 'function' ? claimsAll().find(c => c.ym === V.ym(y, mo) && c.agence === ag && !c.settled) : null;
  if (sentClaim) col.append(el('div', { class: 'row', style: 'gap:8px;background:var(--warnBg);border-radius:14px;padding:8px 8px 8px 14px;min-height:48px' },
    el('div', { class: 'grow', style: 'font-size:14px;font-weight:600;color:var(--warnText)' }, 'Réclamation envoyée le ' + dayMonth(parseDate(sentClaim.date))),
    el('button', { class: 'link', onclick: () => confirmSheet('Annuler la réclamation ?', 'Retirée du suivi. Heures et fiche inchangées : tu peux la refaire.', 'Annuler la réclamation', () => { claimDel(sentClaim.id); render(); }) }, 'Annuler')));
  const refreshers = [];
  const refreshBanner = () => {
    const parts = []; let cents = 0, entered = false;
    V.HOUR_KEYS.forEach(([k, l]) => { if (k in fiche) { entered = true; const d = fiche[k] - pt[k]; if (Math.abs(d) > V.TOL) parts.push((d > 0 ? '+' : '−') + V.fmt(Math.abs(d)) + ' h ' + l.toLowerCase()); } });
    if ('jours' in fiche) { entered = true; const d = fiche.jours - pt.jours; if (d) parts.push((d > 0 ? '+' : '−') + Math.abs(d) + ' j'); }
    Object.keys(fp).forEach(l => { entered = true; const d = fp[l] - V.due(pt, l); if (d) parts.push((d > 0 ? '+' : '−') + Math.abs(d) + ' ' + V.shortLabel(l).toLowerCase()); if (d < 0) cents += -d * V.unit(pt, l); });
    if (!entered) { banner.style.background = 'var(--card2)'; banner.style.boxShadow = ''; bLabel.textContent = 'Recopie les chiffres de ta fiche de paie dans les cases orange.'; bLabel.style.color = 'var(--muted)'; bValue.textContent = ''; }
    else if (!parts.length) { banner.style.background = 'var(--greenBg)'; banner.style.boxShadow = ''; bLabel.textContent = '✓ Tout correspond'; bLabel.style.color = 'var(--green)'; bValue.textContent = ''; }
    else { banner.style.background = 'var(--redBg)'; banner.style.boxShadow = 'inset 0 0 0 1px var(--red)'; bLabel.textContent = 'Écart ·'; bLabel.style.color = 'var(--red)'; bValue.textContent = parts.join(' · ') + (cents > 0 ? ' (' + Paniers.euros(cents) + ')' : ''); }
    refreshers.forEach(f => f());
  };
  const COLS = '1.25fr 1fr .75fr .75fr';
  const gridRow = (label, field, pointe, ecart, indent, sub) => el('div', { style: 'display:grid;grid-template-columns:' + COLS + ';align-items:center;min-height:52px;border-top:1px solid var(--line)' },
    el('div', { style: 'min-width:0;padding-left:' + (indent ? 12 : 0) + 'px;padding-right:4px' }, el('div', { style: 'font-size:15px;font-weight:' + (indent ? 400 : 600) + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis' }, label), sub ? el('div', { class: 'caption', style: 'white-space:nowrap' }, sub) : null),
    el('div', { style: 'padding:0 4px' }, field), el('div', { style: 'font-size:15px;text-align:center;font-variant-numeric:tabular-nums' }, pointe), el('div', { style: 'text-align:center' }, ecart));
  const groupRow = (t, extra) => el('div', { style: 'padding:10px 0 2px;border-top:1px solid var(--line)' }, el('span', { style: 'font-size:13px;font-weight:700;color:var(--accentText)' }, t), extra ? el('span', { style: 'font-size:13px;color:var(--faint)' }, ' · ' + extra) : null);
  const tableCard = rows => { const c = el('div', { class: 'card', style: 'padding:0 14px;gap:0' }, ...rows); if (c.firstChild) c.firstChild.style.borderTop = '0'; return c; };
  const ecartView = () => el('span', { style: 'font-size:13px;font-weight:700;padding:4px 8px;border-radius:10px;color:var(--faint);font-variant-numeric:tabular-nums' }, '—');
  const setEcart = (v, d, tx) => { if (d == null) { v.textContent = '—'; v.style.background = ''; v.style.color = 'var(--faint)'; } else if (Math.abs(d) <= V.TOL) { v.textContent = '✓'; v.style.background = 'var(--greenBg)'; v.style.color = 'var(--green)'; } else { v.textContent = tx; v.style.background = 'var(--redBg)'; v.style.color = 'var(--red)'; } };
  const boxStyle = 'width:100%;height:38px;box-sizing:border-box;border-radius:10px;text-align:center;font:inherit;font-size:15px;color:var(--text);background:var(--card);border:1px solid var(--border);padding:0';
  const lockStyle = 'width:100%;height:38px;box-sizing:border-box;border-radius:10px;text-align:center;font:inherit;font-size:15px;color:var(--faint);background:var(--card2);border:1.5px dashed var(--border);padding:0';
  const header = t => el('div', { style: 'display:grid;grid-template-columns:' + COLS + ';align-items:end;padding:0 14px' }, el('div', { class: 'section', style: 'margin:0 0 0 -10px' }, t), ...['Fiche', 'Pointé', 'Écart'].map(x => el('div', { class: 'caption', style: 'text-align:center;color:var(--muted);font-weight:600;padding-top:6px' }, x)));
  const hourRow = (k, label, indent) => {
    const pv = pt[k], e = ecartView();
    refreshers.push(() => { const d = k in fiche ? fiche[k] - pv : null; setEcart(e, d, d == null ? '' : (d > 0 ? '+' : '−') + V.fmt(Math.abs(d))); });
    const inp = el('input', { type: 'text', inputmode: 'decimal', placeholder: locked ? '—' : '0,00', value: k in fiche ? V.fmt(fiche[k]) : '', 'aria-label': label + ' sur la fiche', style: locked ? lockStyle : boxStyle });
    if (locked) inp.disabled = true;
    inp.addEventListener('input', () => { inp.value = inp.value.replace(/[^0-9,.]/g, ''); const v = V.parse(inp.value); if (v == null) delete fiche[k]; else fiche[k] = v; save(); refreshBanner(); });
    return gridRow(label, inp, V.fmt(pv), e, indent);
  };
  const hoursRows = [hourRow('normal', 'Normales', false), groupRow('Heures sup.', V.fmt(pt.s25 + pt.s50) + '\u00a0h'), hourRow('s25', '+25 %', true), hourRow('s50', '+50 %', true), hourRow('nuit', 'Nuit', false)];
  { const e = ecartView(); refreshers.push(() => { const d = 'jours' in fiche ? fiche.jours - pt.jours : null; setEcart(e, d, d == null ? '' : (d > 0 ? '+' : '−') + Math.abs(d)); });
    const inp = el('input', { type: 'text', inputmode: 'numeric', placeholder: locked ? '—' : '0', value: 'jours' in fiche ? String(fiche.jours) : '', 'aria-label': 'Jours sur la fiche', style: locked ? lockStyle : boxStyle }); if (locked) inp.disabled = true;
    inp.addEventListener('input', () => { inp.value = inp.value.replace(/\D/g, ''); const v = parseInt(inp.value, 10); if (isNaN(v)) delete fiche.jours; else fiche.jours = v; save(); refreshBanner(); });
    hoursRows.push(gridRow('Jours', inp, String(pt.jours), e)); }
  col.append(header('Heures'), tableCard(hoursRows));
  const labels = V.panierLabels(pt, fp); col.append(header('Paniers'));
  const panRows = [];
  if (!labels.length) panRows.push(el('div', { style: 'font-size:14px;color:var(--muted);min-height:44px;display:flex;align-items:center' }, 'Aucun panier pointé ce mois-ci.'));
  labels.forEach(l => {
    const pv = V.due(pt, l), e = ecartView(), count = el('span', { style: 'flex:1;text-align:center;font-size:15px;font-weight:700;font-variant-numeric:tabular-nums' }, l in fp ? String(fp[l]) : '—');
    refreshers.push(() => { const d = l in fp ? fp[l] - pv : null; setEcart(e, d, d == null ? '' : (d > 0 ? '+' : '−') + Math.abs(d)); count.textContent = locked ? '—' : l in fp ? String(fp[l]) : '—'; });
    const change = delta => { const cur = l in fp ? fp[l] : pv; fp[l] = Math.max(0, l in fp ? cur + delta : cur); save(); refreshBanner(); };
    const step = (t, d) => el('button', { 'aria-label': l + (d < 0 ? ' moins un' : ' plus un'), style: 'width:24px;height:100%;border:0;background:none;font:inherit;font-size:18px;font-weight:700;color:var(--accentText);cursor:pointer;padding:0', onclick: () => change(d) }, t);
    const stepper = el('div', { style: 'display:flex;align-items:center;' + (locked ? lockStyle : boxStyle) }, locked ? null : step('−', -1), count, locked ? null : step('+', 1));
    panRows.push(gridRow(V.shortLabel(l), stepper, String(pv), e, false, l === V.REPAS ? 'midi ' + (pt.paniers[V.MIDI] || 0) + ' + soir ' + (pt.paniers[V.SOIR] || 0) : null));
  });
  if (!locked) panRows.push(el('button', { style: 'width:100%;min-height:48px;border:0;border-top:1px solid var(--line);background:none;font:inherit;font-size:15px;font-weight:700;color:var(--accentText);cursor:pointer', onclick: () => {
    const names = [V.REPAS, 'Repas unique', 'Casse-croûte', 'Repas unique de nuit', 'Indemnité spéciale midi', 'Indemnité spéciale soir', 'Grand déplacement · 1 repas', 'Grand déplacement · 2 repas'].filter(n => !labels.includes(n));
    if (names.length) sheet('Panier sur la fiche', null, [...names.map(n => ({ label: n, kind: 'secondary', go: () => { fp[n] = 1; save(); render(); } })), { label: 'Annuler', kind: 'link' }]);
  } }, '+ Ajouter un panier de la fiche'));
  col.append(tableCard(panRows));
  const claimValue = el('span', { class: 'grow', style: 'font-size:15px;font-weight:700;text-align:right;color:var(--faint)' }, '—'); let clean = false;
  if (!locked) col.append(el('div', { class: 'card row', style: 'flex-direction:row;padding:12px 16px;min-height:52px;gap:8px' }, el('span', { style: 'font-size:15px;font-weight:700' }, 'À réclamer'), claimValue));
  refreshers.push(() => {
    let h = 0; V.HOUR_KEYS.forEach(([k]) => { if (k in fiche) { const d = pt[k] - fiche[k]; if (d > V.TOL) h += d; } });
    let n = 0; labels.forEach(l => { if (l in fp) { const d = V.due(pt, l) - fp[l]; if (d > 0) n += d; } });
    const any = V.HOUR_KEYS.some(([k]) => k in fiche) || 'jours' in fiche || Object.keys(fp).length > 0, parts = [];
    if (h > V.TOL) parts.push(dur(h * HOUR)); if (n > 0) parts.push(n + ' panier' + (n > 1 ? 's' : ''));
    clean = any && !parts.length;
    claimValue.textContent = !any ? 'Saisis ta fiche' : !parts.length ? 'Rien ✓' : parts.join(' · ');
    claimValue.style.color = !any ? 'var(--faint)' : !parts.length ? 'var(--green)' : 'var(--red)';
  });
  col.append(el('div', { class: 'caption' }, 'Heures en décimal (17,33 = 17 h 20), écart toléré 0,05 h. − et + partent du nombre pointé. Repas : recopie seulement le total « Indemnité repas ».'));
  if (locked) col.append(el('div', { class: 'caption' }, 'Les heures pointées continuent de bouger jusqu\'à la fin du mois.'));
  else {
  const claimBtn = typeof ReclamationScreen === 'function' ? el('button', { class: 'btn primary', onclick: () => { state.recl = null; push(() => ReclamationScreen(y, mo, ag)); } }, 'Préparer ma réclamation') : null;
  if (claimBtn) { col.append(claimBtn); refreshers.push(() => { claimBtn.style.display = clean ? 'none' : ''; }); }
  if (validAt === 0) {
    const validate = () => {
      const missing = ags.filter(a => !V.fiche(y, mo, a)), n = (V.summary(y, mo) || [0])[0];
      const done = () => { V.setValidated(y, mo, true); toast(monthLabel(y, mo) + ' validé'); pop(); };
      if (n === 0 && !missing.length) return done();
      sheet('Valider avec un écart ?', [n > 0 ? 'Il reste ' + n + ' écart' + (n > 1 ? 's' : '') + ' sur ta fiche.' : null, missing.length ? 'Fiche non saisie : ' + missing.join(', ') + '.' : null, 'Valide si c\'est réglé avec ton agence.'].filter(Boolean).join(' '), [{ label: 'Valider', kind: 'primary', go: done }, { label: 'Annuler', kind: 'link' }]);
    };
    const vMain = el('button', { class: 'btn primary', onclick: validate }, 'Valider ce mois'), vSub = el('button', { class: 'btn secondary', onclick: validate }, 'Valider ce mois');
    col.append(vMain, vSub);
    refreshers.push(() => { vMain.style.display = clean ? '' : 'none'; vSub.style.display = clean ? 'none' : ''; });
  }
  }
  if (typeof ReleveScreen === 'function') col.append(el('button', { class: 'btn secondary', onclick: () => { state.rag = ag; push(() => ReleveScreen(y, mo, ag)); } }, 'Voir le relevé PDF'));
  refreshBanner();
  return col;
}

// ---------- Cloche : fiche de paie du mois dernier à vérifier (dès le 12)
const _alertesLot3 = alertesList;
alertesList = function (t = now()) {
  const out = _alertesLot3(t), d = new Date(t), p = new Date(d.getFullYear(), d.getMonth() - 1, 1);
  if (d.getDate() >= 12 && V.agencies(p.getFullYear(), p.getMonth()).length && V.summary(p.getFullYear(), p.getMonth()) == null)
    out.push({ urgent: false, title: 'Fiche de paie de ' + MOIS_L[p.getMonth()].toLowerCase() + ' à vérifier', sub: V.agencies(p.getFullYear(), p.getMonth()).join(', '), where: 'Vérifier', go: () => { state.stack = []; state.tab = 2; render(); } });
  return out.sort((a, b) => (b.urgent ? 1 : 0) - (a.urgent ? 1 : 0));
};
