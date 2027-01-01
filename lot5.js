// PayeCheck iPhone — lot 5 : Dossier, Mes droits, Mes documents, Mes notes, Réclamation, Relevé PDF (recopiés d'Android)
'use strict';

// ---------- Mes droits (Droits.kt) — les fiches sont dans droits.js
const DROITS_VERIFIE = '9 déc. 2026';
const CALC = 0, PARTIEL = 1, NON = 2;
const URL_RSE = 'https://eur-lex.europa.eu/legal-content/FR/TXT/?uri=CELEX:32006R0561';
const URL_TEMPS = 'https://www.ecologie.gouv.fr/politiques-publiques/temps-travail-conducteurs-routiers-transport-marchandises';
const URL_SUP = 'https://www.service-public.gouv.fr/particuliers/vosdroits/F2391';
const URL_FERIES = 'https://www.service-public.gouv.fr/particuliers/vosdroits/F2405';
const URL_FRAIS = 'https://www.legifrance.gouv.fr/conv_coll/id/KALITEXT000053715762';
const URL_CARTE = 'https://www.chronoservices.fr';
const URL_PERMIS = 'https://www.service-public.gouv.fr/particuliers/vosdroits/F1255';
const URL_FCO = 'https://www.ecologie.gouv.fr/politiques-publiques/formation-conducteurs-du-transport-routier';
const LOI_L3312_1 = 'https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000033021297';
const LOI_L3312_2 = 'https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000026054561';
const LOI_R3312_51 = 'https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000033450339';
const LOI_DUREE_TRM = 'https://www.legifrance.gouv.fr/codes/section_lc/LEGITEXT000023086525/LEGISCTA000033450317/';
const LOI_RSE_2020 = 'https://eur-lex.europa.eu/eli/reg/2020/1054/oj/fra';
const LOIS = {
  'jour': [['Article R3312-51 (12 h par jour)', LOI_R3312_51], ['Article L3312-1 (10 h la nuit)', LOI_L3312_1]],
  'semaine': [['Articles D3312-45 à D3312-50 (maximum de la semaine)', LOI_DUREE_TRM]],
  'pauses-travail': [['Article L3312-2 (pauses selon le travail)', LOI_L3312_2]],
  'nuit': [['Article L3312-1 (travail de nuit)', LOI_L3312_1]],
  'amplitude': [['Ministère : temps de travail des conducteurs (marchandises)', URL_TEMPS]],
  'article-12': [['Règlement (UE) 2020/1054 (dépassement de 1 h ou 2 h)', LOI_RSE_2020]],
};
const THEMES = [
  ['service', 'Temps de service et amplitude', '12 h par jour, maximum de la semaine'],
  ['pauses', 'Pauses et coupures', '30 ou 45 min, en tranches de 15 min'],
  ['repos', 'Repos journalier et hebdo', '11 h, réduit 9 h · 45 h, réduit 24 h'],
  ['conduite', 'Temps de conduite (RSE)', '4 h 30, 9 h par jour, 56 h par semaine'],
  ['heures', 'Heures sup, nuit, dimanches, fériés', 'au-delà de 35 h · 21 h–6 h'],
  ['paniers', 'Paniers et frais de route', 'conditions et montants de l\'année'],
  ['papiers', 'Carte, FCO, permis', 'validité, renouvellement, visite médicale, qui paie'],
];
const emp = sal => sal ? 'ton employeur' : 'ton agence d\'intérim';
function F(id, theme, title, summary, tag, rows, status, inApp, where, go, source, url, keywords, seeAlso, extra) {
  if (typeof seeAlso === 'function') { extra = seeAlso; seeAlso = []; }
  return { id, theme, title, summary, tag, rows, status, inApp, where, go, source, url, keywords, seeAlso: seeAlso || [], extra: extra || null };
}
const fiche = id => (typeof FICHES !== 'undefined' ? FICHES : []).find(f => f.id === id);
const normTxt = s => s.toLowerCase().normalize('NFD').replace(/\p{M}+/gu, '').replace(/’/g, '\'');
function searchFiches(q) {
  const words = normTxt(q).split(/[^a-z0-9+]+/).filter(w => w.length >= 2); if (!words.length) return [];
  return FICHES.map(f => {
    const title = normTxt(f.title), body = normTxt(f.summary + ' ' + f.rows.map(r => r[0] + ' ' + r[1]).join(' ')), keys = f.keywords.map(normTxt);
    let score = 0, all = true;
    words.forEach(w => { let s = 0; if (title.includes(w)) s += 5; if (keys.some(k => k.startsWith(w) || k.includes(w))) s += 4; if (body.includes(w)) s += 1; if (!s) all = false; score += s; });
    return [f, all ? score : 0];
  }).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).map(x => x[0]);
}
function highlight(text, q) {
  const words = normTxt(q).split(/[^a-z0-9+]+/).filter(w => w.length >= 2), span = el('span', {}); const n = normTxt(text);
  if (!words.length || n.length !== text.length) { span.textContent = text; return span; }
  const mark = new Array(text.length).fill(false);
  words.forEach(w => { let i = n.indexOf(w); while (i >= 0) { for (let k = i; k < i + w.length; k++) mark[k] = true; i = n.indexOf(w, i + w.length); } });
  let cur = '', on = false; const flush = () => { if (cur) span.append(on ? el('mark', { style: 'background:var(--warnBg);color:inherit;border-radius:3px' }, cur) : document.createTextNode(cur)); cur = ''; };
  for (let i = 0; i < text.length; i++) { if (mark[i] !== on) { flush(); on = mark[i]; } cur += text[i]; } flush();
  return span;
}
const openUrl = url => { window.open(url, '_blank', 'noopener'); };
function droitsGo(g) {
  if (g === 'JOUR' || g === 'HEURES' || g === 'REPOS') { state.stack = []; state.tab = 0; state.sub = g === 'JOUR' ? 0 : g === 'HEURES' ? 1 : 2; render(); }
  else if (g === 'DOCS') push(DocumentsScreen);
  else if (g === 'CATEGORIE') pickCategorie();
}
function pickCategorie() {
  const cur = categorie();
  sheet('Ma catégorie', null, [...CATEGORIES.map(([k, l]) => ({ label: l + ' · ' + maxHours(k) + ' h', kind: k === cur ? 'primary' : 'secondary', go: () => { Store.set('categorie', k, 's'); render(); } })), { label: 'Annuler', kind: 'link' }]);
}
function searchBox(ph, value, onInput) {
  const inp = el('input', { type: 'search', class: 'in', placeholder: ph, value, style: 'border:0;background:none;padding:12px 0;flex:1;min-width:0;box-shadow:none' });
  const box = el('div', { class: 'row', style: 'gap:8px;background:var(--card);border-radius:14px;padding:0 14px;box-shadow:inset 0 0 0 1px var(--border)' }, el('span', { style: 'color:var(--muted);display:inline-flex' }, icon('search', 18)), inp);
  inp.addEventListener('input', () => { box.style.boxShadow = inp.value.trim() ? 'inset 0 0 0 2px var(--accent)' : 'inset 0 0 0 1px var(--border)'; onInput(inp.value); });
  if (value.trim()) box.style.boxShadow = 'inset 0 0 0 2px var(--accent)';
  return box;
}
ICONS.search = '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>';
ICONS.note = '<path d="M5 3h10v18H5z"/><path d="M8 8h4M8 12h4M8 16h2"/><path d="M19 6l2 2-6 6h-2v-2z"/>';

