/* PayeCheck web — lot 13 : « Installer l'appli » (écran + rappel dans la cloche).
   Propre à l'iPhone : sur Android l'appli est installée et sauvegardée toute seule. */

ICONS.share = '<path d="M12 3v12M8 7l4-4 4 4"/><path d="M6 11H5v10h14V11h-1"/>';
ICONS.plusbox = '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/>';

const Install = {
  standalone: () => navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches),
  ios: () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1),
};

// Rappel d'installation dans la cloche « À voir » (pas de bandeau ailleurs : toutes les alertes sont dans la cloche)
const _alertesLot12 = alertesList;
alertesList = function (t = now()) {
  const out = _alertesLot12(t);
  if (Install.ios() && !Install.standalone()) out.push({ urgent: false, title: 'Installe l\'appli sur l\'écran d\'accueil', sub: 'Sinon Safari peut effacer tes données', where: 'Comment', go: () => push(InstallScreen) });
  return out;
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
