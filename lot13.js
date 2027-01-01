/* PayeCheck web — lot 13 : « Installer l'appli » (écran + rappel) et rappel de sauvegarde visible dans l'onglet Jour.
   Propre à l'iPhone : sur Android l'appli est installée et sauvegardée toute seule. */

ICONS.share = '<path d="M12 3v12M8 7l4-4 4 4"/><path d="M6 11H5v10h14V11h-1"/>';
ICONS.plusbox = '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/>';

const Install = {
  standalone: () => navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches),
  ios: () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1),
  // Rappel : seulement sur iPhone, dans Safari (pas encore sur l'écran d'accueil) ; « ✕ » le cache 7 jours
  showBand() { if (Install.standalone() || !Install.ios()) return false; const l = Store.str('installLater', ''); return !l || Math.round((dateOf(now()) - parseDate(l)) / 864e5) >= 7; }
};

/** Bandeau orange de l'onglet Jour (même style que « Complète ta mission ») */
function warnBand12(text, link, go, close) {
  return el('div', { class: 'row', style: 'gap:6px;background:var(--warnBg2);border-radius:14px;padding:6px 4px 6px 14px;min-height:48px' },
    el('div', { class: 'grow', style: 'font-size:14px;font-weight:600;color:var(--warn)' }, text),
    el('button', { class: 'link', style: 'padding:0 8px;white-space:nowrap', onclick: go }, link),
    close ? el('button', { class: 'icon-btn', 'aria-label': 'Masquer', style: 'color:var(--warn)', onclick: close }, '✕') : null);
}

const _idleViews12 = idleViews;
idleViews = function (col) {
  if (Install.showBand()) col.append(warnBand12('⚠ Installe l\'appli pour ne pas perdre tes données', 'Comment ?', () => push(InstallScreen), () => { Store.set('installLater', iso(new Date()), 's'); render(); }));
  const n = typeof staleDays === 'function' ? staleDays(now()) : null;
  if (n) col.append(warnBand12('⚠ Pas de sauvegarde depuis ' + n + ' jours', 'Sauvegarder', saveFile));
  _idleViews12(col);
};

/** Réglages › Aide › Installer l'appli : les 4 gestes dans Safari */
function InstallScreen() {
  const col = el('div', { class: 'col' }); col.append(backHeader('Installer l\'appli'));
  if (Install.standalone()) col.append(el('div', { class: 'band green', style: 'font-size:14px;font-weight:600;border-radius:12px;padding:10px 12px' }, '✓ PayeCheck est installée sur ton écran d\'accueil.'));
  else col.append(el('div', { class: 'muted', style: 'font-size:14px' }, 'Mets PayeCheck sur l\'écran d\'accueil : elle s\'ouvre comme une vraie appli, en plein écran, même sans réseau.'));
  const step = (n, t, s, ic) => el('div', { class: 'row', style: 'gap:12px;min-height:56px;padding:6px 0' },
    el('span', { style: 'flex:0 0 26px;height:26px;border-radius:13px;background:var(--accent);color:var(--onAccent,#1B1B1B);display:flex;align-items:center;justify-content:center;font-size:14px;font-weight:900' }, String(n)),
    el('div', { class: 'grow' }, el('div', { style: 'font-size:16px;font-weight:600' }, t), el('div', { class: 'caption', style: 'color:var(--muted)' }, s)),
    ic ? el('span', { style: 'flex:0 0 36px;height:36px;border-radius:10px;background:var(--card2);color:var(--accentText);display:flex;align-items:center;justify-content:center' }, icon(ic, 22)) : null);
  col.append(el('div', { class: 'card', style: 'padding:8px 16px;gap:0' },
    step(1, 'Ouvre la page dans Safari', 'payecheck.github.io · l\'installation marche seulement avec Safari'),
    step(2, 'Touche le bouton Partager', 'Le carré avec une flèche, en bas de l\'écran (en haut sur iPad)', 'share'),
    step(3, 'Choisis « Sur l\'écran d\'accueil »', 'Descends dans la liste si tu ne le vois pas', 'plusbox'),
    step(4, 'Touche « Ajouter »', 'L\'icône PayeCheck apparaît avec tes autres applis')));
  col.append(el('div', { class: 'section' }, 'Pourquoi c\'est important'),
    el('div', { class: 'card', style: 'gap:6px' },
      el('div', { style: 'font-size:14px' }, 'Dans Safari, l\'iPhone peut effacer les données d\'un site que tu n\'as pas ouvert pendant 7 jours. Installée sur l\'écran d\'accueil, l\'appli garde tes données.'),
      el('div', { class: 'caption' }, 'Fais quand même une sauvegarde de temps en temps (Réglages › Sauvegarder) : c\'est elle qui te sauve si tu changes de téléphone.')));
  // L'iPhone ne partage pas les données entre Safari et l'appli installée : sauvegarder ici, restaurer là-bas
  if (!Install.standalone() && Store.days().length) col.append(el('div', { class: 'section' }, 'Tu as déjà pointé dans Safari ?'),
    el('div', { class: 'card' },
      el('div', { style: 'font-size:14px' }, 'L\'appli installée démarre vide : l\'iPhone ne partage pas les données entre Safari et l\'icône. Avant d\'installer, fais une sauvegarde. Puis, dans l\'appli installée, choisis « J\'ai déjà une sauvegarde PayeCheck ».'),
      el('button', { class: 'btn primary', onclick: saveFile }, 'Sauvegarder d\'abord')));
  return col;
}

// Ligne dans Réglages › Aide
const _reglagesAide12 = reglagesAide;
reglagesAide = function () {
  const out = _reglagesAide12(), rows = out[1];
  if (rows) rows.prepend(el('div', { class: 'rowi click', onclick: () => push(InstallScreen) },
    el('div', { class: 'grow' }, el('div', { style: 'font-size:16px' }, 'Installer l\'appli'), el('div', { class: 'sub' }, Install.standalone() ? 'Installée sur l\'écran d\'accueil ✓' : 'Sur l\'écran d\'accueil de l\'iPhone')),
    el('span', { class: 'chev' }, '›')));
  return out;
};