function DroitsScreen() {
  const col = el('div', { class: 'col' }); col.append(backHeader('Mes droits'));
  const results = el('div', { class: 'col', style: 'gap:10px' }), themes = el('div', { class: 'col', style: 'gap:10px' });
  const refresh = q => {
    state.droitsQ = q; results.replaceChildren(); themes.style.display = q.trim() ? 'none' : ''; results.style.display = q.trim() ? '' : 'none'; if (!q.trim()) return;
    const found = searchFiches(q);
    results.append(sect(found.length <= 1 ? found.length + ' fiche' : found.length + ' fiches'));
    if (!found.length) results.append(el('div', { class: 'small muted' }, 'Rien trouvé. Essaie un autre mot : repos, pause, nuit, panier, carte, FCO…'));
    else results.append(el('div', { class: 'rows' }, ...found.map(f => el('div', { class: 'rowi click', onclick: () => push(() => FicheScreen(f.id)) },
      el('div', { class: 'grow' }, el('div', { style: 'font-size:16px;font-weight:600' }, highlight(f.title, q)), el('div', { class: 'caption', style: 'color:var(--muted)' }, highlight(f.summary, q))), chev()))),
      el('div', { class: 'caption' }, 'La recherche comprend aussi les mots du métier : « coupure » trouve les fiches sur les pauses.'));
  };
  col.append(searchBox('Chercher : repos, panier, nuit…', state.droitsQ || '', refresh));
  themes.append(sect('Thèmes'), el('div', { class: 'rows' }, ...THEMES.map(([id, t, s]) => kv(t, null, s, () => push(() => DroitsTheme(id))))),
    el('div', { class: 'caption' }, 'Information générale. Ton contrat ou l\'accord de ton entreprise peut prévoir mieux.'));
  col.append(themes, results); refresh(state.droitsQ || '');
  return col;
}
function DroitsTheme(id) {
  const t = THEMES.find(x => x[0] === id); const col = el('div', { class: 'col' }); col.append(backHeader(t ? t[1] : 'Mes droits'));
  col.append(el('div', { class: 'rows' }, ...FICHES.filter(f => f.theme === id).map(f => kv(f.title, null, f.summary, () => push(() => FicheScreen(f.id))))),
    el('div', { class: 'caption' }, 'Information générale. Ton contrat ou l\'accord de ton entreprise peut prévoir mieux.'));
  return col;
}
function FicheScreen(id) {
  const f = fiche(id), col = el('div', { class: 'col' }); col.append(backHeader(f ? f.title : 'Mes droits')); if (!f) return col;
  const sal = Store.salarie();
  const rule = el('div', { class: 'card', style: 'gap:0' }, el('div', { style: 'margin-bottom:6px' }, badge(f.tag, 'night')));
  f.rows.forEach(([k, v], i) => rule.append(el('div', { class: 'row', style: 'gap:12px;align-items:flex-start;padding:10px 0;' + (i ? 'border-top:1px solid var(--line)' : '') },
    el('div', { style: 'width:92px;flex:none;font-size:16px;font-weight:700;color:var(--accentText)' }, k), el('div', { class: 'grow', style: 'font-size:16px' }, v))));
  if (f.extra) rule.append(el('div', { class: 'small muted', style: 'padding-top:8px' }, f.extra(sal)));
  col.append(rule);
  const [mark, mc, head] = f.status === CALC ? ['✓', '--green', 'Calculé par PayeCheck'] : f.status === PARTIEL ? ['◐', '--accentText', 'En partie dans PayeCheck'] : ['✕', '--red', 'Pas calculé par PayeCheck'];
  const inApp = el('div', { class: 'card', style: 'gap:6px' }, el('div', { class: 'row', style: 'gap:8px' }, el('span', { style: 'font-size:17px;font-weight:700;color:var(' + mc + ')' }, mark), el('div', { class: 'grow', style: 'font-size:18px;font-weight:700' }, head)),
    el('div', { class: 'small muted' }, f.inApp(sal)));
  if (f.where) inApp.append(el('div', { class: 'small', style: 'font-weight:600' }, 'Où : ' + f.where));
  if (f.go && f.go[1] !== 'BAREME') inApp.append(el('div', {}, el('button', { class: 'link', onclick: () => droitsGo(f.go[1]) }, f.go[0] + ' ›')));
  col.append(inApp);
  const src = el('div', { class: 'card', style: 'gap:8px' }, el('div', { class: 'caption', style: 'color:var(--muted)' }, 'Source'), el('div', { style: 'font-size:16px;font-weight:600' }, f.source),
    el('button', { class: 'btn secondary', style: 'margin-top:4px', onclick: () => openUrl(f.url) }, 'Voir le texte officiel ↗'), el('div', { class: 'caption', style: 'text-align:center' }, 'Ouvre le site officiel · demande internet'));
  (LOIS[f.id] || []).forEach(([l, u]) => src.append(el('div', {}, el('button', { class: 'link', style: 'text-align:left', 'aria-label': l + ', ouvre le texte officiel', onclick: () => openUrl(u) }, l + ' ↗'))));
  col.append(src);
  const also = f.seeAlso.map(fiche).filter(Boolean);
  col.append(el('div', { class: 'caption', style: 'padding-left:4px' }, 'Vérifié le ' + DROITS_VERIFIE + (also.length ? ' · Voir aussi :' : '')));
  also.forEach(o => col.append(el('div', {}, el('button', { class: 'link', style: 'text-align:left', onclick: () => push(() => FicheScreen(o.id)) }, o.title + ' ›'))));
  return col;
}

