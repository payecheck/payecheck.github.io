/* PayeCheck web — lot 8 : règles des pauses, aide et contact, visite guidée, logos des agences, camions de l'accueil.
 * Repris du code Android (PausesRegles.kt, Aide.kt, Tuto.kt, Ui.avatar, Store.agencyLogo, Camions.kt). */

// ---------- Pauses du jour (PausesRegles.kt)
// Travail (Code des transports, L3312-2) : 30 min de 6 h à 9 h de travail, 45 min au-delà.
// Conduite (RSE, règlement 561/2006, art. 7) : 45 min d'un coup, ou 15 min au moins puis 30 min au moins.
// Seules les pauses d'au moins 15 min comptent. L'appli ne sait pas quand tu conduis : « Conduite ✓ » = bon format.
const PR = {
  MIN_PART: 15, T6: 30, T9: 45,
  valid(ms) { return ms >= this.MIN_PART * MIN; },
  /** 0 rien, 1 il faut une 2e pause de 30 min, 2 format respecté */
  conduite(durees) { let first = false; for (const ms of durees) { if (!this.valid(ms)) continue; if (ms >= 45 * MIN) return 2; if (first && ms >= 30 * MIN) return 2; first = true; } return first ? 1 : 0; },
  bilan(d, t = now()) {
    const worked = workedMs(d, t), cible = worked >= 9 * HOUR ? this.T9 : this.T6;
    const done = (d.pauses || []).filter(p => p.end != null).sort((a, b) => a.start - b.start).map(p => p.end - p.start);
    const total = done.filter(ms => this.valid(ms)).reduce((a, b) => a + b, 0), travailOk = total >= cible * MIN, c = this.conduite(done);
    const run = runningPause(d); let tA = null, cA = null;
    if (run) { if (!travailOk) tA = run.start + Math.max(this.MIN_PART * MIN, cible * MIN - total); if (c !== 2) cA = run.start + (c === 1 ? 30 : 45) * MIN; }
    return { total, cible, travailOk, conduite: c, tA, cA, enPause: !!run };
  },
  siReprise(d, t = now()) { const run = runningPause(d); if (!run) return this.bilan(d, t); return this.bilan(Object.assign({}, d, { pauses: d.pauses.map(p => p === run ? Object.assign({}, p, { end: t }) : p) }), t); },
  travailTexte(b) { return b.travailOk ? 'Travail ✓' : 'Travail : ' + b.cible + ' min'; },
  conduiteTexte(b) { return b.conduite === 2 ? 'Conduite ✓' : b.conduite === 1 ? 'Conduite : encore une pause de 30 min' : 'Conduite : 45 min ou 15 + 30'; }
};
function prSpan(parts) {
  const s = el('div', { style: 'font-size:14px;font-weight:700' });
  parts.forEach(([t, c], i) => { if (i) s.append(el('span', { style: 'color:var(--faint);font-weight:400' }, '  ·  ')); s.append(el('span', { style: 'color:' + c }, t)); });
  return s;
}
/** En service et détail du jour : « Pauses 0h30 » puis « Travail ✓ · Conduite : … » (PausesUi.ligne) */
function pausesLigne(d, t = now()) {
  const b = PR.bilan(d, t), worked = workedMs(d, t), all = b.travailOk && b.conduite === 2;
  const tc = b.travailOk ? 'var(--green)' : worked >= (b.cible === PR.T9 ? 525 : 345) * MIN ? 'var(--warn)' : 'var(--muted)';
  return el('div', { class: 'col', style: 'gap:4px;border-radius:12px;padding:9px 12px;text-align:left;background:' + (all ? 'var(--greenBg)' : 'var(--card2)') },
    el('div', { class: 'row', style: 'gap:8px' }, el('span', { style: 'display:inline-flex;color:' + (all ? 'var(--green)' : 'var(--muted)') }, icon('bed', 18)),
      el('div', { style: 'font-size:14px;font-weight:700;color:' + (all ? 'var(--green)' : 'var(--text)') }, 'Pauses ' + dur(b.total))),
    prSpan([[PR.travailTexte(b), tc], [PR.conduiteTexte(b), b.conduite === 2 ? 'var(--green)' : 'var(--muted)']]));
}
/** En pause : « Si tu restes jusqu'à : Travail ✓ 11:30 · Conduite ✓ 11:45 » (PausesUi.pendant) */
function pausesPendant(d, t = now()) {
  const run = runningPause(d); if (!run) return null;
  const b = PR.bilan(d, t), si = PR.siReprise(d, t); if (b.travailOk && b.conduite === 2) return null;
  const parts = [];
  if (!b.travailOk) parts.push(si.travailOk ? ['Travail ✓', 'var(--green)'] : ['Travail ✓ ' + hm(b.tA || t), 'var(--text)']);
  if (b.conduite !== 2) parts.push(si.conduite === 2 ? ['Conduite ✓', 'var(--green)'] : ['Conduite ✓ ' + hm(b.cA || t), 'var(--text)']);
  const waiting = parts.some(p => p[1] === 'var(--text)');
  const note = t - run.start < PR.MIN_PART * MIN ? 'Avant ' + hm(run.start + PR.MIN_PART * MIN) + ' (moins de 15 min), la pause ne compte pas.'
    : si.conduite !== 2 ? 'Si tu reprends maintenant : ' + PR.conduiteTexte(si) : null;
  return el('div', { class: 'col', style: 'gap:4px;border-radius:12px;padding:9px 12px;text-align:left;background:var(--card2)' },
    el('div', { class: 'row', style: 'gap:4px 8px;flex-wrap:wrap' }, waiting ? el('div', { class: 'muted', style: 'font-size:14px;flex:none' }, "Si tu restes jusqu'à :") : null, prSpan(parts)),
    note ? el('div', { class: 'caption' }, note) : null);
}

