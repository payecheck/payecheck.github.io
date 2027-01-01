/* PayeCheck web — lot 12 : formulaire de mission (MissionForm.kt), premier lancement (Onboarding.kt),
   fin de mission (Contrat.kt MissionEnd), profil et catégorie dans Réglages (Settings.kt), Légende (Legende.kt). */

// Icônes du formulaire (Icon.CALENDAR, Icon.BUILDING)
ICONS.cal = '<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>';
ICONS.building = '<path d="M4 21V5l8-2v18M12 8h8v13M8 8v.01M8 12v.01M8 16v.01M16 12v.01M16 16v.01M2 21h20"/>';

// ---------- Petits composants (Ui.kt)
const F12 = {
  seg(opts, cur, onPick) { return el('div', { class: 'seg' }, ...opts.map(([v, l]) => el('button', { class: v === cur ? 'on' : '', onclick: () => { if (v !== cur) onPick(v); } }, l))); },
  input(label, val, ph, onInput, type) {
    const i = el('input', { class: 'in', value: val || '', placeholder: ph || '', type: type || 'text', autocapitalize: type === 'email' ? 'off' : 'words' });
    i.addEventListener('input', () => onInput(i.value)); return el('label', { class: 'f' }, label, i);
  },
  // Ui.pickerField : libellé gris, case arrondie 12 (vide = fond card, rempli = card2), valeur + icône jaune
  picker(label, value, ic, muted, type, cur, onChange, min) {
    const inp = el('input', { type, value: cur || '', style: 'position:absolute;inset:0;width:100%;height:100%;opacity:0;border:0;-webkit-appearance:none' });
    if (min) inp.min = min;
    inp.addEventListener('change', () => { if (inp.value) onChange(inp.value); });
    return el('div', { class: 'col', style: 'gap:4px;flex:1;min-width:0' }, el('div', { style: 'font-size:13px;color:var(--muted)' }, label),
      el('div', { class: 'row', style: 'position:relative;gap:8px;min-height:52px;padding:0 12px;border-radius:12px;border:1px solid var(--border);background:var(' + (muted ? '--card' : '--card2') + ')' },
        el('div', { class: 'grow', style: 'font-size:16px;color:var(' + (muted ? '--faint' : '--text') + ')' }, value), el('span', { style: 'color:var(--accentText);display:inline-flex' }, icon(ic, 20)), inp));
  },
  check(label, on, toggle) { return el('div', { class: 'row', style: 'gap:10px;min-height:44px;font-size:16px;cursor:pointer', onclick: toggle }, checkBox(on), el('div', { class: 'grow' }, label)); },
  // Ui.switchRow
  switchRow(title, sub, on, toggle) {
    return el('div', { class: 'row', style: 'gap:12px;min-height:56px;cursor:pointer', role: 'switch', 'aria-checked': String(!!on), onclick: toggle },
      el('div', { class: 'grow' }, el('div', { style: 'font-size:16px' }, title), el('div', { style: 'font-size:13px;color:var(--muted)' }, sub)),
      el('span', { style: 'flex:0 0 51px;height:31px;border-radius:16px;position:relative;background:var(' + (on ? '--accent' : '--border') + ')' },
        el('span', { style: 'position:absolute;top:2px;left:' + (on ? 22 : 2) + 'px;width:27px;height:27px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.25)' })));
  },
  band(txt, fg, bg) { return el('div', { style: 'font-size:14px;font-weight:600;border-radius:12px;padding:10px 12px;color:var(' + fg + ');background:var(' + bg + ')' }, txt); },
  pill(t, fg, bg, minW) { return el('span', { style: 'font-size:13px;font-weight:700;border-radius:8px;padding:4px 8px;white-space:nowrap;text-align:center;display:inline-block;color:var(' + fg + ');background:var(' + bg + ')' + (minW ? ';min-width:' + minW + 'px;box-sizing:border-box' : '') }, t); }
};