// ---------- Mes documents (Documents.kt)
const DOCS = [
  { id: 'carte', title: 'Carte conducteur', field: 'Date de fin (4b)', how: 'Au recto, ligne 4b : la date de fin de validité de la carte.', renew: 'Renouvellement : vers 3 mois avant, au plus tard 15 jours ouvrables avant.', fiche: 'carte', scheme: 'carte' },
  { id: 'fco', title: 'Carte de qualification (FCO)', field: 'Date de fin (4b)', how: 'Recto, ligne 4b : fin de ta carte de qualification (FCO).', renew: 'FCO (35 h) à refaire avant cette date.', fiche: 'fco', scheme: 'carte' },
  { id: 'permis', title: 'Permis C / CE et visite médicale', field: 'Date de fin C / CE (col. 11)', how: 'Verso, colonne 11, lignes C et CE : fin de validité, donc de ta visite médicale. Code 95 (colonne 12) : fin de ta FCO.', renew: 'Visite chez un médecin agréé avant cette date, sinon ton permis C / CE n\'est plus valable.', fiche: 'permis', scheme: 'permis' },
];
const D_OK = 0, D_BIENTOT = 1, D_EXPIRE = 2, D_VIDE = 3;
const docDate = id => { const s = Store.str('doc_' + id, ''); return s ? parseDate(s) : null; };
const docState = (end, today) => !end ? D_VIDE : end < today ? D_EXPIRE : !(addMonths(end, -3) > today) ? D_BIENTOT : D_OK;
function docIn(end, today) { const days = Math.round((end - today) / 86400000); return days === 0 ? 'aujourd\'hui' : days === 1 ? 'demain' : days >= 28 ? 'dans ' + Math.floor((days + 15) / 30) + ' mois' : 'dans ' + days + ' jours'; }
function docLabel(end, today) { const s = docState(end, today); return s === D_VIDE ? 'Pas de date entrée' : s === D_EXPIRE ? 'Expirée le ' + shortDate(end) : s === D_BIENTOT ? 'À renouveler ' + docIn(end, today) + ' · ' + shortDate(end) : 'Valable jusqu\'au ' + shortDate(end); }
const docColors = s => s === D_OK ? ['--green', '--greenBg'] : s === D_BIENTOT ? ['--warn', '--warnBg2'] : s === D_EXPIRE ? ['--red', '--redBg'] : ['--muted', '--card2'];
function DocumentsScreen() {
  const today = dateOf(now()), col = el('div', { class: 'col' }); col.append(backHeader('Mes documents'), el('div', { class: 'small muted' }, 'Facultatif, sur ton téléphone. Les alertes s\'affichent dans la cloche 3 mois avant.'));
  col.append(el('div', { class: 'rows' }, ...DOCS.map(d => { const end = docDate(d.id), [fg, bg] = docColors(docState(end, today));
    return el('div', { class: 'rowi click', style: 'min-height:64px', onclick: () => push(() => DocScreen(d.id)) }, el('div', { class: 'grow col', style: 'gap:6px' }, el('div', { style: 'font-size:15px;font-weight:600' }, d.title),
      el('div', {}, el('span', { class: 'pill2', style: 'color:var(' + fg + ');background:var(' + bg + ')' }, docLabel(end, today)))), chev()); })));
  return col;
}
function docScheme(d, end) {
  const dt = end ? pad(end.getDate()) + '.' + pad(end.getMonth() + 1) + '.' + pad(end.getFullYear() % 100) : 'jj.mm.aa';
  const bar = (x, y, w) => `<rect x="${x}" y="${y - 4}" width="${w}" height="8" rx="4" fill="var(--line)"/>`;
  let s;
  if (d.scheme === 'carte') s = `<svg viewBox="0 0 320 190" width="100%" style="display:block;font-family:inherit"><rect x="1" y="1" width="318" height="188" rx="14" fill="var(--card2)" stroke="var(--border)"/>${bar(16, 22, 134)}<rect x="16" y="46" width="64" height="80" rx="8" fill="var(--line)"/>${bar(94, 52, 106)}${bar(94, 70, 86)}<text x="94" y="98" font-size="11" fill="var(--faint)">4a.</text>${bar(120, 94, 58)}<rect x="90" y="108" width="119" height="28" rx="6" fill="var(--warnBg)" stroke="var(--accent)" stroke-width="2"/><text x="98" y="127" font-size="13" font-weight="700" fill="var(--text)">4b. ${dt}</text><path d="M217 122l12-8v16z" fill="var(--accent)"/><line x1="221" y1="122" x2="245" y2="122" stroke="var(--accent)" stroke-width="3"/><text x="251" y="120" font-size="12" font-weight="700" fill="var(--accentText)">Date</text><text x="251" y="135" font-size="12" font-weight="700" fill="var(--accentText)">de fin</text>${bar(94, 156, 96)}${bar(16, 174, 176)}</svg>`;
  else {
    const rows = ['B', 'C1', 'C', 'C1E', 'CE'], rowH = (210 - 44 - 20) / 5; let r = '';
    rows.forEach((x, i) => { const y = 52 + rowH * i, cy = y + rowH / 2 + 4, strong = x === 'C' || x === 'CE';
      r += `<line x1="14" y1="${y}" x2="306" y2="${y}" stroke="var(--border)"/><text x="18" y="${cy}" font-size="12" ${strong ? 'font-weight="700" fill="var(--text)"' : 'fill="var(--muted)"'}>${x}</text>${bar(80, cy - 4, 48)}`;
      r += strong ? `<rect x="150" y="${y + 4}" width="78" height="${rowH - 8}" rx="6" fill="var(--warnBg)" stroke="var(--accent)" stroke-width="2"/><text x="156" y="${y + rowH / 2 + 5}" font-size="12" font-weight="700" fill="var(--text)">${dt}</text><text x="240" y="${cy}" font-size="11" fill="var(--muted)">95(...)</text>` : bar(154, cy - 4, 48); });
    s = `<svg viewBox="0 0 320 210" width="100%" style="display:block;font-family:inherit"><rect x="1" y="1" width="318" height="208" rx="14" fill="var(--card2)" stroke="var(--border)"/><text x="14" y="22" font-size="11" fill="var(--faint)">Verso</text><rect x="148" y="28" width="82" height="172" rx="6" fill="var(--warnBg)"/><text x="18" y="44" font-size="12" font-weight="700" fill="var(--muted)">9.</text><text x="80" y="44" font-size="12" font-weight="700" fill="var(--muted)">10.</text><text x="154" y="44" font-size="12" font-weight="700" fill="var(--accentText)">11.</text><text x="240" y="44" font-size="12" font-weight="700" fill="var(--muted)">12.</text>${r}</svg>`;
  }
  return el('div', { html: s, role: 'img', 'aria-label': d.scheme === 'carte' ? 'Schéma de la carte : la date de fin est à la ligne 4b' : 'Schéma du verso du permis : la date de fin est dans la colonne 11, lignes C et CE' });
}
function DocScreen(id) {
  const d = DOCS.find(x => x.id === id), col = el('div', { class: 'col' }); col.append(backHeader(d ? d.title.split(' et ')[0] : 'Mes documents')); if (!d) return col;
  const end = docDate(d.id), today = dateOf(now());
  col.append(el('div', { class: 'col', style: 'gap:12px;background:var(--card);border-radius:18px;padding:16px;border:2px dashed var(--accent)' }, docScheme(d, end), el('div', { class: 'small muted' }, d.how)));
  const di = el('input', { type: 'date', value: end ? iso(end) : '', 'aria-label': d.field, style: 'position:absolute;inset:0;opacity:0;width:100%' });
  di.addEventListener('change', () => { Store.set('doc_' + d.id, di.value || '', 's'); render(); });
  col.append(el('label', { class: 'row', style: 'position:relative;gap:10px;background:var(--card);border-radius:14px;box-shadow:inset 0 0 0 1px var(--border);padding:4px 16px;min-height:56px;cursor:pointer' },
    el('div', { class: 'grow', style: 'font-size:16px' }, d.field), el('div', { style: 'font-size:18px;font-weight:700;color:' + (end ? 'var(--text)' : 'var(--faint)') }, end ? shortDate(end) : 'jj/mm/aaaa'), di));
  if (end) { const st = docState(end, today); col.append(el('div', { class: 'small', style: 'font-weight:600;color:var(' + (st === D_EXPIRE ? '--red' : st === D_BIENTOT ? '--warn' : '--green') + ')' }, docLabel(end, today))); }
  col.append(el('div', { class: 'small muted' }, d.renew));
  const f = fiche(d.fiche); if (f) col.append(el('div', {}, el('button', { class: 'link', style: 'text-align:left', onclick: () => push(() => FicheScreen(f.id)) }, 'Voir la fiche « ' + f.title + ' » dans Mes droits ›')));
  if (end) col.append(el('button', { class: 'link danger', style: 'align-self:center;min-height:48px', onclick: () => confirmSheet('Effacer la date ?', 'Les alertes de ce document seront arrêtées.', 'Effacer', () => { Store.set('doc_' + d.id, '', 's'); render(); }) }, 'Effacer la date'));
  return col;
}