// ---------- Aide et contact (Aide.kt) : formulaire Google + questions fréquentes
const AIDE_FORM = 'https://docs.google.com/forms/d/e/1FAIpQLSeFLhZYqqnpmV4JsA9JVzFMn8dPar4KB5xfEFIgFZOgKUAsTw/viewform';
const aideUrl = type => AIDE_FORM + '?usp=pp_url&entry.2016446125=' + encodeURIComponent(type) + '&entry.1982476065=' + encodeURIComponent('web ' + WEB_VERSION)
  + '&entry.461643314=' + encodeURIComponent(Store.salarie() ? 'Salarié' : 'Intérimaire');
const WEB_VERSION = '15';
const FAQ_FICHE = { 'Pourquoi mes heures sup ne collent pas avec ma fiche ?': 'heures-sup', 'Pourquoi deux pauses, Travail et Conduite ?': 'pauses-travail', "C'est quoi l'amplitude ?": 'amplitude' };
// Mêmes questions qu'Android ; les réponses qui parlent de fonctions Android sont dites pour l'iPhone
const FAQ = [
  ['Mes données sont-elles envoyées quelque part ?', 'Non. Tout reste sur ton téléphone. Pour ne rien perdre, fais une sauvegarde (Réglages › Sauvegarde).'],
  ["J'ai oublié de pointer, je fais comment ?", 'Va dans Pointage › Heures, vue Semaine, touche le jour puis ajoute la journée oubliée. Pour une fin de service oubliée, change l\'heure de fin dans le détail du jour.'],
  ['Pourquoi mes heures sup ne collent pas avec ma fiche ?', "L'appli compte les heures sup par semaine et par agence, au-delà de 35 h. Une semaine à cheval sur deux mois, un accord d'entreprise ou une journée mal pointée peuvent donner un autre chiffre. Compare dans Vérifier ; si l'écart est en ta défaveur, prépare ta réclamation."],
  ['Je change de téléphone', 'Avant : Réglages › Sauvegarder, et garde le fichier (Fichiers, iCloud Drive, mail). Sur le nouveau téléphone : Réglages › Restaurer une sauvegarde. Le fichier marche aussi avec l\'appli Android.'],
  ['Pourquoi pas de rappels ni de notification ?', "Sur iPhone, une appli web ne peut pas programmer de rappels ni garder une notification pendant le service : c'est une limite d'Apple. L'appli Android, elle, les a."],
  ['Pourquoi deux pauses, Travail et Conduite ?', 'Deux règles différentes : une pause selon ton temps de travail (Code des transports) et une coupure selon ta conduite (RSE). L\'appli suit les deux.'],
  ["C'est quoi l'amplitude ?", 'Le temps entre ta prise de poste et ta fin de service, pauses comprises.'],
  ['Pourquoi un jour affiche « repos » ?', "C'est un jour que tu n'as pas coché comme travaillé dans ta mission. Pour le changer : Missions › ta mission › Modifier › Jours travaillés."],
  ['À quoi sert « Valider ce mois » ?', 'Quand ta fiche correspond à tes pointages, tu valides le mois : il est rangé dans « Mois validés ». Tu peux le rouvrir à tout moment pour corriger.'],
  ['Et la carte conducteur ?', "Pas besoin : tout marche sans. L'iPhone ne peut pas lire la carte ; la lecture de carte est dans l'appli Android, avec un lecteur USB."],
  ['Repas, repas unique ou indemnité spéciale : lequel choisir ?', 'Celui que ta société applique. Regarde le nom de la ligne panier sur ta fiche de paie et choisis le même dans ta mission.']];

