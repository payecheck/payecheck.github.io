/* PayeCheck web — lot 6 : paniers complets (règle de l'entreprise, « Pourquoi ce panier », barème) et téléphone.
 * Repris du code Android (Paniers.kt, PaniersUi.kt, MissionForm.kt, Settings.kt, Store.kt, Alertes.kt). */

// ---------- Barème (Paniers.kt) : année et avenant, à changer ici chaque année
const BAREME_YEAR = 2026, AVENANT = 81;
const BAREME_LABELS = [
  ['repas', 'Repas', 'Plage 11h45–14h15 ou 18h45–21h15'],
  ['unique', 'Repas unique', 'Selon la société'],
  ['uniqueNuit', 'Repas unique de nuit', '4 h ou plus entre 22h et 7h'],
  ['special', 'Indemnité spéciale (sur place)', 'Plage 11h–14h30 ou 18h30–22h'],
  ['casse', 'Casse-croûte', 'Début avant 5h'],
  ['gd1', 'Grand déplacement · 1 repas', 'Découché'],
  ['gd2', 'Grand déplacement · 2 repas', 'Découché']];
const baremeOld = (t = new Date()) => t.getFullYear() > BAREME_YEAR;
const baremeWarning = () => '⚠ Barème ' + new Date().getFullYear() + " pas encore dans l'appli : les montants " + BAREME_YEAR + ' sont utilisés.';

// ---------- Téléphone (Store.kt) : ajouté sous le nom dans la signature des mails
const myPhone = () => Store.str('phone', '').trim();
const signature = () => [fullName(), myPhone()].filter(Boolean).join('\n');

function regleLabel(m) { return m.regle === 'prise' ? 'Dès la prise de poste' : m.regle === 'horaires' ? "Horaires de l'entreprise" : 'Convention collective'; }

/** Explication de la règle (Paniers.rule) */
function panierRule(p, mode) {
  if (p.key === 'casse') return 'Prise de service avant 5 h. Pas cumulable avec le repas unique de nuit ni le grand déplacement.';
  if (p.key === 'nuit') return 'Au moins 4 h de service entre 22h et 7h. Remplace le casse-croûte.';
  if (p.key === 'gd') return 'Tu dors hors de chez toi : découcher + 1 ou 2 repas. Remplace les repas du jour.';
  if (p.key === 'unique') return 'Un repas par jour, tarif réduit de la société. Hors Île-de-France : repas classique.';
  return mode === 'place' ? "Repas sur place (dépôt, quai). Ta journée couvre la plage, sans pause d'1 h ou plus."
    : 'Repas pris sur la route. Ta journée doit couvrir toute la plage horaire.';
}

function panierState(s) {
  return s === Paniers.OK ? ['✓ acquis', 'var(--green)', 'var(--greenBg)'] : s === Paniers.EN_COURS ? ['en cours', 'var(--warnText)', 'var(--warnBg)']
    : s === Paniers.RETIRE ? ['retiré', 'var(--muted)', 'var(--card2)'] : s === Paniers.POSSIBLE ? ['possible', 'var(--muted)', 'var(--card2)'] : ['pas obtenu', 'var(--muted)', 'var(--card2)'];
}

/** Barre : la journée (bleu) et la plage de la règle (orange) — PaniersUi.timeline */
function panierTimeline(d, x) {
  const end = d.end != null ? d.end : now(), from = Math.min(d.start, x.winStart), to = Math.max(end, x.winEnd), span = Math.max(1, to - from);
  const pc = v => Math.max(0, Math.min(100, v / span * 100)) + '%';
  const bar = (s, e, st) => el('div', { style: 'position:absolute;top:0;bottom:0;left:' + pc(s - from) + ';width:' + pc(Math.max(e - s, span / 100)) + ';border-radius:8px;' + st });
  return el('div', { class: 'col', style: 'gap:6px' },
    el('div', { style: 'position:relative;height:28px' }, bar(d.start, end, 'background:rgba(47,93,138,.33)'), bar(x.winStart, x.winEnd, 'background:rgba(245,165,36,.2);box-shadow:inset 0 0 0 2px var(--accent)')),
    el('div', { class: 'row', style: 'font-size:13px' }, el('div', { class: 'grow muted' }, hm(d.start) + ' début'),
      el('div', { style: 'color:var(--accentText);font-weight:600' }, hm(x.winStart) + ' – ' + hm(x.winEnd)),
      el('div', { class: 'grow muted', style: 'text-align:right' }, (d.end == null ? 'maintenant ' : 'fin ') + hm(end))));
}