// ---------- Mes notes (Notes.kt)
const Notes = {
  all() { let a = []; try { a = JSON.parse(Store.str('notes', '[]')); } catch (e) {} return a.map(o => ({ id: o.id, title: o.title || '', addr: o.addr || '', phones: (o.phones || []).filter(p => p && p.trim()), text: o.text || '', pin: !!o.pin, upd: o.upd || 0 })).sort((a, b) => (b.pin - a.pin) || (b.upd - a.upd)); },
  get(id) { return this.all().find(n => n.id === id) || null; },
  write(l) { Store.set('notes', JSON.stringify(l), 's'); },
  save(n) { this.write([...this.all().filter(x => x.id !== n.id), n]); },
  del(id) { this.write(this.all().filter(x => x.id !== id)); },
  phones(n) { const seen = new Set(); return [...n.phones, ...(n.text.match(/(?:\+33\s?|0)[1-9](?:[\s.-]?\d{2}){4}/g) || [])].map(s => s.trim()).filter(s => { const k = s.replace(/\D/g, ''); if (!s || seen.has(k)) return false; seen.add(k); return true; }); },
  matches(n, q) { const k = normTxt(q.trim()); return !k || normTxt(n.title + ' ' + n.addr + ' ' + n.text + ' ' + n.phones.join(' ')).includes(k); },
};
/** Numéro avec espaces : 06 12 34 56 78, +33 6 12 34 56 78 (aussi pendant la frappe) ; le reste est laissé tel quel */
function fmtTel(s) {
  const t = (s || '').trim(), d = t.replace(/[\s.\-]/g, '');
  if (/^0\d{0,9}$/.test(d)) return d.replace(/(\d{2})(?=\d)/g, '$1 ');
  if (/^\+33\d{0,9}$/.test(d)) return ('+33 ' + (d.slice(3, 4) + ' ' + d.slice(4).replace(/(\d{2})(?=\d)/g, '$1 '))).trim();
  return t;
}
const callNum = num => { location.href = 'tel:' + num.replace(/[^\d+]/g, ''); };
function navigateTo(addr) {
  const q = encodeURIComponent(addr);
  sheet('Naviguer avec', addr, [{ label: 'Plans', kind: 'secondary', go: () => { location.href = 'https://maps.apple.com/?daddr=' + q; } },
    { label: 'Waze', kind: 'secondary', go: () => { location.href = 'https://waze.com/ul?q=' + q + '&navigate=yes'; } },
    { label: 'Google Maps', kind: 'secondary', go: () => { location.href = 'https://www.google.com/maps/dir/?api=1&destination=' + q; } }, { label: 'Annuler', kind: 'link' }]);
}
const noteAction = (label, action, go) => el('div', { class: 'row', style: 'gap:8px' }, el('div', { class: 'grow small', style: 'overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical' }, label), el('button', { class: 'link', onclick: e => { e.stopPropagation(); go(); } }, action));
function NotesScreen() {
  const col = el('div', { class: 'col' }); col.append(backHeader('Mes notes'), el('button', { class: 'dashed', onclick: () => { state.nedit = null; push(() => NoteEdit(null)); } }, '+ Nouvelle note'));
  const notes = Notes.all(), results = el('div', { class: 'col', style: 'gap:8px' });
  const card = n => { const c = el('div', { class: 'card', style: 'padding:14px;gap:4px;cursor:pointer', 'aria-label': 'Note ' + n.title + ', modifier', onclick: () => { state.nedit = null; push(() => NoteEdit(n.id)); } },
    el('div', { style: 'font-size:15px;font-weight:700' }, (n.pin ? '📌 ' : '') + (n.title || 'Sans titre')));
    if (n.addr) c.append(noteAction('📍 ' + n.addr, 'Naviguer ›', () => navigateTo(n.addr)));
    Notes.phones(n).forEach(num => c.append(noteAction('📞 ' + fmtTel(num), 'Appeler ›', () => callNum(num))));
    if (n.text) c.append(el('div', { class: 'caption', style: 'color:var(--muted);overflow:hidden;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;white-space:pre-line' }, n.text));
    return c; };
  const fill = q => { results.replaceChildren(); const shown = notes.filter(n => Notes.matches(n, q));
    if (!shown.length) results.append(el('div', { class: 'small muted' }, notes.length ? 'Aucune note pour « ' + q.trim() + ' ».' : 'Adresses, quais, numéros, procédures de déchargement… tout ce que tu veux retrouver la prochaine fois.'));
    shown.forEach(n => results.append(card(n))); };
  if (notes.length) col.append(searchBox('Rechercher : Rexel, quai…', state.notesQ || '', q => { state.notesQ = q; fill(q); }));
  col.append(results); fill(state.notesQ || '');
  col.append(el('div', { class: 'caption' }, '« Appeler › » ouvre ton téléphone, « Naviguer › » ton GPS. Tes notes sont comprises dans la sauvegarde.'));
  return col;
}
function NoteEdit(id) {
  const old = id ? Notes.get(id) : null;
  // Brouillon gardé dans le téléphone : il survit à un changement de page, à Plans / Téléphone et à la fermeture de l'appli
  if (!state.nedit) { try { const dr = JSON.parse(Store.str('noteDraft', 'null')); if (dr && dr.key === (id || 'new')) state.nedit = dr; } catch (e) {} }
  const n = state.nedit && state.nedit.key === (id || 'new') ? state.nedit : (state.nedit = { key: id || 'new', title: old ? old.title : '', addr: old ? old.addr : '', phones: old && old.phones.length ? [...old.phones] : [''], text: old ? old.text : '', pin: old ? old.pin : false });
  const col = el('div', { class: 'col' }); col.append(backHeader(old ? 'Note' : 'Nouvelle note'));
  const keepDraft = () => Store.set('noteDraft', JSON.stringify(n), 's'); col.addEventListener('input', keepDraft); col.addEventListener('change', keepDraft);
  const inp = (k, ph, type) => { const i = el('input', { class: 'in', value: n[k], placeholder: ph, type: type || 'text' }); i.addEventListener('input', () => n[k] = i.value); return i; };
  const withAct = (input, label, go) => el('div', { class: 'row', style: 'gap:8px' }, el('div', { class: 'grow' }, input), el('button', { class: 'link', onclick: go }, label));
  col.append(el('label', { class: 'f' }, 'Titre', inp('title', 'Ex. Rexel Melun')));
  col.append(el('div', { class: 'f' }, 'Adresse (facultatif)', withAct(inp('addr', 'Ex. 12 rue de l\'Industrie 77000 Melun'), 'Naviguer ›', () => { if (n.addr.trim()) navigateTo(n.addr.trim()); })));
  n.phones.forEach((p, i) => { const pi = el('input', { class: 'in', type: 'tel', value: fmtTel(p), placeholder: '06 12 34 56 78' });
    // Espaces ajoutés pendant la frappe (seulement quand on écrit à la fin, pour ne pas déplacer le curseur)
    pi.addEventListener('input', () => { if (pi.selectionStart === pi.value.length) { const f = fmtTel(pi.value); if (f !== pi.value.trim()) pi.value = f; } n.phones[i] = pi.value; });
    pi.addEventListener('blur', () => { pi.value = fmtTel(pi.value); n.phones[i] = pi.value; });
    const del = n.phones.length > 1 || p.trim() ? el('button', { class: 'icon-btn', 'aria-label': 'Retirer ce numéro', style: 'color:var(--muted);font-size:18px;width:36px', onclick: () => { if (n.phones.length > 1) n.phones.splice(i, 1); else n.phones[0] = ''; keepDraft(); render(); } }, '✕') : null;
    col.append(el('div', { class: 'f' }, i === 0 ? 'Téléphone (facultatif)' : 'Téléphone', el('div', { class: 'row', style: 'gap:4px' }, el('div', { class: 'grow' }, pi),
      el('button', { class: 'link', style: 'padding:0 4px', onclick: () => { if (n.phones[i].trim()) callNum(n.phones[i]); } }, 'Appeler ›'), del))); });
  col.append(el('div', {}, el('button', { class: 'link', onclick: () => { n.phones.push(''); keepDraft(); render(); } }, '+ Ajouter un numéro')));
  const ta = el('textarea', { class: 'in', rows: 6, placeholder: 'Quai, code portail, procédure de déchargement…', style: 'resize:vertical;min-height:140px;font:inherit' }); ta.value = n.text; ta.addEventListener('input', () => n.text = ta.value);
  col.append(el('label', { class: 'f' }, 'Note', ta));
  // Ui.switchRow, comme Android (interrupteur, plus une case du navigateur)
  col.append(el('div', { class: 'card', style: 'padding:4px 16px' }, typeof F12 === 'object' ? F12.switchRow('Épingler en haut', '', n.pin, () => { n.pin = !n.pin; keepDraft(); render(); })
    : (() => { const cb = el('input', { type: 'checkbox' }); cb.checked = n.pin; cb.addEventListener('change', () => n.pin = cb.checked); return el('label', { class: 'row', style: 'gap:10px;min-height:48px;font-size:16px' }, el('span', { class: 'grow' }, 'Épingler en haut'), cb); })()));
  col.append(el('button', { class: 'btn primary', onclick: () => {
    const nums = n.phones.map(s => fmtTel(s)).filter(Boolean);
    if (n.title.trim() || n.addr.trim() || n.text.trim() || nums.length) Notes.save({ id: old ? old.id : uuid(), title: n.title.trim(), addr: n.addr.trim(), phones: nums, text: n.text.trim(), pin: n.pin, upd: Date.now() });
    state.nedit = null; Store.del('noteDraft'); pop(); } }, 'Enregistrer'));
  if (old) col.append(el('button', { class: 'link danger', style: 'align-self:center;min-height:48px', onclick: () => confirmSheet('Supprimer cette note ?', 'Elle sera effacée de l\'appli.', 'Supprimer', () => { Notes.del(old.id); state.nedit = null; Store.del('noteDraft'); pop(); }) }, 'Supprimer la note'));
  return col;
}

// ---------- Nom (pour la signature et le relevé)
const fullName = () => [Store.str('prenom', '').trim(), Store.str('nom', '').trim()].filter(Boolean).join(' ');
function askName(then) {
  const bg = el('div', { class: 'sheet-bg' }), close = () => bg.remove();
  const p = el('input', { class: 'in', value: Store.str('prenom', ''), placeholder: 'Prénom', autocomplete: 'given-name' }), nm = el('input', { class: 'in', value: Store.str('nom', ''), placeholder: 'Nom', autocomplete: 'family-name' });
  const s = el('div', { class: 'sheet' }, el('h2', {}, 'Ton nom'), el('div', { class: 'muted' }, 'Il signe ta réclamation et s\'affiche sur le relevé.'), p, nm,
    el('button', { class: 'btn primary', onclick: () => { if (!p.value.trim() && !nm.value.trim()) return toast('Écris ton nom'); Store.set('prenom', p.value.trim(), 's'); Store.set('nom', nm.value.trim(), 's'); Store.set('name', [p.value.trim(), nm.value.trim()].filter(Boolean).join(' '), 's'); close(); then && then(); } }, 'Enregistrer'),
    el('button', { class: 'btn link', onclick: close }, 'Annuler'));
  bg.addEventListener('click', e => { if (e.target === bg) close(); }); bg.append(s); document.body.append(bg);
}

