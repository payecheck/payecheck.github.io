/* PayeCheck web — lot 11 : détail d'une journée comme Android (DayDetail.kt) et Heures › Mois (HeuresUi.kt : paniers du mois, par agence).
 * Un écran par service, comme Android : les autres services du même jour ont leur lien. */

// ---------- Choisir une ou deux heures (les fenêtres d'heure d'Android)
function timeSheet(title, fields, onOk) {
  const bg = el('div', { class: 'sheet-bg' }), close = () => bg.remove();
  const inputs = fields.map(([label, v]) => { const i = el('input', { class: 'in', type: 'time', value: v }); return [label, i]; });
  bg.append(el('div', { class: 'sheet' }, el('h2', {}, title),
    ...inputs.map(([label, i]) => label ? el('label', { class: 'f' }, label, i) : i),
    el('button', { class: 'btn primary', onclick: () => { const vals = inputs.map(([, i]) => i.value); if (vals.some(v => !/^\d\d:\d\d$/.test(v))) return toast('Choisis l\'heure'); close(); onOk(...vals.map(v => v.split(':').map(Number))); } }, 'OK'),
    el('button', { class: 'btn link', onclick: close }, 'Annuler')));
  bg.addEventListener('click', e => { if (e.target === bg) close(); }); document.body.append(bg);
}
const hhmm = ms => { const d = new Date(ms); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
/** Heure sur la date de la journée ; si elle est avant le début, c'est le lendemain (service de nuit) */
function afterStart(start, h, m) { let t = at(dateOf(start), h, m); if (t <= start) t = at(addDays(dateOf(start), 1), h, m); return t; }
const delDay = key => { const mm = Store.dayMap(); delete mm[key]; Store.set('days', JSON.stringify(mm), 's'); };
const emptyDay = (date, missionId, extra) => Object.assign({ date, missionId, start: 0, end: null, pauses: [], sortiIdf: null, repos: false, repasMode: null, decouche: null, removed: [], added: [], n: 1, carte: 0 }, extra);
const repasName = r => r === 'unique' ? 'Repas unique' : r === 'place' ? 'Indemnité spéciale' : 'Repas';

function ddRow(label, value, sub, go, valueStyle = '') {
  return el('div', { class: 'rowi' + (go ? ' click' : ''), onclick: go || null },
    el('div', { class: 'grow' }, el('div', { style: 'font-size:16px' }, label), sub ? el('div', { class: 'sub' }, sub) : null),
    value != null ? el('div', { style: 'font-size:16px;color:var(--muted);' + valueStyle }, value) : null, go ? el('span', { class: 'chev' }, '›') : null);
}
function segChoice(opts, cur, onPick) { return el('div', { class: 'choice' }, ...opts.map(([v, l]) => el('button', { class: v === cur ? 'on' : '', onclick: () => v !== cur && onPick(v) }, l))); }

/** Détail d'une journée : voir et corriger le début, la fin, les pauses, les repas du jour (DayDetail) */
function DayDetailX(date, n = 1) {
  const key = iso(date), dk = n <= 1 ? key : key + '#' + n;
  const col = el('div', { class: 'col' });
  col.append(backHeader(longDate(date) + (n > 1 ? ' · ' + n + 'e service' : '')));
  const d = Store.dayMap()[dk];
  const save = f => { const x = Store.dayMap()[dk]; if (!x) return; f(x); Store.saveDay(x); render(); };

  if (!d || !(d.start > 0)) {
    ferieSectionX(col, date);
    col.append(el('div', { class: 'card', style: 'gap:10px' },
      el('div', { style: 'font-size:18px;font-weight:700' }, d && d.repos ? 'Jour de repos' : 'Pas de pointage ce jour-là'),
      el('div', { class: 'muted', style: 'font-size:14px' }, 'Tu as oublié de pointer ? Saisis la journée à la main.')));
    col.append(el('button', { class: 'btn primary', onclick: () => enterDayX(date, n, d) }, 'Saisir cette journée'));
    if (d && d.repos) col.append(el('button', { class: 'link', style: 'align-self:center', onclick: () => { delDay(dk); render(); } }, 'Retirer le repos'));
    else if (!d && n === 1 && date <= dateOf(now())) col.append(el('button', { class: 'link', style: 'align-self:center', onclick: () => {
      const m = Store.missions().find(x => !x.temp && worksOn(x, date)); Store.saveDay(emptyDay(key, m ? m.id : '', { repos: true })); render(); } }, 'Marquer comme repos'));
    return col;
  }

  const m = Store.mission(d.missionId);
  col.append(el('div', { style: 'font-size:14px;color:var(--muted)' }, m ? missionName(m) : 'Mission supprimée'));
  // Autre service commencé le même jour (reprise après repos)
  Store.daysOn(key).filter(o => o.start > 0 && (o.n || 1) !== n).forEach(o => col.append(el('button', { class: 'link', style: 'align-self:flex-start', onclick: () => push(() => DayDetailX(date, o.n || 1)) },
    ((o.n || 1) > 1 ? 'Voir le ' + o.n + 'e service de ce jour' : 'Voir le 1er service de ce jour') + ' (' + hm(o.start) + ') ›')));

  // Début / fin / total / amplitude
  const amp = Math.max(0, (d.end ?? now()) - d.start), lv = amp > 15 * HOUR ? 2 : amp > 13 * HOUR ? 1 : 0;
  col.append(el('div', { class: 'rows' },
    ddRow('Début', hm(d.start), null, () => timeSheet('Heure de début', [[null, hhmm(d.start)]], ([h, mi]) => save(x => { x.start = at(dateOf(x.start), h, mi); }))),
    ddRow('Fin', d.end == null ? 'en service' : hm(d.end), null, () => timeSheet(d.end == null ? 'J\'ai fini à' : 'Heure de fin', [[null, hhmm(d.end ?? now())]], ([h, mi]) => save(x => {
      if (x.end == null) {
        // Fin de service oubliée : une pause en cours s'arrête à cette heure
        const end = Math.min(afterStart(x.start, h, mi), now());
        x.pauses = (x.pauses || []).map(p => p.end == null ? Object.assign(p, { end: Math.max(p.start, end) }) : p).filter(p => p.start < end);
        x.end = end; Store.set('formula', 0, 'i'); Store.set('formulaStep', 0, 'i');
      } else x.end = afterStart(x.start, h, mi);
    }))),
    ddRow('Temps travaillé', dur(workedMs(d))),
    ddRow('Amplitude', dur(amp), lv === 1 ? 'repos réduit (9 h) derrière' : lv === 2 ? 'plus de 15 h : repos trop court' : null, null, lv ? 'font-weight:700;color:var(' + (lv === 2 ? '--red' : '--warn') + ')' : '')));
  const lim = limitHours(d), over = workedMs(d) - lim * HOUR;
  if (over > 0) col.append(el('div', { style: 'font-size:14px;font-weight:600;color:var(--red);background:var(--redBg);border-radius:12px;padding:10px 12px' },
    'Journée trop longue : ' + dur(workedMs(d)) + ' pour ' + lim + ' h maximum ' + (lim === 10 ? '(travail entre minuit et 5 h)' : '') + '. Vérifie ton pointage ; si c\'est juste, garde une preuve.'));

  // Pauses
  col.append(el('div', { class: 'section row', style: 'gap:6px' }, el('span', { style: 'display:inline-flex' }, icon('bed', 16)), 'Pauses'));
  const pRows = (d.pauses || []).map((pz, i) => {
    const e = pz.end, tr = e != null && isTranche(e - pz.start);
    return ddRow('Pause ' + (i + 1), e == null ? 'en cours' : hm(pz.start) + ' – ' + hm(e) + ' · ' + dur(e - pz.start), tr ? 'Repos fractionné 3 h + 9 h : 3 h faites · 9 h suffiront ensuite' : null, e == null ? null : () => editPauseX(d, i, dk));
  });
  col.append(el('div', { class: 'rows' }, ...(pRows.length ? pRows : [ddRow('Aucune pause', null)])));
  if (typeof pausesLigne === 'function' && ((d.pauses || []).length || workedMs(d) >= 6 * HOUR)) col.append(pausesLigne(d));
  col.append(el('button', { class: 'link', style: 'align-self:flex-start', onclick: () => pauseTimesX(d, dk, -1, '12:00', '12:45') }, '+ Ajouter une pause'));

  // Photos du jour (preuves)
  if (typeof photosSection === 'function') col.append(...photosSection(date));

  // Repas ce jour-là (si ce jour tu as mangé autrement que d'habitude)
  const missionMode = (m && m.repas) || 'repas', base = Paniers.baseMode(d, m);
  col.append(el('div', { class: 'section' }, 'Repas ce jour-là'),
    segChoice([['repas', 'Route'], ['unique', 'Unique'], ['place', 'Spéciale']], base, v => save(x => { x.repasMode = v === missionMode ? null : v; })),
    el('div', { class: 'caption' }, d.repasMode == null ? 'Comme la mission (' + repasName(missionMode) + ').' : 'Pour ce jour seulement. La mission reste en ' + repasName(missionMode) + '.'));
  if (base === 'unique') col.append(el('div', { class: 'section' }, 'Sorti de l\'Île-de-France ce jour-là ?'),
    segChoice([['non', 'Non'], ['oui', 'Oui, sorti']], d.sortiIdf === true ? 'oui' : 'non', v => save(x => { x.sortiIdf = v === 'oui'; })),
    el('div', { class: 'caption' }, 'Oui = repas classique ce jour-là. Le réglage de la mission ne change pas.'));
  if (m && m.type !== 'regionale') col.append(el('div', { class: 'section' }, 'Découché ce soir-là ?'),
    segChoice([['non', 'Non'], ['oui', 'Oui, découché']], d.decouche === true ? 'oui' : 'non', v => save(x => { x.decouche = v === 'oui'; })));

  // Paniers calculés
  if (d.end != null) col.append(paniersCard(d));
  col.append(el('button', { class: 'link danger', style: 'align-self:center;min-height:48px;margin-top:10px', onclick: () => confirmSheet('Supprimer la journée ?', longDate(date), 'Supprimer', () => { delDay(dk); pop(); }) }, 'Supprimer cette journée'));
  return col;
}

/** Férié non travaillé : payé ou non, et combien d'heures, 7 h par défaut (DayDetail.ferieSection) */
function ferieSectionX(col, date) {
  const name = Feries.name(date); if (!name) return;
  const f = ferieChome(date), key = iso(date);
  const card = el('div', { class: 'card', style: 'gap:10px' }, el('div', {}, badge('Férié · ' + name, 'sup')));
  if (!f) { card.append(el('div', { class: 'muted', style: 'font-size:14px' }, 'Non payé : jour hors mission, pas entre deux jours travaillés chez le même client.')); col.append(card); return; }
  card.append(el('div', { style: 'font-size:18px;font-weight:700' }, f.paid ? 'Férié chômé · payé' : 'Férié chômé · marqué non payé'));
  if (!f.paid && Store.get('ferie_' + key) === undefined) card.append(el('div', { class: 'muted', style: 'font-size:14px' }, 'Moins de 3 mois d\'ancienneté : non payé (art. L3133-3). Le 1er mai est toujours payé.'));
  card.append(segChoice([['oui', 'Payé'], ['non', 'Non payé']], f.paid ? 'oui' : 'non', v => { Store.set('ferie_' + key, v === 'oui' ? FERIE_DEFAULT_MIN : -1, 'i'); render(); }));
  if (f.paid) card.append(el('div', { class: 'rows' }, ddRow('Heures payées', dur(f.minutes * MIN), '7 h par défaut · touche pour changer',
    () => timeSheet('Heures payées ce jour', [[null, String(Math.floor(f.minutes / 60)).padStart(2, '0') + ':' + String(f.minutes % 60).padStart(2, '0')]], ([h, mi]) => { Store.set('ferie_' + key, h * 60 + mi, 'i'); render(); }))));
  card.append(el('div', { class: 'caption' }, 'En mission : payé sur ta journée habituelle, sans majoration, si les salariés du client le sont.'));
  col.append(card);
}

/** Toucher une pause : modifier ses heures ou la supprimer (DayDetail.editPause) */
function editPauseX(d, i, dk) {
  const pz = d.pauses[i], e = pz.end;
  sheet('Pause ' + (i + 1) + ' · ' + hm(pz.start) + ' – ' + hm(e), null, [
    { label: 'Modifier les heures', go: () => pauseTimesX(d, dk, i, hhmm(pz.start), hhmm(e)) },
    { label: 'Supprimer la pause', kind: 'danger', go: () => confirmSheet('Supprimer cette pause ?', hm(pz.start) + ' – ' + hm(e) + ' · ' + dur(e - pz.start) + '\nLe temps travaillé sera recalculé.', 'Supprimer',
      () => { const x = Store.dayMap()[dk]; x.pauses.splice(i, 1); Store.saveDay(x); render(); }) },
    { label: 'Annuler', kind: 'link' }]);
}
/** Début puis fin de la pause ; une pause qui empiète sur une autre n'est pas enregistrée (DayDetail.overlaps) */
function pauseTimesX(d, dk, i, s, e) {
  timeSheet(i < 0 ? 'Ajouter une pause' : 'Modifier la pause', [['Début de la pause', s], ['Fin de la pause', e]], ([h1, m1], [h2, m2]) => {
    const x = Store.dayMap()[dk]; if (!x) return;
    const ns = afterStart(x.start, h1, m1), ne = afterStart(ns, h2, m2);
    const k = x.pauses.findIndex((p, j) => j !== i && p.start < ne && (p.end ?? now()) > ns);
    if (k >= 0) { const o = x.pauses[k]; return sheet('Heures impossibles', 'Cette pause empiète sur la pause ' + (k + 1) + ' (' + hm(o.start) + ' – ' + (o.end != null ? hm(o.end) : 'en cours') + '). Choisis d\'autres heures.', [{ label: 'OK', kind: 'primary' }]); }
    const np = { start: ns, end: ne, planned: Math.round((ne - ns) / MIN) };
    if (i < 0) x.pauses.push(np); else x.pauses[i] = Object.assign(x.pauses[i], np);
    x.pauses.sort((a, b) => a.start - b.start); Store.saveDay(x); render();
  });
}
/** Journée oubliée : on saisit le début puis la fin (DayDetail.enterDay) */
function enterDayX(date, n, old) {
  const m = Store.missions().find(x => !x.temp && worksOn(x, date)) || Store.currentMission();
  if (!m) return toast('Ajoute d\'abord une mission');
  const st = /^\d\d:\d\d$/.test(m.startTime || '') ? m.startTime : '06:00', [sh, sm] = st.split(':').map(Number);
  timeSheet('Saisir cette journée', [['Heure de début', st], ['Heure de fin', String((sh + 9) % 24).padStart(2, '0') + ':' + String(sm).padStart(2, '0')]], ([h1, m1], [h2, m2]) => {
    const start = at(date, h1, m1), end = afterStart(start, h2, m2);
    if (old) delDay(dayKey(old));
    Store.saveDay(emptyDay(iso(date), m.id, { start, end, n })); render();
  });
}

// ---------- Heures › Mois : paniers du mois (barre + tableau) et « Par agence · heures sup semaine par semaine »
function shortPanier(label) {
  const l = label.toLowerCase();
  if (l.includes('grand')) return l.includes('2') ? 'Gd dépl. 2 r.' : 'Gd dépl. 1 r.';
  if (l.includes('nuit')) return 'Repas nuit'; if (l.includes('casse')) return 'Casse-croûte'; if (l.includes('midi')) return 'Repas midi';
  if (l.includes('soir')) return 'Repas soir'; if (l.includes('découch')) return 'Découcher'; if (l.includes('spécial')) return 'Spéciale';
  return label.length > 12 ? label.split(' ')[0] : label;
}
const PANIER_BLUES = ['#A9C1FF', '#6D8FE0', '#3D5A9E', '#2C4170', '#CFDBFF'];
function paniersMoisCard(md, y, mo) {
  const pans = md.map(x => Paniers.compute(x.day)).flat().filter(p => p.state === Paniers.OK); if (!pans.length) return null;
  const open = () => push(() => PaniersHistorique(y, mo));
  const g = {}; pans.forEach(p => { const k = shortPanier(p.label); (g[k] = g[k] || []).push(p); });
  const groups = Object.entries(g).sort((a, b) => b[1].length - a[1].length);
  return el('div', { class: 'card', style: 'gap:8px;cursor:pointer', onclick: open, 'aria-label': 'Paniers du mois, ' + pans.length + ' paniers, voir le détail' },
    el('div', { class: 'row' }, el('div', { class: 'grow', style: 'font-size:15px;color:var(--muted)' }, 'Paniers du mois'), el('button', { class: 'link', onclick: e => { e.stopPropagation(); open(); } }, 'Voir le détail')),
    el('div', { class: 'row', style: 'align-items:flex-end' },
      el('div', { class: 'grow' }, el('div', { style: 'font-size:36px;font-weight:700;font-variant-numeric:tabular-nums' }, String(pans.length)), el('div', { style: 'font-size:13px;color:var(--muted)' }, pans.length > 1 ? 'paniers' : 'panier')),
      el('div', { style: 'text-align:right' }, el('div', { style: 'font-size:22px;font-weight:700;font-variant-numeric:tabular-nums' }, Paniers.euros(Paniers.total(pans))), el('div', { style: 'font-size:13px;color:var(--muted)' }, 'montant'))),
    el('div', { style: 'display:flex;gap:2px;height:8px;border-radius:4px;overflow:hidden;background:var(--card2);margin-top:4px' }, ...groups.map(([, l], i) => el('div', { style: 'flex:' + l.length + ';background:' + PANIER_BLUES[i % 5] }))),
    ...groups.map(([k, l], i) => el('div', { class: 'row', style: 'gap:10px;min-height:40px;' + (i ? 'border-top:1px solid var(--line)' : '') },
      el('span', { style: 'flex:0 0 10px;height:10px;border-radius:3px;background:' + PANIER_BLUES[i % 5] }),
      el('div', { class: 'grow', style: 'font-size:16px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis' }, k),
      el('div', { style: 'width:44px;text-align:right;font-size:15px;color:var(--muted);font-variant-numeric:tabular-nums' }, '× ' + l.length),
      el('div', { style: 'width:90px;text-align:right;font-size:16px;font-weight:600;font-variant-numeric:tabular-nums' }, Paniers.euros(l.reduce((s, p) => s + p.cents, 0))))));
}
/** Heures › Mois › paniers gagnés jour par jour, rangés par semaine (PaniersHistorique) */
function PaniersHistorique(y, mo) {
  const col = el('div', { class: 'col' });
  col.append(backHeader('Paniers de ' + new Date(y, mo, 1).toLocaleDateString('fr-FR', { month: 'long' })));
  const list = monthDays(y, mo).map(x => [x, Paniers.compute(x.day).filter(p => p.state === Paniers.OK)]).filter(([, p]) => p.length);
  const all = list.flatMap(([, p]) => p);
  col.append(el('div', { class: 'muted', style: 'font-size:14px' }, all.length + ' panier' + (all.length > 1 ? 's' : '') + ' · ' + Paniers.euros(Paniers.total(all)) + ' · à comparer avec ta fiche de paie'));
  if (!list.length) { col.append(el('div', { class: 'rows' }, ddRow('Aucun panier ce mois-ci', null))); return col; }
  const byWeek = {}; list.forEach(r => { const k = iso(monday(r[0].date)); (byWeek[k] = byWeek[k] || []).push(r); });
  const cur = iso(monday(dateOf(now()))), keys = Object.keys(byWeek).sort(), folded = keys.includes(cur) && keys.length > 1, hidden = [];
  if (folded) col.append(foldButton('▾ Voir tout le mois (' + keys.length + ' semaines)', hidden));
  keys.forEach(k => {
    const mon = parseDate(k), sun = addDays(mon, 6);
    const nodes = [el('div', { class: 'section' }, 'S' + isoWeek(mon) + ' · ' + mon.getDate() + '-' + sun.getDate()),
      el('div', { class: 'rows' }, ...byWeek[k].map(([x, p]) => listRow(x.date.toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', '').replace(/^./, c => c.toUpperCase()), String(x.date.getDate()), false,
        el('div', { class: 'col', style: 'gap:6px;align-items:flex-start' }, ...p.map(q => el('span', { class: 'pill2', style: 'color:var(--text);background:var(--card2)' }, q.label))),
        Paniers.euros(Paniers.total(p)), () => push(() => DayDetailX(x.date, x.day.n || 1)))))];
    nodes.forEach(nd => { if (folded && k !== cur) { nd.style.display = 'none'; hidden.push(nd); } col.append(nd); });
  });
  col.append(el('div', { class: 'rows' }, el('div', { class: 'rowi' }, el('div', { class: 'grow', style: 'font-size:16px;font-weight:600' }, 'Total du mois'), el('div', { style: 'font-size:20px;font-weight:700;color:var(--green)' }, Paniers.euros(Paniers.total(all))))),
    el('div', { class: 'caption' }, 'Touche un jour pour ouvrir la journée et la corriger.'));
  return col;
}
function parAgenceSection(md, y, mo) {
  const by = {}; md.forEach(x => (by[x.agence] = by[x.agence] || []).push(x));
  return [el('div', { class: 'section' }, 'Par agence · heures sup semaine par semaine'),
    el('div', { class: 'rows' }, ...Object.entries(by).map(([ag, l]) => {
      const sup = l.reduce((s, x) => s + x.s25 + x.s50, 0), clients = [...new Set(l.map(x => { const m = Store.mission(x.day.missionId); return m && m.societe; }).filter(Boolean))].join(', ');
      return ddRow(ag, dur(l.reduce((s, x) => s + x.worked, 0)), (clients || '—') + ' · ' + l.length + ' j · ' + (sup > 0 ? 'sup ' + dur(sup) : 'pas de sup'), () => push(() => AgencyMonthScreen(y, mo, ag)));
    })),
    el('div', { class: 'caption', style: 'color:var(--faint)' }, 'Chaque jour compte dans son mois. Heures sup par semaine (lun → dim) et par agence.')];
}
const weekDetailTxt = w => [dur(w.normal) + ' normales', w.s25 > 0 ? dur(w.s25) + ' à +25 %' : null, w.s50 > 0 ? dur(w.s50) + ' à +50 %' : null].filter(Boolean).join(' · ');
const weekLabelTxt = mon => 'Semaine ' + isoWeek(mon) + ' · du ' + mon.getDate() + ' au ' + dayMonth(addDays(mon, 6));
/** Une agence sur un mois : ses semaines (AgencyMonthScreen) */
function AgencyMonthScreen(y, mo, ag) {
  const col = el('div', { class: 'col' }); col.append(backHeader(ag));
  const first = new Date(y, mo, 1), last = new Date(y, mo + 1, 0), days = monthDays(y, mo).filter(x => x.agence === ag), s = f => days.reduce((a, x) => a + x[f], 0);
  col.append(el('div', { class: 'muted', style: 'font-size:14px' }, first.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }).replace(/^./, c => c.toUpperCase())),
    el('div', { class: 'tiles' }, tile('Normales', dur(s('normal'))), tile('+25 %', dur(s('s25'))), tile('+50 %', dur(s('s50')))),
    el('div', { class: 'caption', style: 'color:var(--muted)' }, 'Gris : jusqu\'à 35 h · clair : 36e à 43e h (+25 %) · foncé : 44e h et plus (+50 %)'));
  weeks(first, last).filter(w => w.agence === ag).forEach(w => {
    const sun = addDays(w.monday, 6), split = sun.getMonth() !== w.monday.getMonth();
    col.append(el('div', { class: 'card click', style: 'gap:8px;cursor:pointer', onclick: () => push(() => AgencyWeekScreen(w.monday, ag)) },
      el('div', { class: 'row' }, el('div', { class: 'grow', style: 'font-size:16px;font-weight:600' }, weekLabelTxt(w.monday)), el('div', { style: 'font-size:16px;font-weight:700' }, dur(w.worked)), el('span', { class: 'chev' }, '›')),
      el('div', { style: 'height:10px' }, segBar(w.normal, w.s25, w.s50, 48 * HOUR)),
      el('div', { class: 'caption', style: 'color:var(--muted)' }, weekDetailTxt(w)),
      split ? el('div', { class: 'caption', style: 'color:var(--faint)' }, 'Semaine à cheval sur 2 mois : chaque jour compte dans son mois.') : null));
  });
  col.append(el('div', { class: 'caption', style: 'color:var(--faint)' }, 'Temps pointé, pauses enlevées, pour cette agence. Touche une semaine pour le détail.'));
  return col;
}
/** Une semaine d'une agence : chaque jour (AgencyWeekScreen) */
function AgencyWeekScreen(mon, ag) {
  const col = el('div', { class: 'col', style: 'gap:10px' });
  const w = weeks(mon, addDays(mon, 6)).find(x => x.agence === ag && iso(x.monday) === iso(mon));
  col.append(backHeader('Semaine ' + isoWeek(mon) + ' · ' + ag));
  if (!w) { col.append(el('div', { class: 'muted', style: 'font-size:16px' }, 'Aucune journée cette semaine.')); return col; }
  col.append(el('div', { class: 'muted', style: 'font-size:14px' }, 'Du ' + mon.getDate() + ' au ' + dayMonth(addDays(mon, 6)) + ' · ' + dur(w.worked) + ' · ' + weekDetailTxt(w)));
  w.days.forEach(x => {
    const d = x.day, pm = pausesMs(d), sup = [x.s25 > 0 ? dur(x.s25) + ' à +25 %' : null, x.s50 > 0 ? dur(x.s50) + ' à +50 %' : null].filter(Boolean);
    const pan = Paniers.compute(d).filter(p => p.state === Paniers.OK).map(p => p.label).join(' · ');
    col.append(el('div', { class: 'card click', style: 'gap:6px;cursor:pointer', onclick: () => push(() => DayDetailX(x.date, d.n || 1)) },
      el('div', { class: 'row' }, el('div', { class: 'grow', style: 'font-size:16px;font-weight:600' }, longDate(x.date).replace(/ \d{4}$/, '')), el('div', { style: 'font-size:16px;font-weight:700' }, dur(x.worked))),
      el('div', { class: 'caption', style: 'color:var(--muted)' }, hm(d.start) + ' → ' + (d.end == null ? 'en cours' : hm(d.end)) + (pm > 0 ? ' · pause ' + dur(pm) : '')),
      typeof dayBadges === 'function' ? dayBadges(x.date, x.night) : null,
      sup.length ? el('div', { class: 'caption', style: 'font-weight:600;color:var(--supText)' }, 'Heures sup ce jour : ' + sup.join(' · ')) : null,
      el('div', { class: 'caption', style: 'color:var(--muted)' }, pan || 'Aucun panier')));
  });
  col.append(el('div', { class: 'caption', style: 'color:var(--faint)' }, 'Touche un jour pour le corriger.'));
  return col;
}