/** « Pourquoi ce panier » : la règle, la barre horaire, retirer / remettre, corriger l'heure (PanierDetail) */
function PanierDetail(key, dk) {
  const col = el('div', { class: 'col', style: 'gap:14px' });
  const d = Store.dayMap()[dk], x = d && Paniers.compute(d).find(p => p.key === key);
  col.append(backHeader(x ? x.label : 'Panier'));
  if (!d || !x) { col.append(el('div', { class: 'muted', style: 'font-size:16px' }, "Ce panier n'existe plus pour cette journée.")); return col; }
  const m = Store.mission(d.missionId), date = parseDate(d.date), [t, fg, bg] = panierState(x.state);
  col.append(el('div', { style: 'font-size:14px;color:var(--muted)' }, longDate(date)),
    el('div', { class: 'row' }, el('div', { class: 'grow', style: 'font-size:32px;font-weight:700' }, Paniers.euros(x.cents)), el('span', { class: 'pill2', style: 'color:' + fg + ';background:' + bg }, t)),
    el('div', { style: 'font-size:16px;font-weight:600' }, x.info),
    el('div', { class: 'muted', style: 'font-size:15px' }, panierRule(x, Paniers.mode(d, m))));
  if (x.winStart > 0) col.append(panierTimeline(d, x));
  const info = el('div', { class: 'card', style: 'gap:8px' }, el('div', { class: 'muted', style: 'font-size:13px' }, 'Barème ' + BAREME_YEAR + ' (IDCC 16, avenant ' + AVENANT + '). Modifiable dans Réglages › Barème des paniers.'));
  if (baremeOld()) info.append(el('div', { style: 'font-size:13.5px;font-weight:600;color:var(--warn)' }, baremeWarning()),
    el('div', {}, el('button', { class: 'link', onclick: () => push(() => FicheScreen('paniers')) }, 'Voir mes droits : paniers et frais de route ›')));
  col.append(info);
  const save = f => { const y = Store.dayMap()[dk]; if (!y) return; f(y); Store.saveDay(y); render(); };
  const btns = el('div', { class: 'row', style: 'gap:10px' });
  if (x.state === Paniers.RETIRE) btns.append(el('button', { class: 'btn secondary grow', onclick: () => save(y => { y.removed = (y.removed || []).filter(k => k !== key); }) }, 'Remettre ce panier'));
  else if (x.state === Paniers.OK) btns.append(el('button', { class: 'btn secondary grow', onclick: () => save(y => {
    // Un panier ajouté à la main est simplement enlevé ; sinon il est marqué « retiré »
    if ((y.added || []).includes(key)) y.added = y.added.filter(k => k !== key); else y.removed = [...new Set([...(y.removed || []), key])]; }) }, 'Retirer ce panier'));
  btns.append(el('button', { class: 'btn secondary grow', onclick: () => push(() => DayDetail(date)) }, "Corriger l'heure"));
  col.append(el('div', { class: 'muted', style: 'font-size:13px;margin-top:10px' }, "Pas d'accord avec le calcul ?"), btns);
  return col;
}