// ---------- Réclamation (Reclam / ReclamationScreen)
const claimsAll = () => { try { return JSON.parse(Store.str('claims', '[]')).sort((a, b) => (b.date || '').localeCompare(a.date || '')); } catch (e) { return []; } };
const claimSave = c => Store.set('claims', JSON.stringify([...claimsAll().filter(x => x.id !== c.id), c]), 's');
const claimDel = id => Store.set('claims', JSON.stringify(claimsAll().filter(x => x.id !== id)), 's');
function agencyMail(ag) { const a = agencyList().find(x => x.name === ag); if (a && a.mail) return a.mail; const m = [...Store.missions()].reverse().find(x => x.agence === ag && x.agenceMail); return m ? m.agenceMail : ''; }
function claimDraft(y, mo, ag) {
  const pt = V.pointe(y, mo, ag), f = V.fiche(y, mo, ag) || {}, lines = [], short = []; let cents = 0;
  const heures = l => l === 'Normales' ? 'heures normales' : l === 'Nuit' ? 'heures de nuit' : 'heures ' + l.toLowerCase();
  V.HOUR_KEYS.forEach(([k, l]) => { if (!(k in f)) return; const paid = f[k], done = pt[k], d = done - paid;
    if (d > V.TOL) { lines.push('• ' + heures(l) + ' : ' + V.fmt(paid) + ' h payées pour ' + V.fmt(done) + ' h faites (−' + V.fmt(d) + ' h)'); short.push(V.fmt(d) + ' h ' + l.toLowerCase()); } });
  if ('jours' in f && f.jours < pt.jours) { const d = pt.jours - f.jours; lines.push('• jours travaillés : ' + f.jours + ' payés pour ' + pt.jours + ' faits (−' + d + ')'); short.push(d + ' j'); }
  const fp = V.fichePaniers(f);
  Object.keys(fp).forEach(l => { const paid = fp[l], due = V.due(pt, l); if (due > paid) { const c = (due - paid) * V.unit(pt, l); cents += c; const nom = l === V.REPAS ? 'indemnités repas' : l.toLowerCase();
    lines.push('• ' + nom + ' : ' + paid + ' payées pour ' + due + ' dues (−' + (due - paid) + ', soit ' + Paniers.euros(c) + ')'); short.push((due - paid) + ' ' + nom);
    if (l === V.REPAS) monthDays(y, mo).filter(x => x.agence === ag).forEach(md => { const ok = Paniers.compute(md.day).filter(p => p.state === Paniers.OK).map(p => p.label);
      const r = [ok.includes(V.MIDI) ? 'midi' : null, ok.includes(V.SOIR) ? 'soir' : null].filter(Boolean); if (!r.length) return;
      const dd = parseDate(md.day.date); lines.push('    ' + JC[dd.getDay()] + '. ' + dd.getDate() + ' : ' + hm(md.day.start) + ' → ' + (md.day.end != null ? hm(md.day.end) : '…') + ' · ' + r.join(' + ')); }); } });
  const name = fullName(), month = monthLabel(y, mo).toLowerCase();
  const soc = [...new Set(monthDays(y, mo).filter(x => x.agence === ag).map(x => (Store.mission(x.day.missionId) || {}).societe).filter(Boolean))];
  const sal = Store.missions().some(m => m.agence === ag && isSal(m)), suite = Store.missions().some(m => m.agence === ag && !mEnded(m));
  let body = 'Bonjour,\n\nAprès vérification de ma fiche de paie de ' + month + (soc.length && !sal ? ' (mission ' + soc.join(', ') + ')' : '');
  body += lines.length ? ', je constate les écarts suivants avec mes heures réelles :\n' + lines.join('\n') + '\n' : ', je souhaite vous signaler :\n\n';
  body += '\nVous trouverez mon relevé détaillé en pièce jointe. ' + (suite ? 'Merci de régulariser sur la prochaine paie.\n\n' : (sal ? 'Mon contrat étant terminé' : 'Ma mission étant terminée') + ', merci de me verser cette somme par virement dans les plus brefs délais.\n\n');
  body += 'Cordialement,\n' + (typeof signature === 'function' ? signature() : name);
  const summary = short.join(' + ') + (cents > 0 ? ' · ' + Paniers.euros(cents) : '');
  return { to: agencyMail(ag), subject: 'Réclamation paie ' + month + (name ? ' – ' + name : ''), body, summary, empty: !lines.length };
}
function askSent(y, mo, ag, summary) {
  const ask = () => { document.removeEventListener('visibilitychange', onVis);
    sheet('Réclamation envoyée ?', 'Si oui, elle est rangée dans ton Dossier pour suivre la régularisation.', [
      { label: 'Oui, envoyée', kind: 'primary', go: () => { claimSave({ id: uuid(), ym: V.ym(y, mo), agence: ag, date: iso(new Date()), summary: summary || 'réclamation', settled: false }); toast('Rangée dans le Dossier'); render(); } },
      { label: 'Pas encore', kind: 'link' }]); };
  const onVis = () => { if (document.visibilityState === 'visible') setTimeout(ask, 300); };
  document.addEventListener('visibilitychange', onVis);
  setTimeout(() => { if (document.visibilityState === 'visible') { document.removeEventListener('visibilitychange', onVis); ask(); } }, 4000);
}
function ReclamationScreen(y, mo, ag) {
  const key = V.ym(y, mo) + '|' + ag, base = claimDraft(y, mo, ag);
  const st = state.recl && state.recl.key === key ? state.recl : (state.recl = { key, to: base.to, subject: base.subject, body: base.body, attach: true });
  const col = el('div', { class: 'col', style: 'gap:10px' }); col.append(backHeader('Ma réclamation'));
  let form = col;
  if (base.empty) { col.append(el('div', { class: 'col', style: 'gap:4px;background:var(--greenBg);border-radius:14px;padding:12px 14px' }, el('div', { style: 'font-size:15px;font-weight:700;color:var(--green)' }, 'Aucun écart en ta défaveur'), el('div', { style: 'font-size:13px' }, 'Saisis ta fiche dans Vérifier : ce qui te manque s\'ajoute ici.')));
    form = el('div', { class: 'col', style: 'gap:10px' }); col.append(foldButton('▾ Écrire quand même', [form]), form); }
  const to = el('input', { class: 'in', type: 'email', value: st.to, placeholder: Store.salarie() ? 'paie@entreprise.fr' : 'paie@agence.fr', autocapitalize: 'off' }); to.addEventListener('input', () => st.to = to.value);
  const sub = el('textarea', { class: 'in', rows: 2, style: 'resize:none;font:inherit;height:auto;min-height:0' }); sub.value = st.subject; sub.addEventListener('input', () => st.subject = sub.value);
  const body = el('textarea', { class: 'in', rows: 12, style: 'resize:vertical;font:inherit;min-height:220px' }); body.value = st.body; body.addEventListener('input', () => st.body = body.value);
  form.append(el('label', { class: 'f' }, 'À', to), el('label', { class: 'f' }, 'Objet', sub), el('label', { class: 'f' }, 'Message', body));
  const cb = el('input', { type: 'checkbox' }); cb.checked = st.attach; cb.addEventListener('change', () => st.attach = cb.checked);
  form.append(el('label', { class: 'row', style: 'gap:10px;min-height:44px;font-size:15px' }, cb, 'Joindre le relevé PDF'));
  const phKeys = typeof Photos === 'object' && Photos.ofMonth ? Photos.ofMonth(y, mo, ag) : [];
  if (phKeys.length) { if (st.photos == null) st.photos = true; const cp = el('input', { type: 'checkbox' }); cp.checked = st.photos; cp.addEventListener('change', () => { st.photos = cp.checked; render(); });
    form.append(el('label', { class: 'row', style: 'gap:10px;min-height:44px;font-size:15px' }, cp, 'Joindre les photos des journées (' + phKeys.length + ')')); }
  if (!st.to.trim()) form.append(el('div', { class: 'caption', style: 'color:var(--accentText)' }, Store.salarie() ? 'Pas d\'adresse du service paie : ajoute-la dans Emploi ou écris-la ici.' : 'Pas d\'adresse : ajoute-la dans la mission ou écris-la ici.'));
  const signName = () => { const n = fullName(); if (n) { const sg = typeof signature === 'function' ? signature() : n; if (!st.body.includes(n)) st.body = st.body.trimEnd() + '\n' + sg; if (!st.subject.includes(n)) st.subject = st.subject.trimEnd() + ' – ' + n; } render(); };
  if (!fullName()) form.append(el('div', {}, el('button', { class: 'link', onclick: () => askName(signName) }, 'Ajoute ton nom pour signer')));
  const send = async () => {
    if (!fullName()) return askName(signName);
    const withPh = phKeys.length && st.photos;
    if (st.attach || withPh) {
      const files = (st.attach ? [new File([releveBytes(y, mo, ag)], releveName(y, mo, ag), { type: 'application/pdf' })] : []).concat(withPh ? await Photos.files(phKeys) : []);
      try { if (navigator.canShare && navigator.canShare({ files })) { await navigator.share({ files, title: st.subject, text: 'À : ' + st.to + '\nObjet : ' + st.subject + '\n\n' + st.body }); askSent(y, mo, ag, base.summary); return; } }
      catch (e) { if (e && e.name === 'AbortError') return; }
    }
    location.href = 'mailto:' + encodeURIComponent(st.to.trim()) + '?subject=' + encodeURIComponent(st.subject) + '&body=' + encodeURIComponent(st.body);
    askSent(y, mo, ag, base.summary);
  };
  form.append(el('button', { class: 'btn primary', onclick: send }, st.attach && phKeys.length && st.photos ? 'Envoyer avec le PDF et les photos…' : st.attach ? 'Envoyer avec le PDF…' : phKeys.length && st.photos ? 'Envoyer avec les photos…' : 'Envoyer par mail'));
  form.append(el('div', { class: 'caption' }, st.attach ? 'Avec le PDF : choisis Mail dans la liste, puis colle l\'adresse si elle n\'y est pas (elle est copiée en haut du message).' : 'S\'ouvre dans ton appli Mail, avec l\'adresse, l\'objet et le message.'));
  form.append(el('div', { class: 'row', style: 'gap:10px' },
    el('button', { class: 'btn secondary', style: 'flex:1', onclick: async () => { try { await navigator.clipboard.writeText(st.subject + '\n\n' + st.body); toast('Texte copié'); } catch (e) { toast('Copie impossible'); } } }, 'Copier'),
    el('button', { class: 'btn secondary', style: 'flex:1', onclick: async () => { try { await navigator.share({ title: st.subject, text: st.body }); askSent(y, mo, ag, base.summary); } catch (e) {} } }, 'Partager…')));
  col.append(el('button', { class: 'btn link', style: 'color:var(--muted)', onclick: () => { toast('Rien n\'est envoyé. Ta fiche reste enregistrée dans Vérifier.'); state.recl = null; pop(); } }, 'Plus tard'));
  return col;
}