function AideScreen() {
  const col = el('div', { class: 'col' }); col.append(backHeader('Aide et contact'));
  const sal = Store.salarie();
  const action = (ic, fg, bg, title, sub) => el('a', { class: 'rowi click', href: aideUrl(title), target: '_blank', rel: 'noopener', style: 'gap:12px;min-height:64px;padding:10px 14px;color:inherit;text-decoration:none' },
    el('span', { style: 'flex:0 0 36px;height:36px;border-radius:11px;display:flex;align-items:center;justify-content:center;font-size:17px;font-weight:700;color:' + fg + ';background:' + bg }, ic),
    el('div', { class: 'grow' }, el('div', { style: 'font-size:15.5px' }, title), el('div', { class: 'sub' }, sub)), el('span', { style: 'font-size:17px;color:var(--faint)' }, '↗'));
  col.append(el('div', { class: 'rows' },
    action('!', 'var(--red)', 'var(--redBg)', 'Signaler un bug', "Quelque chose ne marche pas ou s'affiche mal"),
    action('✦', 'var(--accentText)', 'var(--warnBg)', 'Proposer une idée', "Une fonction qui t'aiderait au quotidien"),
    action('?', 'var(--text)', 'var(--card2)', 'Poser une question', 'Sur l\'appli ou sur un calcul')),
    el('div', { class: 'caption' }, 'Ouvre un formulaire dans ton navigateur. La version de l\'appli et ton profil (' + (sal ? 'salarié' : 'intérimaire') + ') sont déjà remplis. Ton e-mail est facultatif, seulement si tu veux une réponse. Aucune donnée de paie n\'est envoyée.'),
    el('div', { class: 'section' }, 'Questions fréquentes'));
  col.append(el('div', { class: 'rows' }, ...FAQ.map(([q, a]) => {
    const f = FAQ_FICHE[q] && typeof fiche === 'function' ? fiche(FAQ_FICHE[q]) : null;
    const ans = el('div', { style: 'display:none;padding-top:6px' }, el('div', { class: 'muted', style: 'font-size:13.5px' }, a),
      f ? el('button', { class: 'link', onclick: e => { e.stopPropagation(); push(() => FicheScreen(f.id)); } }, 'Voir mes droits : ' + f.title.charAt(0).toLowerCase() + f.title.slice(1) + ' ›') : null);
    const arrow = el('span', { style: 'display:inline-flex;color:var(--faint);transition:transform .2s;transform:rotate(90deg)' }, icon('chev', 16));
    return el('div', { class: 'rowi click', style: 'display:block;padding:12px 14px;min-height:52px', onclick: () => { const o = ans.style.display === 'none'; ans.style.display = o ? 'block' : 'none'; arrow.style.transform = o ? 'rotate(-90deg)' : 'rotate(90deg)'; } },
      el('div', { class: 'row', style: 'gap:8px' }, el('div', { class: 'grow', style: 'font-size:16px' }, q), arrow), ans);
  })));
  return col;
}
/** Réglages › Aide : légende, visite, aide et contact */
function reglagesAide() {
  const row = (t, sub, go) => el('div', { class: 'rowi click', onclick: go }, el('div', { class: 'grow' }, el('div', { style: 'font-size:16px' }, t), el('div', { class: 'sub' }, sub)), el('span', { class: 'chev' }, '›'));
  return [el('div', { class: 'section' }, 'Aide'), el('div', { class: 'rows' },
    typeof Legende === 'function' ? row('Légende', 'Couleurs et symboles : heures, repos, paniers, documents', () => push(Legende)) : null,
    row("Revoir la visite de l'appli", '5 étapes pour découvrir les fonctions', () => Tuto.start()),
    row('Aide et contact', 'Signaler un bug, proposer une idée, questions fréquentes', () => push(AideScreen)))];
}