/** Réglages › Barème des paniers : tous les montants, modifiables (BaremeScreen) */
function BaremeScreen() {
  const col = el('div', { class: 'col' });
  col.append(backHeader('Barème des paniers'),
    el('div', { class: 'muted', style: 'font-size:14px' }, 'Barème ' + BAREME_YEAR + ' (avenant ' + AVENANT + '). Change un montant si ton entreprise applique autre chose.'));
  if (baremeOld()) col.append(el('div', { style: 'font-size:13.5px;font-weight:600;color:var(--warn)' }, baremeWarning()),
    el('div', {}, el('button', { class: 'link', onclick: () => push(() => FicheScreen('paniers')) }, 'Voir mes droits : paniers et frais de route ›')));
  const parse = s => { const t = s.trim().replace(',', '.'); if (!t) return null; const v = Number(t); return isNaN(v) || v < 0 || v > 1000 ? null : Math.round(v * 100); };
  col.append(el('div', { class: 'rows' }, ...BAREME_LABELS.map(([k, name, sub]) => {
    const c = Paniers.b(k), i = el('input', { class: 'in', inputmode: 'decimal', value: Math.floor(c / 100) + ',' + String(c % 100).padStart(2, '0'), 'aria-label': name,
      style: 'width:96px;min-height:44px;text-align:right;padding:0 10px' });
    i.addEventListener('input', () => { const v = parse(i.value); if (v != null) Store.set('bareme_' + k, v, 'i'); });
    return el('div', { class: 'rowi' }, el('div', { class: 'grow' }, el('div', { style: 'font-size:16px' }, name), el('div', { class: 'sub' }, sub)), i, el('span', { class: 'muted' }, '€'));
  })));
  col.append(el('div', { style: 'text-align:center' }, el('button', { class: 'link', onclick: () => sheet('Remettre le barème ' + BAREME_YEAR + ' ?', 'Tous les montants reviennent aux valeurs de la convention.',
    [{ label: 'Remettre', kind: 'primary', go: () => { Object.keys(Paniers.DEFAULTS).forEach(k => Store.del('bareme_' + k)); render(); } }, { label: 'Annuler', kind: 'link' }]) }, 'Remettre le barème ' + BAREME_YEAR)),
    el('div', { class: 'caption', style: 'text-align:center' }, "S'applique à toutes les journées, même déjà pointées."));
  return col;
}

/** Règle des paniers de l'entreprise (MissionFields.regleInputs) */
function regleInputs(m) {
  // Ui.radioCard : fond card2 + bordure, choisi = fond warnBg + bordure warnBorder ; anneau 22 px, point accentText 10 px
  const radio = (key, title, sub, body) => {
    const on = (m.regle || 'convention') === key;
    return el('div', { class: 'col', style: 'gap:10px;border-radius:12px;padding:10px 12px;cursor:pointer;' + (on ? 'background:var(--warnBg);border:1px solid var(--warnBorder)' : 'background:var(--card2);border:1px solid var(--border)'),
      onclick: e => { if (e.target.closest('input,label')) return; if (!on) { m.regle = key; render(); } } },
      el('div', { class: 'row', style: 'gap:12px' },
        el('span', { style: 'flex:0 0 22px;height:22px;box-sizing:border-box;border-radius:50%;border:2px solid ' + (on ? 'var(--accent)' : 'var(--border)') + ';display:flex;align-items:center;justify-content:center' },
          on ? el('span', { style: 'width:10px;height:10px;border-radius:50%;background:var(--accentText)' }) : null),
        el('div', { class: 'grow' }, el('div', { style: 'font-size:16px;font-weight:700' }, title), el('div', { class: 'caption', style: 'color:var(--muted)' }, sub))),
      ...(on ? body : []));
  };
  // Ui.checkRow : case 24 px arrondie 7, cochée = fond accent + coche
  const check = (k, l) => { let on = (m.prise || []).includes(k);
    const box = el('span', { style: 'flex:0 0 24px;height:24px;box-sizing:border-box;border-radius:7px;display:flex;align-items:center;justify-content:center;color:var(--onAccent,#1B1B1B);font-size:15px;font-weight:800' });
    const show = () => { box.style.background = on ? 'var(--accent)' : 'none'; box.style.border = on ? '0' : '2px solid var(--border)'; box.textContent = on ? '✓' : ''; };
    show();
    return el('div', { class: 'row', style: 'gap:10px;min-height:44px;font-size:16px;cursor:pointer', onclick: () => { on = !on; show(); m.prise = on ? [...new Set([...(m.prise || []), k])] : (m.prise || []).filter(x => x !== k); } }, box, l); };
  // Heure : fond bg, bordure, arrondi 10, 40 px ; modifiée = gras + bordure accent
  const time = (k, def) => { const changed = m[k] && m[k] !== def;
    const i = el('input', { class: 'in', type: 'time', value: m[k] || def, style: 'flex:1;min-width:0;min-height:40px;height:40px;padding:0 8px;text-align:center;border-radius:10px;background:var(--bg);border:1px solid ' + (changed ? 'var(--accent);font-weight:700' : 'var(--border)') });
    i.addEventListener('change', () => { m[k] = i.value === def ? '' : i.value; render(); }); return i; };
  const win = (label, a, da, b, db) => el('div', { class: 'row', style: 'gap:8px' }, el('div', { style: 'flex:0 0 48px;font-size:14px;font-weight:600' }, label), time(a, da), el('span', { class: 'caption' }, '→'), time(b, db));
  return el('div', { class: 'col', style: 'gap:10px' }, el('div', { class: 'section' }, 'Règle des paniers'),
    radio('convention', 'Convention collective', 'Plages légales : midi 11h45 → 14h15, soir 18h45 → 21h15', []),
    radio('prise', 'Acquis dès la prise de poste', "Coche ce que l'entreprise donne d'office", [check('midi', 'Repas midi'), check('soir', 'Repas soir'), check('casse', 'Casse-croûte')]),
    radio('horaires', "Horaires de l'entreprise", 'Change les plages horaires', [win('Midi', 'midiDeb', '11:45', 'midiFin', '14:15'), win('Soir', 'soirDeb', '18:45', 'soirFin', '21:15'),
      el('div', { class: 'caption', style: 'color:var(--muted)' }, 'Panier acquis si ta journée couvre la plage.')]),
    el('div', { class: 'caption' }, 'Choisis ce que ton entreprise applique : la vérification en dépend.'));
}