// ---------- MissionFields
const M12 = {
  TYPES: [['regionale', 'Régionale'], ['nationale', 'Nationale'], ['internationale', 'Internationale']],
  typeHelp: t => t === 'nationale' ? 'Nationale : découchés activés' : t === 'internationale' ? 'Internationale : découchés majorés à l\'étranger' : 'Régionale (par défaut) : découchés masqués',
  sal: d => !!d.contrat,
  // Jours d'après les dates : 7 jours ou moins → ses jours ; sinon (ou sans fin) lundi → vendredi
  daysFor(s, e) {
    const st = s && parseDate(s), en = e && parseDate(e); if (!st || !en || en < st || Math.round((en - st) / 864e5) > 6) return 31;
    let b = 0; for (let d = new Date(st); d <= en; d = addDays(d, 1)) b |= 1 << ((d.getDay() + 6) % 7); return b;
  },
  autoDays: d => M12.daysFor(d.startDate, d.contrat === 'CDI' ? '' : d.endDate),
  keepEnd(d) { if (d.endDate && d.startDate && d.endDate < d.startDate) d.endDate = d.startDate; },
  anciennete(soc, start) {
    const chez = 'Chez ' + (soc.trim() || 'ton employeur'), t = dateOf(now());
    if (start > t) return chez + ' à partir du ' + shortDate(start) + '.';
    let y = t.getFullYear() - start.getFullYear(), mo = t.getMonth() - start.getMonth(); if (t.getDate() < start.getDate()) mo--; if (mo < 0) { y--; mo += 12; }
    return chez + ' depuis ' + (y >= 1 ? y + (y > 1 ? ' ans' : ' an') : mo >= 1 ? mo + ' mois' : 'moins d\'un mois') + '.';
  },
  validate(d) {
    const sal = M12.sal(d), msg = !sal && !d.agence.trim() ? 'Écris le nom de l\'agence d\'intérim'
      : !(d.societe || '').trim() ? (sal ? 'Écris le nom de ton employeur' : 'Écris le nom de la société')
      : d.agenceMail && d.agenceMail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.agenceMail.trim()) ? (sal ? 'Le mail du service paie n\'est pas valide' : 'Le mail de l\'agence n\'est pas valide')
      : d.endDate && d.endDate < d.startDate ? 'La date de fin est avant la date de début'
      : !(d._manual ? d.workDays : M12.autoDays(d)) ? 'Choisis au moins un jour travaillé' : null;
    if (msg) toast(msg); return !msg;
  },
  // Enregistre la mission et retient l'agence / la société pour les prochaines fois
  save(d) {
    const m = Object.assign({}, d); const sal = M12.sal(m);
    if (!m._manual) m.workDays = M12.autoDays(m); delete m._manual;
    m.societe = (m.societe || '').trim(); m.agence = sal ? m.societe : m.agence.trim(); m.agenceMail = (m.agenceMail || '').trim();
    if (m.contrat === 'CDI') m.endDate = ''; m.temp = false;
    Store.saveMission(m);
    if (!sal && m.agence) { let l = agencies(); const o = l.find(a => a.name.toLowerCase() === m.agence.toLowerCase()); l = l.filter(a => a !== o); l.push({ name: m.agence, mail: m.agenceMail || (o ? o.mail : '') }); Store.set('agencies', JSON.stringify(l), 's'); }
    if (!sal && m.societe) { let l = companies().filter(c => c.name.toLowerCase() !== m.societe.toLowerCase()); l.push({ name: m.societe, type: m.type, repas: m.repas }); Store.set('companies', JSON.stringify(l), 's'); }
    return m;
  },
  agenceInputs: d => [F12.input('Nom de l\'agence', d.agence, 'Ex. nom de l\'agence', v => d.agence = v),
    F12.input('Mail de l\'agence (facultatif · pour les réclamations)', d.agenceMail, 'paie@agence.fr', v => d.agenceMail = v, 'email')],
  employeurInputs: d => [F12.input('Société de transport', d.societe, 'Ex. Transports Martin', v => d.societe = v),
    F12.input('Mail du service paie (facultatif · pour les réclamations)', d.agenceMail, 'paie@transporteur.fr', v => d.agenceMail = v, 'email')],
  typeInputs(d) { const help = el('div', { class: 'caption' }, M12.typeHelp(d.type));
    const seg = F12.seg(M12.TYPES, d.type, v => { d.type = v; help.textContent = M12.typeHelp(v); seg.querySelectorAll('button').forEach((b, i) => b.className = M12.TYPES[i][0] === v ? 'on' : ''); });
    return [seg, help]; },
  societeInputs(d) { const [seg, help] = M12.typeInputs(d); return [F12.input('Nom de la société', d.societe, 'Ex. nom de la société', v => d.societe = v), el('div', { class: 'f' }, 'Type de mission', seg), help]; },
  // Choix du repas (radio comme Ui.radioCard)
  repasInputs(d) {
    const opt = (k, t, s) => { const on = (d.repas || 'repas') === k;
      return el('div', { class: 'row', style: 'gap:12px;min-height:56px;border-radius:12px;padding:10px 12px;cursor:pointer;box-sizing:border-box;' + (on ? 'background:var(--warnBg);border:1px solid var(--warnBorder)' : 'background:var(--card2);border:1px solid var(--border)'), onclick: () => { if (!on) { d.repas = k; render(); } } },
        el('span', { style: 'flex:0 0 22px;height:22px;box-sizing:border-box;border-radius:50%;border:2px solid ' + (on ? 'var(--accent)' : 'var(--border)') + ';display:flex;align-items:center;justify-content:center' }, on ? el('span', { style: 'width:10px;height:10px;border-radius:50%;background:var(--accentText)' }) : null),
        el('div', { class: 'grow' }, el('div', { style: 'font-size:16px;font-weight:700' }, t), el('div', { class: 'caption', style: 'color:var(--muted)' }, s))); };
    return [opt('repas', 'Sur la route · Repas ' + Paniers.euros(Paniers.b('repas')), 'Tu manges en déplacement (cas le plus courant)'),
      opt('unique', 'Repas unique · ' + Paniers.euros(Paniers.b('unique')), 'Selon la société. En fin de service : « sorti de l\'Île-de-France ? »'),
      opt('place', 'Indemnité spéciale · ' + Paniers.euros(Paniers.b('special')), 'Sur place (dépôt, quai) : 11h–14h30 ou 18h30–22h, sans pause d\'1 h ou plus')];
  },
  repasSummary: d => d.repas === 'unique' ? 'Repas unique · ' + Paniers.euros(Paniers.b('unique')) : d.repas === 'place' ? 'Indemnité spéciale · ' + Paniers.euros(Paniers.b('special')) : 'Sur la route · ' + Paniers.euros(Paniers.b('repas')),
  regleSummary: d => d.regle === 'prise' ? 'Dès la prise de poste' : d.regle === 'horaires' ? 'Horaires de l\'entreprise' : 'Convention collective',
  daysLabel: bits => ['L', 'M', 'M', 'J', 'V', 'S', 'D'].filter((x, i) => (bits >> i) & 1).join(' '),
  startTime(d, label) { const t = d.startTime;
    return F12.picker(label, t || 'Aucune', 'clock', !t, 'time', t || '05:00', v => { d.startTime = v; render(); }); }
};