// ---------- Visite guidée en 5 étapes (Tuto.kt) : une seule fois après le premier lancement, puis Réglages › Aide
const Tuto = {
  step: -1,
  steps() {
    const sal = Store.salarie();
    return [
      [0, 0, () => [...document.querySelectorAll('#app .btn.primary')].find(b => /Début de service|Nouvelle mission/.test(b.textContent)) || document.querySelector('#app .card'), 'Pointe en 1 bouton', '« Début de service » en prenant ton poste. Pauses et fin sur la même carte.'],
      [0, 1, () => { const s = document.querySelector('#app .seg'); return s && s.nextElementSibling; }, 'Tes heures sup, calculées', 'Normales, +25 %, +50 %, paniers et fériés. « ? Légende » pour les couleurs.'],
      [0, 2, () => { const s = document.querySelector('#app .seg'); return s && s.nextElementSibling; }, 'Tu peux reprendre quand ?', 'Ton repos en direct : 11 h, réduit 9 h, fractionné 3 h + 9 h, hebdo.'],
      [0, 0, () => document.querySelectorAll('nav.bottom button')[2], 'Compare ta fiche de paie', "Recopie ta fiche : ce qui manque s'affiche en rouge."],
      [0, 0, () => document.querySelectorAll('nav.bottom button')[3], 'Réclame et garde tes preuves', 'Mail de réclamation prêt pour ' + (sal ? 'ton employeur' : 'ton agence') + ', relevé PDF, rappels pour ta carte, ta FCO et ton permis.']];
  },
  start() { this.step = 0; this.open(); },
  stop() { this.step = -1; Store.set('tutoDone', true, 'b'); state.stack = []; state.tab = 0; state.sub = 0; render(); },
  open() { const st = this.steps()[this.step]; state.stack = []; state.tab = st[0]; state.sub = st[1]; if (typeof HV === 'object') { HV.month = false; HV.woff = 0; } render(); window.scrollTo(0, 0); },
  /** Après chaque rendu : fond sombre avec un trou autour de l'élément montré, et la bulle */
  attach() {
    document.querySelector('.tuto')?.remove(); if (this.step < 0) return;
    const all = this.steps(), [, , find, title, text] = all[this.step], i = this.step, n = all.length;
    const ov = el('div', { class: 'tuto', style: 'position:fixed;inset:0;z-index:60' });
    const hole = el('div', { style: 'position:fixed;border-radius:14px;box-shadow:0 0 0 3px var(--accent),0 0 0 9999px rgba(3,8,18,.72);pointer-events:none;display:none' });
    const dots = el('div', { class: 'grow row', style: 'justify-content:center;gap:4px' }, ...all.map((_, k) => el('span', { style: 'height:7px;border-radius:4px;width:' + (k === i ? 18 : 7) + 'px;background:' + (k === i ? 'var(--accent)' : '#CCD6E4') })));
    const bubble = el('div', { style: 'position:fixed;left:18px;right:18px;max-width:524px;margin:0 auto;background:#F2F5FA;border-radius:18px;padding:14px 18px 12px;box-shadow:0 8px 24px rgba(0,0,0,.3)' },
      el('div', { style: 'font-size:12px;font-weight:700;color:#B26A00' }, (i + 1) + ' / ' + n),
      el('div', { style: 'font-size:17px;font-weight:700;color:#0F1B2D;padding:2px 0 4px' }, title),
      el('div', { style: 'font-size:14px;color:#33415A' }, text),
      el('div', { class: 'row', style: 'padding-top:12px;gap:6px' },
        el('button', { style: 'border:0;background:none;font:inherit;font-size:14px;font-weight:600;color:#56657D;min-height:40px;cursor:pointer', onclick: () => this.stop() }, 'Passer'), dots,
        el('button', { style: 'border:0;font:inherit;font-size:14px;font-weight:700;color:var(--onAccent);background:var(--accent);border-radius:12px;padding:9px 16px;cursor:pointer', onclick: () => { if (this.step + 1 >= n) this.stop(); else { this.step++; this.open(); } } }, i + 1 >= n ? 'Terminer' : 'Suivant')));
    ov.append(hole, bubble); document.body.append(ov);
    const place = () => {
      const t = find(); const H = window.innerHeight;
      if (!t) { hole.style.display = 'none'; ov.style.background = 'rgba(3,8,18,.72)'; bubble.style.top = ''; bubble.style.bottom = '24px'; return; }
      ov.style.background = 'none';
      if (t.closest('#app')) { const r0 = t.getBoundingClientRect(); if (r0.bottom > H - 80 || r0.top < 0) { window.scrollBy(0, r0.top - H / 3); } }
      const r = t.getBoundingClientRect(), p = 6;
      Object.assign(hole.style, { display: 'block', left: r.left - p + 'px', top: r.top - p + 'px', width: r.width + 2 * p + 'px', height: r.height + 2 * p + 'px' });
      if (r.top + r.height / 2 < H / 2) { bubble.style.top = r.bottom + p + 16 + 'px'; bubble.style.bottom = ''; } else { bubble.style.bottom = H - r.top + p + 16 + 'px'; bubble.style.top = ''; }
    };
    requestAnimationFrame(place);
  }
};
const _renderLot7 = render;
render = function () { _renderLot7(); Tuto.attach(); };

