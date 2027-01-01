/* PayeCheck web — lot 9 : démarrage rapide « Passer, je pointe tout de suite » (Onboarding.kt, Pointage.kt). */

/** « Compléter » : rattacher les journées déjà pointées, sinon créer la mission directement (Pointage.completeMission) */
function quickComplete() {
  if (SansM.pending().length) openSansMission();
  else { state.medit = null; push(() => MissionEdit('new')); }
}

/** Onglet Jour après « Passer, je pointe tout de suite » : en-tête « Sans mission », bouton direct, rappel orange */
function quickStartViews(col) {
  const sal = Store.salarie();
  col.append(el('div', { class: 'hlink' }, el('div', { class: 'ttl' }, sal ? 'Employeur à compléter' : 'Sans mission'),
    el('button', { style: 'color:var(--warn)', onclick: quickComplete }, 'Compléter')));
  if (typeof startCardX === 'function') startCardX(col, SansM.get(), dateOf(now()), addDays(dateOf(now()), 1));
  else col.append(el('div', { class: 'card', style: 'padding:20px;gap:12px' },
    el('div', { style: 'font-size:14px;color:var(--muted)' }, longDate(new Date())),
    el('div', { style: 'font-size:24px;font-weight:700' }, 'Commencer ma journée'),
    el('button', { class: 'btn primary', onclick: () => SansM.start() }, icon('hammers'), 'Début de service'),
    el('div', { class: 'caption', style: 'color:var(--faint)' }, 'Heure de l\'appui, modifiable dans la journée.')));
  if (!SansM.pending().length) col.append(el('div', { class: 'row', style: 'gap:10px;background:var(--warnBg2);border-radius:14px;padding:10px 10px 10px 14px;min-height:48px' },
    el('div', { class: 'grow', style: 'font-size:14px;font-weight:600;color:var(--warn)' }, sal ? '⚠ Complète ton employeur pour compter tes paniers' : '⚠ Complète ta mission pour compter tes paniers'),
    el('button', { class: 'link', style: 'padding:0 10px', onclick: quickComplete }, 'Compléter')));
}

/** Premier lancement, étape mission : « Passer, je pointe tout de suite » */
function quickStartLink(o) {
  const sal = o.profil === 'salarie';
  return [el('button', { class: 'link', style: 'align-self:center', onclick: () => {
      Store.set('prenom', o.prenom.trim(), 's'); Store.set('profil', o.profil, 's'); Store.set('quickStart', true, 'b'); Store.set('onboarded', true, 'b');
      state.ob = null; if (typeof Tuto === 'object' && !Store.bool('tutoDone')) Tuto.start(); else render();
    } }, 'Passer, je pointe tout de suite'),
    el('div', { class: 'caption', style: 'text-align:center;color:var(--muted)' }, sal ? 'Tu compléteras ton employeur après ta journée.' : 'Complète ta mission après ta journée. Tu pourras en ajouter d\'autres.')];
}