/** Propositions déjà utilisées : touche = reprendre, appui long = retirer (MissionFormScreen.chips) */
function chips12(items, onPick, onForget, avatars) {
  const row = el('div', { class: 'row', style: 'gap:8px;overflow-x:auto;padding-bottom:2px;-webkit-overflow-scrolling:touch' });
  items.forEach(([t, s], i) => { let timer = null, long = false;
    const c = el('div', { class: 'row', style: 'flex:none;gap:8px;border-radius:12px;background:var(--card2);border:1px solid var(--border);padding:8px 12px 8px ' + (avatars ? 8 : 12) + 'px;cursor:pointer;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none' },
      avatars && typeof agencyAvatar === 'function' ? agencyAvatar(t, 28) : null,
      el('div', { class: 'col', style: 'gap:2px' }, el('div', { style: 'font-size:14px;font-weight:700;white-space:nowrap' }, t), el('div', { class: 'caption', style: 'color:var(--muted);white-space:nowrap' }, s)));
    c.addEventListener('pointerdown', () => { long = false; timer = setTimeout(() => { long = true; onForget(i); }, 550); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(e => c.addEventListener(e, () => clearTimeout(timer)));
    c.addEventListener('contextmenu', e => e.preventDefault());
    c.addEventListener('click', () => { if (!long) onPick(i); });
    row.append(c); });
  return el('div', { class: 'col', style: 'gap:6px' }, el('div', { class: 'caption', style: 'color:var(--muted)' }, 'Déjà utilisées · touche pour reprendre, appui long pour retirer'), row);
}

/** Jours travaillés : pastilles rondes, cochées d'après les dates tant qu'on n'y touche pas */
function workDays12(d) {
  if (!d._manual) d.workDays = M12.autoDays(d);
  const names = ['L', 'M', 'M', 'J', 'V', 'S', 'D'], full = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
  const hint = el('div', {});
  const dots = names.map((n, i) => el('button', { style: 'width:40px;height:40px;border-radius:20px;font:inherit;font-size:14px;font-weight:700;cursor:pointer;padding:0', onclick: () => { d.workDays ^= 1 << i; d._manual = true; paint(); } }, n));
  const paint = () => { dots.forEach((b, i) => { const on = (d.workDays >> i) & 1;
      b.style.color = on ? 'var(--accentText)' : 'var(--muted)'; b.style.background = on ? 'var(--warnBg)' : 'none'; b.style.border = '1px solid var(' + (on ? '--warnBorder' : '--border') + ')';
      b.setAttribute('aria-label', full[i] + (on ? ', travaillé' : ', non travaillé')); b.setAttribute('aria-pressed', String(!!on)); });
    hint.replaceChildren(!d._manual ? el('div', { class: 'caption' }, 'Cochés d\'après les dates du contrat. Touche un jour pour changer.')
      : d.workDays !== M12.autoDays(d) ? el('button', { class: 'link', style: 'align-self:flex-start;padding:0', onclick: () => { d._manual = false; d.workDays = M12.autoDays(d); paint(); } }, 'Recocher d\'après les dates') : ''); };
  paint();
  return [el('div', { style: 'font-size:13px;color:var(--muted)' }, 'Jours travaillés'), el('div', { class: 'row', style: 'justify-content:space-between' }, ...dots), hint];
}

/** Formulaire « Nouvelle mission » / « Modifier la mission » en sections repliables (MissionFormScreen) */
MissionEdit = function (id) {
  const isNew = id === 'new';
  if (isNew && !(state.medit && !Store.mission(state.medit.id))) { state.medit = Object.assign(newMission('', '', Store.salarie()), { _manual: false }); state.mopen = null; }
  const m0 = isNew ? state.medit : Store.mission(id); if (!m0) return el('div', {}, backHeader('Mission'));
  if (!isNew && !(state.medit && state.medit.id === id)) { state.medit = Object.assign(JSON.parse(JSON.stringify(m0)), { _manual: true }); state.mopen = null; }
  const d = state.medit, sal = M12.sal(d), editing = !isNew;
  if (state.mopen == null) state.mopen = editing || d._copy ? 2 : 0;
  const col = el('div', { class: 'col' });
  col.append(backHeader(sal && editing ? 'Modifier l\'employeur' : sal ? 'Nouvel employeur' : editing ? 'Modifier la mission' : 'Nouvelle mission'));
  const section = (i, title, summary, done, body) => { const open = state.mopen === i;
    return el('div', { class: 'col', style: 'gap:12px;border-radius:18px;background:var(--card);padding:12px 16px ' + (open ? 16 : 12) + 'px;' + (open ? 'box-shadow:inset 0 0 0 2px var(--warnBorder)' : 'box-shadow:inset 0 0 0 1px var(--line)') },
      el('div', { class: 'row', style: 'gap:12px;min-height:44px;cursor:pointer', onclick: () => { state.mopen = open ? -1 : i; render(); } },
        done && !open ? el('span', { style: 'flex:0 0 22px;height:22px;border-radius:11px;background:var(--greenBg);color:var(--green);display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:900' }, '✓')
          : el('span', { style: 'flex:0 0 22px;height:22px;border-radius:11px;background:var(--accent);color:var(--onAccent,#1B1B1B);display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:900' }, String(i + 1)),
        el('div', { class: 'grow', style: 'min-width:0' }, el('div', { style: 'font-size:16px;font-weight:700' }, title), open ? null : el('div', { style: 'font-size:13px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis' }, summary)),
        el('span', { style: 'color:var(' + (open ? '--accentText' : '--muted') + ');font-size:18px;font-weight:700' }, open ? '˄' : '˅')),
      ...(open ? body() : [])); };
  const forget = (kind, name) => confirmSheet('Retirer ' + name + ' ?', 'Elle ne sera plus proposée. Tes anciennes journées restent.', 'Retirer', () => {
    Store.set(kind, JSON.stringify((kind === 'agencies' ? agencies() : companies()).filter(x => x.name !== name)), 's'); render(); });
  const typeLabel = (M12.TYPES.find(t => t[0] === d.type) || ['', ''])[1];
  if (sal) {
    col.append(section(0, 'Employeur', d.societe.trim() ? d.societe + ' · ' + d.contrat : 'À remplir', !!d.societe.trim(), () => [...M12.employeurInputs(d),
      el('div', { style: 'font-size:13px;color:var(--muted)' }, 'Contrat'), F12.seg([['CDI', 'CDI'], ['CDD', 'CDD']], d.contrat, v => { d.contrat = v; if (v === 'CDI') d.endDate = ''; render(); })]));
    col.append(section(1, 'Trajets', typeLabel, true, () => M12.typeInputs(d)));
  } else {
    col.append(section(0, 'Agence d\'intérim', d.agence.trim() ? d.agence + (d.agenceMail ? ' · ' + d.agenceMail : '') : 'À remplir', !!d.agence.trim(), () => {
      const l = agencies().slice().reverse();
      return [l.length ? chips12(l.map(x => [x.name, x.mail || 'sans mail']), i => { d.agence = l[i].name; d.agenceMail = l[i].mail || ''; state.mopen = 1; render(); }, i => forget('agencies', l[i].name), true) : null, ...M12.agenceInputs(d)]; }));
    col.append(section(1, 'Société', d.societe.trim() ? d.societe + ' · ' + typeLabel : 'À remplir', !!d.societe.trim(), () => {
      const l = companies().slice().reverse();
      return [l.length ? chips12(l.map(x => [x.name, ((M12.TYPES.find(t => t[0] === x.type) || ['', ''])[1]) + ' · ' + (typeof repasName === 'function' ? repasName(x.repas) : x.repas)]),
        i => { d.societe = l[i].name; d.type = l[i].type; d.repas = l[i].repas; state.mopen = 2; render(); }, i => forget('companies', l[i].name)) : null, ...M12.societeInputs(d)]; }));
  }
  const st = parseDate(d.startDate) || dateOf(now()), en = d.endDate ? parseDate(d.endDate) : null;
  const datesSum = shortDate(st).replace(/ \d{4}$/, '') + ' → ' + (en ? shortDate(en).replace(/ \d{4}$/, '') : 'sans fin') + (d.startTime ? ' · ' + d.startTime : '') + ' · ' + M12.daysLabel(d._manual ? d.workDays : M12.autoDays(d));
  col.append(section(2, 'Contrat et horaires', datesSum, !!d.startDate, () => {
    const out = [];
    if (sal) {
      out.push(F12.picker('Date d\'embauche', shortDate(st), 'cal', false, 'date', d.startDate, v => { d.startDate = v; M12.keepEnd(d); render(); }),
        el('div', { style: 'font-size:13px;font-weight:600;color:var(--green)' }, M12.anciennete(d.societe, st)));
      if (d.contrat === 'CDD') out.push(F12.picker('Fin du CDD', en ? shortDate(en) : '—', 'cal', !en, 'date', d.endDate || d.startDate, v => { d.endDate = v; render(); }, d.startDate));
    } else {
      out.push(el('div', { class: 'row', style: 'gap:10px;align-items:flex-start' },
        F12.picker('Début du contrat', shortDate(st), 'cal', false, 'date', d.startDate, v => { d.startDate = v; M12.keepEnd(d); render(); }),
        F12.picker('Fin du contrat', en ? shortDate(en) : '—', 'cal', !en, 'date', d.endDate || d.startDate, v => { d.endDate = v; render(); }, d.startDate)),
        el('div', { class: 'caption' }, 'Dates de ton contrat. Avenant : « Prolonger » dans la mission.'),
        F12.check('Pas de date de fin (mission longue)', !en, () => { d.endDate = en ? '' : d.startDate; render(); }));
    }
    out.push(M12.startTime(d, 'Prise de poste habituelle (sert à préremplir, facultatif)'));
    if (d.startTime) out.push(el('button', { class: 'link', style: 'align-self:flex-start;padding:0', onclick: () => { d.startTime = ''; render(); } }, 'Retirer l\'heure de prise de poste'));
    out.push(...workDays12(d), el('div', { class: 'caption' }, 'Le pointage garde toujours l\'heure réelle de l\'appui.'));
    return out; }));
  col.append(section(3, 'Où tu manges le midi / le soir ?', M12.repasSummary(d), true, () => M12.repasInputs(d)));
  col.append(section(4, 'Règle des paniers', M12.regleSummary(d), true, () => { const r = regleInputs(d); if (r.firstChild && r.firstChild.classList.contains('section')) r.firstChild.remove(); return [r]; }));
  col.append(el('div', { class: 'card', style: 'padding:4px 16px' }, F12.switchRow('Double équipage', 'Deux conducteurs à bord', d.equipage, () => { d.equipage = !d.equipage; render(); })));
  if (d.equipage) col.append(el('div', { class: 'caption', style: 'color:var(--muted);padding:0 6px' }, 'Activé : le repos journalier est de 9 h dans les 30 h après la fin du repos précédent, au lieu de 11 h dans les 24 h.'));
  col.append(el('button', { class: 'btn primary', onclick: () => {
    if (!M12.validate(d)) return;
    const m = M12.save(d); if (isNew) Store.set('currentMission', m.id, 's');
    state.medit = null; state.mopen = null; toast('Enregistré');
    if (isNew && typeof sansAfterSave === 'function' && sansAfterSave(m.id)) { state.stack.splice(-3, 3); render(); } else pop(); } }, editing || sal ? 'Enregistrer' : 'Enregistrer la mission'));
  if (isNew) col.append(el('div', { class: 'caption', style: 'text-align:center' }, sal ? 'Tes horaires seront utilisés dès aujourd\'hui.' : 'Elle sera choisie pour aujourd\'hui.'));
  if (editing && typeof deleteMissionFlow === 'function') col.append(el('button', { class: 'link', style: 'color:var(--red);align-self:center', onclick: () => { const s = Store.mission(d.id); if (s) deleteMissionFlow(s); } }, sal ? 'Supprimer cet employeur' : 'Supprimer cette mission'));
  return col;
};

// ---------- Premier lancement (Onboarding.kt) : bienvenue, puis 2 étapes (la 3e d'Android = autorisations, rien à demander sur iPhone)
Onboarding = function () {
  const o = state.ob || (state.ob = { step: 0, prenom: Store.str('prenom', ''), nom: Store.str('nom', ''), d: Object.assign(newMission('', '', Store.salarie()), { _manual: false }) });
  const sal = M12.sal(o.d), N_STEPS = 2;
  const col = el('div', { class: 'col', style: 'gap:16px;padding-top:24px' });
  const head = (n, title, sub) => [el('div', { style: 'font-size:14px;font-weight:700;color:var(--accentText)' }, 'Étape ' + n + ' sur ' + N_STEPS), el('h1', { class: 'title', style: 'font-size:28px;font-weight:900;margin:0' }, title), sub ? el('div', { class: 'muted', style: 'font-size:16px' }, sub) : ''];
  const dots = n => el('div', { class: 'row', style: 'gap:6px;justify-content:center' }, ...[1, 2].map(i => el('span', { style: 'height:8px;border-radius:4px;width:' + (i === n ? 22 : 8) + 'px;background:var(' + (i === n ? '--accent' : '--border') + ')' })));
  const finish = quick => {
    Store.set('profil', sal ? 'salarie' : 'interim', 's'); if (o.prenom.trim()) { Store.set('prenom', o.prenom.trim(), 's'); Store.set('nom', o.nom.trim(), 's'); }
    if (quick) Store.set('quickStart', true, 'b'); Store.set('onboarded', true, 'b');
    state.ob = null; if (typeof Tuto === 'object' && !Store.bool('tutoDone')) Tuto.start(); else render();
  };
  if (o.step === 0) {
    col.style.cssText = 'gap:18px;min-height:calc(100vh - 60px);padding-top:40px';
    col.append(el('div', { class: 'col', style: 'flex:1;align-items:center;justify-content:center;gap:10px' },
      el('div', { class: 'wordmark ob-rise', style: 'flex:none;font-size:58px;font-weight:900;letter-spacing:-0.03em;white-space:nowrap', html: 'Paye<b style="font-weight:900">Check</b>' }),
      el('div', { class: 'ob-line', style: 'width:160px;height:6px;border-radius:3px;background:var(--accent)' })));
    if (typeof truckRoad === 'function') col.append(truckRoad());
    col.append(el('button', { class: 'btn primary ob-rise2', onclick: () => { o.step = 1; render(); window.scrollTo(0, 0); } }, 'Commencer'),
      el('div', { class: 'caption', style: 'text-align:center' }, 'Gratuit · sans compte · tes données restent sur ton téléphone'),
      el('button', { class: 'link', style: 'align-self:center', onclick: restoreFile }, 'J\'ai déjà une sauvegarde PayeCheck'));
  } else if (o.step === 1) {
    col.append(...head(1, 'Faisons connaissance', 'Ton nom apparaît sur tes relevés PDF et dans les réclamations.'),
      F12.input('Prénom', o.prenom, 'Ex. Jean', v => o.prenom = v), F12.input('Nom', o.nom, 'Ex. Dupont', v => o.nom = v),
      el('div', { class: 'section' }, 'Tu travailles comment ?'));
    const choice = (s, t, sub, ic) => { const on = sal === s;
      return el('div', { class: 'row', style: 'gap:12px;min-height:64px;border-radius:18px;padding:12px 14px;cursor:pointer;box-sizing:border-box;background:var(' + (on ? '--warnBg' : '--card') + ');border:1px solid var(' + (on ? '--warnBorder' : '--border') + ')',
        onclick: () => { o.d.contrat = s ? 'CDI' : ''; if (s) o.d.endDate = ''; Store.set('profil', s ? 'salarie' : 'interim', 's'); render(); } },
        el('span', { style: 'flex:0 0 40px;height:40px;border-radius:12px;background:var(--card2);color:var(--accentText);display:flex;align-items:center;justify-content:center' }, icon(ic, 22)),
        el('div', { class: 'grow' }, el('div', { style: 'font-size:17px;font-weight:700' }, t), el('div', { style: 'font-size:13px;color:var(--muted)' }, sub)),
        on ? el('span', { style: 'color:var(--accentText);font-size:18px;font-weight:900' }, '✓') : null); };
    col.append(choice(false, 'Intérimaire', 'Missions via une agence d\'intérim', 'building'), choice(true, 'Salarié', 'Employé d\'une société de transport', 'truck'),
      el('div', { class: 'caption' }, 'Heures, paniers et réclamations : mêmes calculs pour les deux.'),
      el('button', { class: 'btn primary', onclick: () => { if (!o.prenom.trim()) return toast('Écris ton prénom pour continuer'); Store.set('prenom', o.prenom.trim(), 's'); Store.set('nom', o.nom.trim(), 's'); o.step = 2; render(); window.scrollTo(0, 0); } }, 'Continuer'),
      el('button', { class: 'link', style: 'align-self:center', onclick: () => { o.step = 2; render(); window.scrollTo(0, 0); } }, 'Plus tard'),
      el('div', { style: 'font-size:13px;color:var(--muted);text-align:center;margin-top:-10px' }, 'Ton nom sera demandé au premier relevé PDF.'), dots(1));
  } else {
    const d = o.d, today = dateOf(now()), st = parseDate(d.startDate) || today, en = d.endDate ? parseDate(d.endDate) : null;
    col.append(...head(2, sal ? 'Ton employeur' : 'Ta mission actuelle'));
    if (sal) {
      col.append(...M12.employeurInputs(d), F12.picker('Date d\'embauche', shortDate(st), 'cal', false, 'date', d.startDate, v => { d.startDate = v; M12.keepEnd(d); render(); }),
        F12.band(M12.anciennete(d.societe, st), '--green', '--greenBg'), el('div', { class: 'section' }, 'Contrat'),
        F12.seg([['CDI', 'CDI'], ['CDD', 'CDD']], d.contrat, v => { d.contrat = v; if (v === 'CDI') d.endDate = ''; render(); }));
      if (d.contrat === 'CDD') col.append(F12.picker('Fin du CDD', en ? shortDate(en) : '—', 'cal', !en, 'date', d.endDate || d.startDate, v => { d.endDate = v; render(); }, d.startDate));
      col.append(el('div', { class: 'section' }, 'Trajets'), ...M12.typeInputs(d));
    } else col.append(...M12.agenceInputs(d), ...M12.societeInputs(d));
    col.append(el('div', { style: 'font-size:14px;color:var(--muted);font-weight:500' }, 'Où tu manges le midi / le soir ?'), ...M12.repasInputs(d));
    if (!sal) {
      const fin = en ? ' · fin prévue le ' + shortDate(en) : '';
      col.append(el('div', { class: 'row', style: 'gap:10px;align-items:flex-start' },
        F12.picker('Début du contrat', shortDate(st), 'cal', false, 'date', d.startDate, v => { d.startDate = v; M12.keepEnd(d); render(); }),
        F12.picker('Fin du contrat', en ? shortDate(en) : '—', 'cal', !en, 'date', d.endDate || d.startDate, v => { d.endDate = v; render(); }, d.startDate)),
        F12.check('Pas encore connue', !en, () => { d.endDate = en ? '' : d.startDate; render(); }),
        st > today ? F12.band('Ta mission commence le ' + shortDate(st) + ' · elle sera « À venir » d\'ici là.', '--accentText', '--warnBg')
          : F12.band(st < today ? 'Mission commencée le ' + shortDate(st) + fin + '.' : 'Ta mission commence aujourd\'hui' + fin + '.', '--green', '--greenBg'));
      if (st < today) col.append(el('div', { style: 'font-size:13px;color:var(--muted)' }, 'Jours passés non pointés : vérifie ta paie à partir du premier mois complet.'));
    }
    col.append(M12.startTime(d, 'Prise de poste habituelle (facultatif)'),
      el('div', { class: 'caption' }, 'Jours travaillés et règle des paniers : modifiables ensuite dans l\'onglet Missions.'),
      el('button', { class: 'btn primary', onclick: () => { if (!M12.validate(d)) return; const m = M12.save(d); Store.set('currentMission', m.id, 's'); finish(false); } }, 'Continuer'),
      el('button', { class: 'link', style: 'align-self:center', onclick: () => finish(true) }, 'Passer, je pointe tout de suite'),
      el('div', { style: 'font-size:13px;color:var(--muted);text-align:center;margin-top:-10px' }, sal ? 'Tu compléteras ton employeur après ta journée.' : 'Complète ta mission après ta journée. Tu pourras en ajouter d\'autres.'),
      el('button', { class: 'link', style: 'align-self:center', onclick: () => { o.step = 1; render(); } }, '‹ Retour'), dots(2));
  }
  return col;
};

// ---------- Fin de mission (Contrat.kt MissionEnd)
const MissionEnd12 = {
  asked: false,
  name: m => isSal(m) ? m.societe : [m.societe, m.agence].filter(Boolean).join(' · '),
  lastDay: m => !!m && !m.temp && !m.closed && !!m.endDate && parseDate(m.endDate) <= dateOf(now()),
  close(m) { Store.del('endLater_' + m.id); closeMission(m.id); },
  msg: (a, b) => el('div', { style: 'white-space:pre-line' }, a + '\n' + b),
  dialog(m) {
    const dates = ((m.startDate ? 'du ' + shortDate(parseDate(m.startDate)) : '') + (m.endDate ? ' au ' + shortDate(parseDate(m.endDate)) : '')).trim();
    sheet('Dernier jour de ta mission', MissionEnd12.msg(MissionEnd12.name(m), dates), [
      { label: 'Clôturer la mission', kind: 'primary', go: () => MissionEnd12.close(m) },
      { label: 'Prolonger', go: () => { Store.del('endLater_' + m.id); push(() => Prolonger(m.id)); } },
      { label: 'Plus tard', kind: 'link', go: () => Store.set('endLater_' + m.id, true, 'b') }]);
  },
  // À l'ouverture : question remise à plus tard, ou mission sans fin plus pointée depuis 7 jours
  maybeAsk() {
    if (MissionEnd12.asked || Store.activeDay() || !Store.bool('onboarded')) return;
    MissionEnd12.asked = true;
    const ms = Store.missions().filter(m => !m.temp && !m.closed), today = dateOf(now());
    const later = ms.find(m => Store.bool('endLater_' + m.id) && MissionEnd12.lastDay(m)); if (later) return MissionEnd12.dialog(later);
    for (const m of ms.filter(m => !m.endDate && !(m.startDate && parseDate(m.startDate) > today))) {
      const last = Store.days().filter(x => x.missionId === m.id && x.start > 0).map(x => x.date).sort().pop(); if (!last) continue;
      if (Math.round((today - parseDate(last)) / 864e5) < 7) continue;
      const key = 'idleAsk_' + m.id + '_' + last; if (Store.bool(key)) continue; Store.set(key, true, 'b');
      return sheet('Ta mission est-elle terminée ?', MissionEnd12.msg(MissionEnd12.name(m), 'Dernière journée pointée le ' + shortDate(parseDate(last)) + '.'), [
        { label: 'Clôturer', kind: 'primary', go: () => MissionEnd12.close(m) },
        { label: 'Ajouter une date de fin', go: () => push(() => Prolonger(m.id)) },
        { label: 'Toujours en cours', kind: 'link' }]);
    }
  }
};
// Après « Fin de service » le dernier jour de la mission
(() => { const end0 = Service.end.bind(Service);
  Service.end = function (idf, dec) { const d = Store.activeDay(), mid = d && d.missionId; const r = end0(idf, dec);
    const m = mid && Store.mission(mid); if (MissionEnd12.lastDay(m)) setTimeout(() => MissionEnd12.dialog(m), 300); return r; }; })();
const _renderLot11 = render;
render = function () { _renderLot11(); if (!MissionEnd12.asked && !state.stack.length && Store.bool('onboarded')) setTimeout(MissionEnd12.maybeAsk, 800); };

// ---------- Réglages › Moi : profil (avec confirmation) et catégorie (Settings.kt)
const _reglagesMoi11 = reglagesMoi;
reglagesMoi = function () {
  const out = _reglagesMoi11(), cur = Store.salarie() ? 'salarie' : 'interim', cat = categorie();
  out.push(el('div', { class: 'card', style: 'padding:16px 16px 8px;gap:8px' }, el('div', { style: 'font-size:16px' }, 'Je travaille comme'),
    F12.seg([['interim', 'Intérimaire'], ['salarie', 'Salarié']], cur, v => sheet(v === 'salarie' ? 'Passer en mode Salarié ?' : 'Passer en mode Intérimaire ?', 'Change seulement les nouvelles missions. L\'existant ne bouge pas.',
      [{ label: 'Changer', kind: 'primary', go: () => { Store.set('profil', v, 's'); render(); } }, { label: 'Annuler', kind: 'link' }])),
    el('div', { class: 'caption' }, 'Change seulement les nouvelles missions. L\'existant ne bouge pas.')));
  out.push(el('div', { class: 'rows' }, el('div', { class: 'rowi click', onclick: () => pickCategorie() },
    el('div', { class: 'grow' }, el('div', { style: 'font-size:16px' }, 'Ma catégorie'), el('div', { class: 'sub' }, 'Maximum de service sur une semaine : ' + maxHours(cat) + ' h')),
    el('div', { class: 'muted' }, (CATEGORIES.find(c => c[0] === cat) || ['', 'Autres roulants'])[1]), el('span', { class: 'chev' }, '›'))));
  return out;
};

// ---------- Légende (Legende.kt) : rubriques comme « Mes droits », puis une fiche par rubrique
const LEG_RUB = [['heures', 'Heures', 'Normales, sup +25 %, +50 %, nuit, dimanche'], ['repos', 'Repos', 'Complet, réduit, fractionné, hebdo, traits 9 h · 11 h · 12 h'],
  ['paniers', 'Paniers', 'Acquis, pas encore acquis, sans mission'], ['documents', 'Documents et réclamations', 'Valable, à renouveler, expirée, missions'],
  ['chrono', 'Symboles du chrono', 'Lit = pause et repos · marteaux = travail'], ['regles', 'Règles de conduite', 'Pause après 4 h 30, 9 h et 10 h, repos 11 h, 9 h, 45 h']];
const LEG_FOOT = 'Le jaune sert seulement aux boutons. L\'orange avec ⚠ prévient avant un problème, le rouge signale un problème.';
Legende = function () {
  const col = el('div', { class: 'col' }); col.append(backHeader('Légende'), el('div', { class: 'muted', style: 'font-size:14px' }, 'Ce que veulent dire les couleurs et les symboles.'),
    el('div', { class: 'rows' }, ...LEG_RUB.map(([id, t, s]) => el('div', { class: 'rowi click', onclick: () => push(() => LegendeFiche(id)) },
      el('div', { class: 'grow' }, el('div', { style: 'font-size:16px' }, t), el('div', { class: 'sub' }, s)), el('span', { class: 'chev' }, '›')))),
    el('div', { class: 'caption' }, LEG_FOOT));
  return col;
};
LegendeRepos = () => LegendeFiche('repos');
function LegendeFiche(tab) {
  const col = el('div', { class: 'col' }); col.append(backHeader((LEG_RUB.find(r => r[0] === tab) || [0, 'Légende'])[1]));
  const card = el('div', { class: 'card', style: 'padding:4px 18px;gap:0' });
  const txt = (t, s) => el('div', { class: 'grow' }, el('div', { style: 'font-size:16px' }, t), s ? el('div', { class: 'caption', style: 'color:var(--muted)' }, s) : null);
  const line = (lead, t, s, h) => card.append(el('div', { class: 'row', style: 'gap:12px;min-height:' + (h || 44) + 'px;padding:4px 0' }, lead, txt(t, s)));
  const sw = (c, t, s) => line(el('span', { style: 'flex:0 0 30px;height:14px;border-radius:6px;background:var(' + c + ')' }), t, s);
  const mark = (t, s) => line(el('span', { style: 'flex:0 0 30px;display:flex;justify-content:center' }, el('span', { style: 'width:2px;height:18px;background:var(--muted)' })), t, s);
  const bd = (l, fg, bg, s) => card.append(el('div', { class: 'row', style: 'gap:12px;min-height:44px;padding:4px 0' }, F12.pill(l, fg, bg, 96), el('div', { class: 'grow', style: 'font-size:14px' }, s)));
  const fiche = id => typeof FicheScreen === 'function' ? () => push(() => FicheScreen(id)) : null;
  if (tab === 'repos') {
    sw('--green', '11 h et plus', 'Ou repos fractionné 3 h + 9 h complet, ou 9 h en double équipage'); sw('--blueBar', 'Réduit 9 h à 11 h', '3 fois au plus entre deux repos hebdo');
    sw('--violetBar', 'Repos hebdo', '24 h et plus · normal à 45 h'); sw('--faint', 'Fractionné 3 h', 'Pause ou repos de 3 h à 9 h · il faudra 9 h ensuite');
    sw('--warnBar', 'Repos en cours', 'Pas encore assez long pour reprendre'); sw('--red', 'Trop court', 'Moins de 9 h, ou jour prévu non pointé');
    mark('Traits à 9 h et 11 h', 'Il te reste des repos réduits'); mark('Trait à 11 h seulement', 'Tes 3 repos réduits sont faits'); mark('Trait à 12 h', 'Repos fractionné : 3 h faites (en gris) + 9 h');
    mark('Traits à 24 h et 45 h', 'Repos de 24 h ou plus : réduit à 24 h, normal à 45 h'); mark('Trait après 11 h ou 45 h', 'Seulement si des heures sont à compenser : en reprenant après ce trait, elles sont rendues');
    bd('2 sur 3', '--blue', '--blueBg', 'Repos réduits faits : 3 au plus entre deux repos hebdo, le compteur repart à zéro au repos hebdo');
    sw('--warnBar', 'Jours depuis ton repos hebdo', 'À partir du 4e jour : le suivant doit commencer avant 6 × 24 h');
    bd('45 h', '--warn', '--warnBg2', 'Deux repos hebdo réduits de suite sont interdits : après un hebdo réduit, le suivant doit faire 45 h (transport national)');
    bd('⚠ à compenser', '--warn', '--warnBg2', 'Repos hebdo réduit : les heures manquantes, d\'un bloc, collées à un repos d\'au moins 9 h, avant la fin de la 3e semaine. Vert quand c\'est rendu, rouge si la date est passée');
    if (fiche('repos-hebdo')) card.append(el('button', { class: 'link', style: 'align-self:flex-start;padding:8px 0', onclick: fiche('repos-hebdo') }, 'Voir mes droits : repos hebdomadaire ›'));
  } else if (tab === 'paniers') {
    bd('✓ acquis', '--green', '--greenBg', 'Panier gagné ce jour-là'); bd('pas encore', '--muted', '--card2', 'Les conditions ne sont pas encore remplies');
    bd('⚠ Sans mission', '--warn', '--warnBg2', 'Rattache la journée à une mission pour calculer ses paniers');
  } else if (tab === 'documents') {
    bd('Valable', '--green', '--greenBg', 'Document à jour'); bd('⚠ À renouveler', '--warn', '--warnBg2', 'Moins de 3 mois avant la fin'); bd('Expirée', '--red', '--redBg', 'Date passée : à renouveler tout de suite');
    bd('En cours', '--green', '--greenBg', 'Mission en cours'); bd('Terminée', '--muted', '--card2', 'Mission finie'); bd('Envoyée', '--muted', '--card2', 'Réclamation envoyée à l\'agence'); bd('Réglée', '--green', '--greenBg', 'Réclamation réglée');
  } else if (tab === 'chrono') {
    line(el('span', { style: 'flex:0 0 30px;display:flex;justify-content:center' }, icon('bed', 28)), 'Lit', 'Pause et repos · bouton Pause', 52);
    line(el('span', { style: 'flex:0 0 30px;display:flex;justify-content:center' }, icon('hammers', 28)), 'Marteaux croisés', 'Travail · « Début de service » et « Reprendre »', 52);
  } else if (tab === 'regles') {
    const rule = (sign, t, s, id) => { const go = fiche(id);
      card.append(el('div', { class: 'row' + (go ? ' click' : ''), style: 'gap:12px;min-height:52px;padding:4px 0;' + (go ? 'cursor:pointer' : ''), onclick: go, 'aria-label': go ? t + ', ouvrir la fiche dans Mes droits' : null },
        el('span', { style: 'flex:0 0 48px;text-align:center;font-size:15px;font-weight:700;white-space:nowrap' }, sign), txt(t, s), go ? el('span', { style: 'font-size:18px;font-weight:700;color:var(--accentText)' }, '›') : null)); };
    rule('4h30', 'Pause après 4 h 30 de conduite', '45 min, ou 15 min puis 30 min', 'coupure'); rule('9h', 'Conduite du jour', '9 h max · 10 h permis 2 fois par semaine', 'conduite');
    rule('11h', 'Repos journalier dans les 24 h', '11 h · réduit 9 h (3 fois entre deux repos hebdo) · ou 3 h + 9 h', 'repos-jour'); rule('45h', 'Repos de la semaine', '45 h · réduit 24 h · au plus tard après 6 jours', 'repos-hebdo');
    rule('56h', 'Conduite de la semaine', '56 h max · 90 h sur deux semaines', 'conduite'); rule('+h', 'Repos réduit à compenser', 'Les heures manquantes d\'un bloc, avant la fin de la 3e semaine', 'repos-hebdo');
    rule('2 sem', 'Repos sur 2 semaines', 'Au moins 1 repos normal de 45 h (2 réduits de suite : interdit)', 'repos-hebdo'); rule('6h', 'Pause après 6 h de travail', '30 min de 6 à 9 h de travail, 45 min au-delà, par tranches de 15 min', 'pauses-travail');
    rule('12h', 'Limite du jour', '12 h de service · 10 h si travail entre minuit et 5 h', 'jour'); rule('13h', 'Amplitude du jour', '13 h · 15 h avec un repos réduit de 9 h derrière (orange au-delà de 13 h, rouge au-delà de 15 h)', 'amplitude');
    card.append(el('div', { class: 'caption', style: 'padding:6px 0 10px' }, 'Touche une règle pour ouvrir sa fiche dans Mes droits (textes officiels en bas de chaque fiche).'));
  } else {
    sw('--normal', 'Heures normales', 'Jusqu\'à 35 h dans la semaine'); sw('--s25', 'Sup. +25 % (clair)', 'De la 36e à la 43e heure'); sw('--s50', 'Sup. +50 % (foncé)', 'À partir de la 44e heure');
    card.append(el('div', { class: 'row', style: 'gap:12px;min-height:44px;padding:4px 0' }, el('span', { style: 'flex:0 0 96px' }, badge('Nuit', 'night')), el('div', { class: 'grow', style: 'font-size:14px' }, 'Heures entre 21 h et 6 h')));
    card.append(el('div', { class: 'row', style: 'gap:12px;min-height:44px;padding:4px 0' }, el('span', { style: 'flex:0 0 96px' }, badge('Dimanche', 'sup')), el('div', { class: 'grow', style: 'font-size:14px' }, 'Dimanche ou férié travaillé')));
    sw('--red', 'Au-delà de 10 h ou 12 h', 'Journée trop longue');
  }
  col.append(card, el('div', { class: 'caption', style: 'padding:0 4px' }, LEG_FOOT));
  return col;
}