/** Réglages › Moi : nom et téléphone */
function editPhone() {
  const bg = el('div', { class: 'sheet-bg' }), close = () => bg.remove();
  const i = el('input', { class: 'in', type: 'tel', value: myPhone(), placeholder: '06 12 34 56 78', autocomplete: 'tel' });
  bg.append(el('div', { class: 'sheet' }, el('h2', {}, 'Mon téléphone'), el('div', { class: 'muted' }, 'Facultatif. Ajouté seulement à la signature de tes mails.'), i,
    el('button', { class: 'btn primary', onclick: () => { Store.set('phone', i.value.trim(), 's'); close(); render(); } }, 'Enregistrer'),
    el('button', { class: 'btn link', onclick: close }, 'Annuler')));
  bg.addEventListener('click', e => { if (e.target === bg) close(); }); document.body.append(bg); i.focus();
}
function reglagesMoi() {
  const row = (t, v, sub, go) => el('div', { class: 'rowi click', onclick: go }, el('div', { class: 'grow' }, el('div', { style: 'font-size:16px' }, t), el('div', { class: 'sub' }, sub)),
    el('div', { class: 'muted' }, v), el('span', { class: 'chev' }, '›'));
  return [el('div', { class: 'section' }, 'Moi'), el('div', { class: 'rows' },
    row('Mon nom', fullName() || '—', 'Sur tes relevés PDF et tes réclamations', () => askName(() => render())),
    row('Mon téléphone', myPhone() || '—', 'Facultatif · ajouté sous ton nom dans tes mails de réclamation', editPhone))];
}
function reglagesCalculs() {
  return [el('div', { class: 'section' }, 'Calculs'), el('div', { class: 'rows' }, el('div', { class: 'rowi click', onclick: () => push(BaremeScreen) },
    el('div', { class: 'grow' }, el('div', { style: 'font-size:16px' }, 'Barème des paniers'), el('div', { class: 'sub' }, 'Montants de la convention, modifiables')),
    el('div', { class: 'muted' }, String(BAREME_YEAR)), el('span', { class: 'chev' }, '›'))),
    el('div', { class: 'caption' }, 'Les règles de calcul sont dans Dossier › Mes droits.')];
}

// ---------- Cloche : nouvelle année sans le nouveau barème (Alertes.kt)
const _alertesLot5 = alertesList;
alertesList = function (t = now()) {
  const out = _alertesLot5(t), y = new Date(t).getFullYear();
  if (baremeOld(new Date(t))) out.push({ urgent: false, title: 'Barème des paniers ' + y + ' pas encore paru', sub: 'Montants ' + BAREME_YEAR + ' utilisés en attendant', where: 'Barème', go: () => push(BaremeScreen) });
  return out;
};