// ---------- Relevé PDF (Releve.kt) : mêmes dessins pour l'aperçu et le PDF
const PW = 595, PH = 842, PM = 40;
const releveName = (y, mo, ag) => 'Releve_' + V.ym(y, mo) + '_' + (ag.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'agence') + '.pdf';
let _mctx = null;
function textW(s, size, bold) { if (!_mctx) _mctx = document.createElement('canvas').getContext('2d'); _mctx.font = (bold ? 'bold ' : '') + size + 'px Helvetica, Arial, sans-serif'; return _mctx.measureText(s).width; }
function releveOps(y, mo, ag) {
  const pages = []; let ops = null, py = 0;
  const C = { text: '#1B2433', muted: '#5A6578', line: '#E3E7EE', red: '#C62828', band: '#F1F3F6', foot: '#8A93A3' };
  const name = fullName(), title = 'Relevé d\'heures · ' + monthLabel(y, mo);
  const days = monthDays(y, mo).filter(x => x.agence === ag);
  const T = (s, x, yy, size, bold, color, right) => ops.push({ t: 'text', s: String(s), x: right ? x - textW(String(s), size, bold) : x, y: yy, size, bold: !!bold, color: color || C.text });
  const L = (x1, y1, x2, y2, color, w) => ops.push({ t: 'line', x1, y1, x2, y2, color: color || C.line, w: w || 0.7 });
  const R = (x, yy, w, h, color) => ops.push({ t: 'rect', x, y: yy, w, h, color });
  const footer = () => { const t = 'Établi d\'après mon pointage personnel. Barème paniers IDCC 16, avenant 81. Heures en décimal. Heures sup comptées par semaine.'; T(t, (PW - textW(t, 7.5)) / 2, PH - 24, 7.5, false, C.foot); };
  const newPage = () => { if (ops) footer(); ops = []; pages.push(ops); py = PM; T(title, PM, py + 14, 15, true); T(name, PM, py + 30, 9.5, false, C.muted); py += 52; };
  const need = h => { if (!ops || py + h > PH - 50) newPage(); };
  const cols = [PM, PM + 70, PM + 120, PM + 170, PM + 260, PM + 310, PM + 360], heads = ['Jour', 'Début', 'Fin', 'Pause', 'Heures', 'Nuit', 'Paniers'];
  const rowText = (vals, bold, color, redCol = -1) => vals.forEach((v, i) => { const red = i === redCol; if (i >= 3 && i <= 5) T(v, cols[i] + 40, py, 9, bold || red, red ? C.red : color, true); else T(v, cols[i], py, 9, bold || red, red ? C.red : color); });
  const fh = ms => V.fmt(V.hours(ms));
  const weekNo = isoWeek;
  newPage();
  if (!days.length) T('Aucune journée pointée pour cette agence ce mois-ci.', PM, py, 10);
  const bySoc = {}; [...days].sort((a, b) => a.day.start - b.day.start).forEach(x => { const s = ((Store.mission(x.day.missionId) || {}).societe || '').trim() || 'Sans société'; (bySoc[s] = bySoc[s] || []).push(x); });
  Object.entries(bySoc).forEach(([soc, sd]) => {
    need(90); R(PM, py - 12, PW - 2 * PM, 20, C.band); T(ag + ' · ' + soc, PM + 8, py + 2, 10.5, true); T(fh(sd.reduce((s, x) => s + x.worked, 0)) + ' h', PW - PM - 8, py + 2, 10.5, true, null, true); py += 26;
    const byW = {}; sd.forEach(x => { const k = iso(monday(x.date)); (byW[k] = byW[k] || []).push(x); });
    Object.keys(byW).sort().forEach(k => { const list = byW[k];
      need(50); T('Semaine ' + weekNo(parseDate(k)) + ' · ' + fh(list.reduce((s, x) => s + x.worked, 0)) + ' h', PM, py, 10, true); py += 14; rowText(heads, true, C.muted); py += 4;
      list.sort((a, b) => a.day.start - b.day.start).forEach(dh => { need(16); L(PM, py, PW - PM, py); py += 11; const d = dh.day;
        const pan = Paniers.compute(d).filter(p => p.state === Paniers.OK).map(p => p.label).join(', ');
        const over = d.end != null && workedMs(d) - limitHours(d) * HOUR > 0; const dd = dh.date;
        rowText([JC[dd.getDay()].replace(/^./, c => c.toUpperCase()) + '. ' + pad(dd.getDate()), hm(d.start), d.end != null ? hm(d.end) : 'en cours', dur(pausesMs(d, d.end ?? now())), fh(dh.worked) + (over ? ' *' : ''), dh.night > 0 ? fh(dh.night) : '—', pan || '—'], false, C.text, over ? 4 : -1); py += 4; });
      py += 12; });
    need(30); const np = sd.reduce((s, x) => s + Paniers.compute(x.day).filter(p => p.state === Paniers.OK).length, 0), nj = new Set(sd.map(x => iso(x.date))).size;
    T('Sous-total : ' + nj + ' jour' + (nj > 1 ? 's' : '') + ' · ' + fh(sd.reduce((s, x) => s + x.worked, 0)) + ' h · nuit ' + fh(sd.reduce((s, x) => s + x.night, 0)) + ' h · ' + np + ' panier' + (np > 1 ? 's' : ''), PM, py, 9, false, C.muted);
    const longs = sd.filter(x => x.day.end != null && workedMs(x.day) - limitHours(x.day) * HOUR > 0).length;
    if (longs) { py += 13; T('* ' + longs + ' journée' + (longs > 1 ? 's' : '') + ' au-delà de la limite de service (10 h avec travail entre 0 h et 5 h, 12 h sinon).', PM, py, 9, true, C.red); }
    py += 24; });
  const today = dateOf(now()), fer = []; for (let d = new Date(y, mo, 1); d.getMonth() === mo; d = addDays(d, 1)) { const f = ferieChome(d); if (f && f.paid && !(d > today) && (!f.agence || f.agence === ag)) fer.push([d, f]); }
  if (fer.length) { need(20 + fer.length * 13); T('Jours fériés chômés payés', PM, py, 10.5, true); py += 14; fer.forEach(([d, f]) => { T(shortDate(d) + ' · ' + Feries.name(d) + ' · ' + V.fmt(f.minutes / 60) + ' h', PM, py, 9); py += 13; }); py += 8; }
  const pt = V.pointe(y, mo, ag), weeksM = {}; days.forEach(x => { const k = iso(monday(x.date)); (weeksM[k] = weeksM[k] || []).push(x); });
  need(70 + Object.keys(weeksM).length * 15 + Object.keys(pt.paniers).length * 13);
  L(PM, py - 6, PW - PM, py - 6, C.text, 1.4); py += 8; T('Total du mois · ' + ag, PM, py, 10.5, true); py += 16;
  const tx = [PM, PM + 200, PM + 280, PM + 360, PW - PM];
  const totRow = (v, bold, color) => { T(v[0], tx[0], py, 9, bold, color); for (let i = 1; i <= 4; i++) T(v[i], tx[i], py, 9, bold, color, true); };
  totRow(['Semaine', 'Heures', 'Normales', '+25 %', '+50 %'], true, C.muted); py += 4;
  Object.keys(weeksM).sort().forEach(k => { const l = weeksM[k], s = f => l.reduce((a, x) => a + x[f], 0); L(PM, py, PW - PM, py); py += 11; totRow(['S' + weekNo(parseDate(k)), fh(s('worked')), fh(s('normal')), fh(s('s25')), fh(s('s50'))], false); py += 4; });
  L(PM, py, PW - PM, py); py += 12; totRow(['Total', fh(days.reduce((s, x) => s + x.worked, 0)), V.fmt(pt.normal), V.fmt(pt.s25), V.fmt(pt.s50)], true); py += 16;
  T(pt.jours + ' jour' + (pt.jours > 1 ? 's' : '') + ' · nuit ' + V.fmt(pt.nuit) + ' h', PM, py, 9); py += 13;
  let cents = 0; Object.entries(pt.paniers).forEach(([l, n]) => { const u = pt.prix[l] || 0; cents += n * u; T(l + ' : ' + n + ' × ' + Paniers.euros(u) + ' = ' + Paniers.euros(n * u), PM, py, 9); py += 13; });
  if (Object.keys(pt.paniers).length) { T('Paniers : ' + Paniers.euros(cents), PM, py, 9, true); py += 18; }
  const f = V.fiche(y, mo, ag);
  if (f) {
    const ecart = (d, h) => Math.abs(d) <= (h ? V.TOL : 0) ? 'OK' : h ? (d > 0 ? '+' : '−') + V.fmt(Math.abs(d)) : (d > 0 ? '+' : '−') + Math.abs(Math.round(d));
    const rows = []; V.HOUR_KEYS.forEach(([k, l]) => { if (k in f) rows.push([l, V.fmt(f[k]), V.fmt(pt[k]), ecart(f[k] - pt[k], true)]); });
    if ('jours' in f) rows.push(['Jours', String(f.jours), String(pt.jours), ecart(f.jours - pt.jours, false)]);
    const fp = V.fichePaniers(f); Object.keys(fp).forEach(l => { const d = fp[l] - V.due(pt, l); rows.push([l, String(fp[l]), String(V.due(pt, l)), ecart(d, false) + (d < 0 ? ' (' + Paniers.euros(-d * V.unit(pt, l)) + ')' : '')]); });
    need(30 + rows.length * 15); T('Comparaison avec la fiche de paie', PM, py, 10.5, true); py += 14;
    const cx = [PM, PM + 200, PM + 270, PM + 340]; ['', 'Fiche', 'Pointé', 'Écart'].forEach((t, i) => T(t, cx[i], py, 9, true, C.muted)); py += 4;
    rows.forEach(r => { L(PM, py, PW - PM, py); py += 11; r.forEach((t, i) => { const red = i === 3 && t.startsWith('−'); T(t, cx[i], py, 9, red, red ? '#C0392B' : C.text); }); py += 4; });
  }
  footer();
  return pages;
}
// PDF minimal (polices Helvetica, encodage WinAnsi)
function winAnsi(s) {
  const map = { '€': 0x80, '‚': 0x82, '„': 0x84, '…': 0x85, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95, '–': 0x96, '—': 0x97, '−': 0x2D, '→': null, '\u00a0': 0x20, '\u202f': 0x20 };
  let out = ''; for (const ch of s) { if (ch === '→') { out += '->'; continue; } const c = ch.codePointAt(0); const m = map[ch]; const b = m != null ? m : c < 256 ? c : 0x3F;
    const e = String.fromCharCode(b); out += e === '(' || e === ')' || e === '\\' ? '\\' + e : e; } return out;
}
const rgb = h => [1, 3, 5].map(i => (parseInt(h.substr(i, 2), 16) / 255).toFixed(3)).join(' ');
function releveBytes(y, mo, ag) {
  const pages = releveOps(y, mo, ag), objs = [];
  const add = s => { objs.push(s); return objs.length; };
  add('<< /Type /Catalog /Pages 2 0 R >>'); add(''); add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'); add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  const kids = [];
  pages.forEach(ops => {
    let c = '';
    ops.forEach(o => {
      if (o.t === 'rect') c += rgb(o.color) + ' rg ' + o.x.toFixed(2) + ' ' + (PH - o.y - o.h).toFixed(2) + ' ' + o.w.toFixed(2) + ' ' + o.h.toFixed(2) + ' re f\n';
      else if (o.t === 'line') c += rgb(o.color) + ' RG ' + o.w + ' w ' + o.x1.toFixed(2) + ' ' + (PH - o.y1).toFixed(2) + ' m ' + o.x2.toFixed(2) + ' ' + (PH - o.y2).toFixed(2) + ' l S\n';
      else c += 'BT /' + (o.bold ? 'F2' : 'F1') + ' ' + o.size + ' Tf ' + rgb(o.color) + ' rg ' + o.x.toFixed(2) + ' ' + (PH - o.y).toFixed(2) + ' Td (' + winAnsi(o.s) + ') Tj ET\n';
    });
    const cs = add('<< /Length ' + c.length + ' >>\nstream\n' + c + 'endstream');
    kids.push(add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + PW + ' ' + PH + '] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ' + cs + ' 0 R >>'));
  });
  objs[1] = '<< /Type /Pages /Kids [' + kids.map(k => k + ' 0 R').join(' ') + '] /Count ' + kids.length + ' >>';
  let out = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n'; const offs = [];
  objs.forEach((o, i) => { offs.push(out.length); out += (i + 1) + ' 0 obj\n' + o + '\nendobj\n'; });
  const xref = out.length; out += 'xref\n0 ' + (objs.length + 1) + '\n0000000000 65535 f \n' + offs.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('');
  out += 'trailer\n<< /Size ' + (objs.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF';
  const bytes = new Uint8Array(out.length); for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 255; return bytes;
}
function releveCanvas(ops, w) {
  const scale = w / PW, dpr = Math.max(2, window.devicePixelRatio || 1), cv = el('canvas', { style: 'width:100%;height:auto;aspect-ratio:' + PW + '/' + PH + ';display:block;background:#fff;border-radius:6px' });
  cv.width = Math.round(w * dpr); cv.height = Math.round(PH * scale * dpr); const g = cv.getContext('2d'); g.scale(scale * dpr, scale * dpr); g.fillStyle = '#fff'; g.fillRect(0, 0, PW, PH);
  ops.forEach(o => { if (o.t === 'rect') { g.fillStyle = o.color; g.fillRect(o.x, o.y, o.w, o.h); } else if (o.t === 'line') { g.strokeStyle = o.color; g.lineWidth = o.w; g.beginPath(); g.moveTo(o.x1, o.y1); g.lineTo(o.x2, o.y2); g.stroke(); }
    else { g.fillStyle = o.color; g.font = (o.bold ? 'bold ' : '') + o.size + 'px Helvetica, Arial, sans-serif'; g.fillText(o.s, o.x, o.y); } });
  return cv;
}
function ReleveScreen(y, mo, agIn) {
  const col = el('div', { class: 'col' }); col.append(backHeader('Relevé · ' + monthLabel(y, mo)));
  const ags = V.agencies(y, mo); if (!ags.length) { col.append(el('div', { class: 'muted' }, 'Aucune journée pointée ce mois-ci.')); return col; }
  const ag = ags.includes(state.rag) ? state.rag : ags.includes(agIn) ? agIn : ags[0]; state.rag = ag;
  if (ags.length > 1) { const seg = el('div', { class: 'seg' }); ags.forEach(a => seg.append(el('button', { class: a === ag ? 'on' : '', onclick: () => { state.rag = a; render(); } }, a))); col.append(seg); }
  const pages = releveOps(y, mo, ag), w = Math.min(window.innerWidth - 40, 560);
  const box = el('div', { class: 'col', style: 'gap:10px' }); pages.forEach(p => box.append(releveCanvas(p, w)));
  col.append(box);
  if (!fullName()) col.append(el('div', {}, el('button', { class: 'link', onclick: () => askName(() => render()) }, 'Ajoute ton nom pour qu\'il soit sur le relevé')));
  col.append(el('div', { class: 'caption' }, 'PDF A4 : détail par semaine et par société, total du mois, comparaison avec ta fiche.'));
  const file = () => new File([releveBytes(y, mo, ag)], releveName(y, mo, ag), { type: 'application/pdf' });
  col.append(el('button', { class: 'btn primary', onclick: async () => {
    if (!fullName()) return askName(() => render());
    const f = file();
    try { if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title: f.name }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    const a = el('a', { href: URL.createObjectURL(f), download: f.name }); document.body.append(a); a.click(); a.remove();
  } }, 'Partager le PDF'), el('div', { class: 'caption', style: 'text-align:center' }, 'Dans la liste : Mail, Messages, ou « Enregistrer dans Fichiers ».'));
  return col;
}