// ---------- Logo d'une agence (Ui.avatar, Store.agencyLogo) : rangé dans les données (part dans la sauvegarde, même clé qu'Android)
const logoKey = name => 'logo_' + name.trim().toLowerCase();
const agencyLogo = name => { const v = Store.str(logoKey(name), ''); return v ? 'data:image/png;base64,' + v.replace(/\s/g, '') : null; };
/** Logo réduit à 128 px (carré centré, PNG). null = retirer. */
async function setAgencyLogo(name, file) {
  if (!file) { Store.del(logoKey(name)); return true; }
  try {
    const img = await createImageBitmap(file), side = Math.min(img.width, img.height);
    const c = document.createElement('canvas'); c.width = c.height = 128;
    c.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 128, 128);
    Store.set(logoKey(name), c.toDataURL('image/png').split(',')[1], 's'); return true;
  } catch (e) { return false; }
}
/** Même couleur qu'Android pour une même agence (String.hashCode de Java) */
function javaHash(s) { let h = 0; for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0; return h; }
/** Rond d'une agence : son logo, sinon ses initiales sur une couleur douce */
function agencyAvatar(name, size, logo) {
  const src = logo !== undefined ? logo : agencyLogo(name);
  if (src) return el('img', { src, alt: 'Logo ' + name, style: 'width:' + size + 'px;height:' + size + 'px;border-radius:50%;object-fit:cover;flex:none;background:#fff;box-shadow:inset 0 0 0 1px var(--border)' });
  const w = name.trim().split(/\s+/).filter(Boolean), ini = (w.length >= 2 ? w[0][0] + w[1][0] : name.trim().slice(0, 2)).toUpperCase();
  const pal = [['--blueBg', '--blue'], ['--greenBg', '--green'], ['--violetBg', '--violet'], ['--card2', '--text']];
  const h = javaHash(name.trim().toLowerCase()), [bg, fg] = pal[((h % 4) + 4) % 4];
  return el('span', { 'aria-hidden': 'true', style: 'width:' + size + 'px;height:' + size + 'px;border-radius:50%;flex:none;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:' + Math.round(size * 0.36) + 'px;background:var(' + bg + ');color:var(' + fg + ')' }, ini);
}
/** En-tête de « Modifier l'agence » : rond, nom, Ajouter / Changer / Retirer le logo (AgencyDialog) */
function agencyLogoHead(old, nameInput, mailInput) {
  const st = state.alogo && state.alogo.key === (old || '') ? state.alogo : (state.alogo = { key: old || '', file: null, url: null, remove: false, name: null, mail: null });
  // Le choix du logo redessine l'écran : on garde ce qui est déjà tapé
  if (st.name != null) { nameInput.value = st.name; mailInput.value = st.mail; }
  const keep = () => { st.name = nameInput.value; st.mail = mailInput.value; };
  const cur = st.url || (st.remove ? null : old ? agencyLogo(old) : null), nm = nameInput.value.trim() || old || '';
  const pick = () => { const inp = el('input', { type: 'file', accept: 'image/*' }); inp.addEventListener('change', () => { const f = inp.files[0]; if (!f) return; keep(); st.file = f; st.url = URL.createObjectURL(f); st.remove = false; render(); }); inp.click(); };
  return el('div', { class: 'row', style: 'gap:12px' }, agencyAvatar(nm || '?', 56, cur),
    el('div', { class: 'grow col', style: 'gap:0' }, el('div', { style: 'font-size:17px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis' }, nm || 'Nouvelle agence'),
      el('div', {}, el('button', { class: 'link', style: 'padding:4px 0;min-height:36px', onclick: pick }, cur ? 'Changer le logo' : 'Ajouter un logo')),
      cur ? el('div', {}, el('button', { class: 'link', style: 'padding:4px 0;min-height:36px;color:var(--muted)', onclick: () => { keep(); st.file = null; st.url = null; st.remove = true; render(); } }, 'Retirer le logo')) : null));
}
/** À l'enregistrement de l'agence : range le logo choisi (et le suit si l'agence change de nom) */
async function agencyLogoSave(old, nm) {
  const st = state.alogo; state.alogo = null;
  if (old && old.toLowerCase() !== nm.toLowerCase()) { const v = Store.str(logoKey(old), ''); if (v) { Store.set(logoKey(nm), v, 's'); Store.del(logoKey(old)); } }
  if (!st) return;
  if (st.file) { if (!(await setAgencyLogo(nm, st.file))) toast('Impossible de lire cette image'); }
  else if (st.remove) Store.del(logoKey(nm));
}

// Safari avant 16 : pas de roundRect
if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h) { this.rect(x, y, w, h); };

// ---------- Accueil : la route en pointillés défile et un camion gris passe (Camions.kt)
function truckRoad() {
  const cv = el('canvas', { 'aria-hidden': 'true', style: 'display:block;width:calc(100% + 40px);margin:0 -20px;height:48px' });
  const widths = [96, 70, 100, 70, 72]; let idx = 0, t0 = performance.now();
  const draw = now => {
    if (!cv.isConnected) { if (performance.now() - t0 > 2000) return; requestAnimationFrame(draw); return; }
    const dpr = window.devicePixelRatio || 1, W = cv.clientWidth, H = 48;
    if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = H * dpr; }
    const g = cv.getContext('2d'), cs = getComputedStyle(document.documentElement), col = cs.getPropertyValue('--border').trim(), holeC = cs.getPropertyValue('--bg').trim();
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    const roadH = 4, dash = 32, top = H - roadH, el0 = now - t0;
    g.fillStyle = col;
    for (let x = -((el0 / 900) % 1) * dash * 2; x < W; x += dash * 2) { g.beginPath(); g.roundRect(x, top, dash, roadH, 2); g.fill(); }
    const cycle = Math.floor(el0 / 3000); idx = cycle % widths.length; const prog = (el0 % 3000) / 3000;
    const u = 1.15, w = widths[idx] * u, ox = -w + prog * (W + w), oy = top - 3 - 30 * u;
    g.save(); g.translate(ox, oy); g.scale(u, u); truckShape(g, idx, col, holeC); g.restore();
    requestAnimationFrame(draw);
  };
  requestAnimationFrame(draw);
  return cv;
}
function truckShape(g, i, col, holeC) {
  const box = (l, t, w, h, r = 1.5) => { g.fillStyle = col; g.beginPath(); g.roundRect(l, t, w, h, r); g.fill(); };
  const wheel = cx => { g.fillStyle = col; g.beginPath(); g.arc(cx, 24, 4.2, 0, 7); g.fill(); g.fillStyle = holeC; g.beginPath(); g.arc(cx, 24, 1.6, 0, 7); g.fill(); };
  const poly = (pts, c) => { g.fillStyle = c; g.beginPath(); pts.forEach(([x, y], k) => k ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); };
  const cab = x => { poly([[x, 4], [x + 11, 4], [x + 16, 11], [x + 16, 22], [x, 22]], col); poly([[x + 10, 6.5], [x + 11.5, 6.5], [x + 15, 11.5], [x + 10, 11.5]], holeC); };
  if (i === 0) { box(0, 2, 68, 17); box(4, 19, 76, 2, 0); cab(77); [14, 22, 30, 72, 88].forEach(wheel); }
  else if (i === 1) { box(0, 2, 48, 18); box(2, 20, 56, 2, 0); cab(51); [10, 18, 60].forEach(wheel); }
  else if (i === 2) { box(0, 3, 30, 16); box(29, 18, 7, 1.6, 0); wheel(8); wheel(22); box(36, 2, 42, 18); box(38, 20, 44, 2, 0); cab(81); [46, 54, 90].forEach(wheel); }
  else if (i === 3) { poly([[0, 6], [44, 6], [48, 20], [2, 20]], col); box(2, 20, 56, 2, 0); cab(51); [12, 21, 60].forEach(wheel); }
  else { g.fillStyle = col; g.beginPath(); g.moveTo(0, 8); g.quadraticCurveTo(0, 2, 8, 2); g.lineTo(48, 2); g.lineTo(48, 20); g.lineTo(2, 20); g.closePath(); g.fill();
    box(0, 14, 6, 7, 1); g.strokeStyle = holeC; g.lineWidth = 1; g.beginPath(); g.moveTo(10, 6); g.lineTo(44, 6); g.moveTo(10, 11); g.lineTo(44, 11); g.stroke();
    box(2, 20, 56, 2, 0); cab(51); [14, 23, 60].forEach(wheel); }
}