// ---------- Onglet Mon dossier (DossierHome)
function DossierHome() {
  const col = el('div', { class: 'col' }); col.append(appHeader(), el('h1', { class: 'title' }, 'Mon dossier'));
  const today = dateOf(now()), urgent = DOCS.map(d => [d, docDate(d.id)]).filter(x => x[1] && docState(x[1], today) !== D_OK).sort((a, b) => a[1] - b[1])[0];
  const docsRow = kv('Mes documents', null, 'Carte conducteur, FCO, permis C / CE : dates et rappels', () => push(DocumentsScreen));
  if (urgent) docsRow.insertBefore(urgent[1] < today ? el('span', { class: 'pill2', style: 'flex:none;color:var(--red);background:var(--redBg)' }, 'expiré') : el('span', { class: 'pill2', style: 'flex:none;color:var(--warn);background:var(--warnBg2)' }, '⚠ à renouveler'), docsRow.lastChild);
  const rows = [kv('Mes droits', null, 'Repos, pauses, heures sup, paniers, carte… avec les textes officiels', () => push(DroitsScreen)), docsRow];
  if (!Store.salarie()) { const n = agencyList().length; rows.push(kv('Mes agences', null, (n <= 1 ? n + ' agence' : n + ' agences') + ' · mails pour les réclamations', () => push(Agencies))); }
  col.append(el('div', { class: 'rows' }, ...rows));
  col.append(sect('Réclamations')); const claims = claimsAll();
  if (!claims.length) col.append(el('div', { class: 'rows' }, kv('Aucune réclamation', null, 'Depuis Vérifier, « Préparer ma réclamation » envoie un mail ' + (Store.salarie() ? 'au service paie' : 'à l\'agence') + '. Elle est ensuite suivie ici.')));
  else {
    const row = c => { const [yy, mm] = (c.ym || '').split('-').map(Number);
      return el('div', { class: 'rowi click', style: 'min-height:64px', onclick: () => claimMenu(c) }, el('div', { class: 'grow', style: 'min-width:0' }, el('div', { style: 'font-size:16px;font-weight:600' }, yy ? monthLabel(yy, mm - 1) : c.ym),
        el('div', { class: 'caption' }, c.agence + ' · envoyée le ' + (c.date ? shortDate(parseDate(c.date)) : '') + ' · ' + c.summary)),
        c.settled ? el('span', { class: 'pill2', style: 'flex:none;color:var(--green);background:var(--greenBg)' }, 'Réglée') : el('span', { class: 'pill2', style: 'flex:none;color:var(--muted);background:var(--card2)' }, 'Envoyée')); };
    const done = claims.filter(c => c.settled), open = claims.filter(c => !c.settled);
    if (done.length) { const l = el('div', { class: 'rows' }, ...done.map(row)); col.append(foldButton(done.length === 1 ? '▾ Voir la réclamation réglée' : '▾ Voir les ' + done.length + ' réclamations réglées', [l]), l); }
    if (open.length) col.append(el('div', { class: 'rows' }, ...open.map(row)));
    col.append(el('div', { class: 'caption' }, 'Touche une réclamation pour la régler, la renvoyer ou la supprimer.'));
  }
  col.append(sect('Relevés PDF'));
  const t = new Date(), months = []; for (let i = 0; i < 12; i++) { const d = new Date(t.getFullYear(), t.getMonth() - i, 1); if (V.agencies(d.getFullYear(), d.getMonth()).length) months.push([d.getFullYear(), d.getMonth()]); }
  if (!months.length) col.append(el('div', { class: 'small muted' }, 'Les relevés apparaissent dès que tu as pointé des journées.'));
  else { const rr = ([yy, mm]) => kv(monthLabel(yy, mm), null, V.agencies(yy, mm).join(' · '), () => { state.rag = null; push(() => ReleveScreen(yy, mm)); });
    const older = months.slice(2), list = older.length ? el('div', { class: 'rows' }, ...older.map(rr)) : null;
    if (list) col.append(foldButton(older.length === 1 ? '▾ Voir le mois d\'avant' : '▾ Voir les ' + older.length + ' mois d\'avant', [list]));
    col.append(el('div', { class: 'rows' }, ...months.slice(0, 2).map(rr))); if (list) col.append(list); }
  const ended = Store.missions().filter(m => !m.temp && mEnded(m));
  col.append(sect('Historique'), el('div', { class: 'rows' }, kv(Store.salarie() ? 'Anciens employeurs' : 'Missions terminées', String(ended.length), ended.length ? 'Journées, heures et détail de chaque mission' : 'Elles apparaîtront ici. Rien n\'est effacé.', () => push(MissionsHistory))));
  return col;
}
function claimMenu(c) {
  const [yy, mm] = (c.ym || '').split('-').map(Number);
  sheet(yy ? monthLabel(yy, mm - 1) : c.ym, c.agence + ' · ' + c.summary, [
    { label: c.settled ? 'Remettre « Envoyée »' : 'Marquer « Réglée »', kind: 'primary', go: () => { claimSave(Object.assign({}, c, { settled: !c.settled })); render(); } },
    { label: 'Renvoyer un mail', kind: 'secondary', go: () => { if (yy) { state.recl = null; push(() => ReclamationScreen(yy, mm - 1, c.agence)); } } },
    { label: 'Annuler la réclamation', kind: 'danger', go: () => confirmSheet('Annuler la réclamation ?', 'Retirée du suivi. Heures et fiche inchangées : tu peux la refaire depuis Vérifier.', 'Annuler la réclamation', () => { claimDel(c.id); render(); }) },
    { label: 'Fermer', kind: 'link' }]);
}

// ---------- Cloche : documents et réclamations sans réponse
const _alertesLot4 = alertesList;
alertesList = function (t = now()) {
  const out = _alertesLot4(t), today = dateOf(t);
  const open = claimsAll().filter(c => !c.settled);
  if (open.length) out.push({ urgent: false, title: open.length + ' réclamation' + (open.length > 1 ? 's' : '') + ' sans réponse', sub: [...new Set(open.map(c => c.agence))].join(', '), where: 'Dossier', go: () => { state.stack = []; state.tab = 3; render(); } });
  DOCS.forEach(d => { const end = docDate(d.id); if (!end) return; const s = docState(end, today);
    if (s === D_EXPIRE || s === D_BIENTOT) out.push({ urgent: s === D_EXPIRE, title: d.title, sub: docLabel(end, today), where: 'Documents', go: () => push(DocumentsScreen) }); });
  return out.sort((a, b) => (b.urgent ? 1 : 0) - (a.urgent ? 1 : 0));
};
