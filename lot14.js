/* PayeCheck web — lot 14 : récapitulatif pour l'actualisation France Travail (Vérifier › mois). */

const FT = {
  // Affiché à partir du dernier jour du mois (pas avant)
  visible(y, mo, t = new Date()) { const last = new Date(y, mo + 1, 0); return dateOf(t) >= last; },
  dd: d => String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear(),
  key: (y, mo, ag) => 'ft_brut_' + y + '-' + String(mo + 1).padStart(2, '0') + '_' + ag.toLowerCase(),
  // Une ligne par employeur : l'agence d'intérim (salarié : la société)
  lines(y, mo) {
    const first = new Date(y, mo, 1), last = new Date(y, mo + 1, 0), ds = monthDays(y, mo), out = [];
    [...new Set(ds.map(x => x.agence))].forEach(ag => {
      const mine = ds.filter(x => x.agence === ag), worked = mine.reduce((s, x) => s + x.worked, 0);
      const ms = Store.missions().filter(m => !m.temp && (m.agence || '') === ag && covers12(m, first, last));
      let st = ms.length ? new Date(Math.min(...ms.map(m => +(parseDate(m.startDate) || first)))) : mine[0].date;
      let en = ms.length && ms.every(m => m.endDate) ? new Date(Math.max(...ms.map(m => +parseDate(m.endDate)))) : ms.length ? last : mine[mine.length - 1].date;
      if (st < first) st = first; if (en > last) en = last;
      out.push({ ag, st, en, worked });
    });
    return out;
  },
  copy: async (v, what) => { try { await navigator.clipboard.writeText(v); toast(what + ' copié'); } catch (e) { toast('Copie impossible'); } },
  card(y, mo) {
    const lines = FT.lines(y, mo); if (!lines.length) return null;
    const row = (label, value, copyVal, sub) => el('div', { class: 'row', style: 'gap:8px;min-height:44px' },
      el('div', { class: 'grow' }, el('div', { class: 'caption', style: 'color:var(--muted)' }, label), el('div', { style: 'font-size:16px;font-weight:600;font-variant-numeric:tabular-nums' }, value), sub ? el('div', { class: 'caption' }, sub) : null),
      copyVal ? el('button', { class: 'link', style: 'padding:0 4px', onclick: () => FT.copy(copyVal, label) }, 'Copier') : null);
    // Plusieurs employeurs : on en choisit un (boutons côte à côte, ou liste au-delà de 3)
    const cur = lines.find(l => l.ag === state.ftag) || lines[0];
    const pick = lines.length < 2 ? null : pickField12('Employeur', cur.ag, () => sheet('Choisir l\'employeur', null, [...lines.map(l => ({ label: l.ag, kind: l.ag === cur.ag ? 'primary' : 'secondary', go: () => { state.ftag = l.ag; render(); } })), { label: 'Annuler', kind: 'link' }]));
    const blocks = [cur].map((l, i) => {
      const h = Math.floor(l.worked / HOUR), k = FT.key(y, mo, l.ag), brut = Store.str(k, '');
      const inp = el('input', { class: 'in', type: 'text', inputmode: 'numeric', value: brut, placeholder: 'Ex. 2450', style: 'max-width:140px' });
      inp.addEventListener('input', () => { inp.value = inp.value.replace(/\D/g, ''); Store.set(k, inp.value, 's'); });
      return el('div', { class: 'col', style: 'gap:2px;' + (i ? 'border-top:1px solid var(--line);padding-top:8px' : '') },
        row('Nom de l\'employeur', l.ag, l.ag),
        row('Date de début', FT.dd(l.st), FT.dd(l.st)),
        row('Date de fin', FT.dd(l.en), FT.dd(l.en)),
        el('div', { class: 'row', style: 'gap:8px;min-height:44px' }, el('div', { class: 'grow' }, el('div', { class: 'caption', style: 'color:var(--muted)' }, 'Salaire brut (de ta fiche de paie, sans les centimes)'), el('div', { class: 'row', style: 'gap:6px' }, inp, el('span', { style: 'font-size:16px' }, '€'))),
          el('button', { class: 'link', style: 'padding:0 4px', onclick: () => Store.str(k, '') ? FT.copy(Store.str(k, ''), 'Salaire brut') : toast('Recopie d\'abord le brut de ta fiche') }, 'Copier')),
        row('Heures travaillées', h + ' h', String(h), 'Pointé : ' + dur(l.worked) + ' · sans les minutes'));
    });
    return el('div', { class: 'card', style: 'padding:14px;gap:8px' },
      el('div', { style: 'font-size:18px;font-weight:700' }, 'France Travail'),
      el('div', { class: 'caption', style: 'color:var(--muted)' }, lines.length > 1 ? lines.length + ' employeurs ce mois : une activité pour chacun, choisis l\'employeur.' : 'À recopier dans « Ajouter une activité ».'),
      pick, ...blocks,
      el('div', { class: 'caption' }, 'Dates limitées au mois, comme le demande France Travail. Vérifie les heures et le brut sur ta fiche de paie.'));
  }
};
/** Déroulant (Ui.pickerField avec valueColor accent et chevron bas) : libellé gris au-dessus, case arrondie, valeur orange */
function pickField12(label, value, onClick) {
  return el('div', { class: 'col', style: 'gap:4px' }, el('div', { style: 'font-size:13px;color:var(--muted)' }, label),
    el('button', { class: 'row', 'aria-label': label + ' : ' + value, onclick: onClick, style: 'gap:8px;height:46px;padding:0 12px;border-radius:12px;border:1px solid var(--border);background:var(--card2);font:inherit;cursor:pointer;text-align:left;width:100%' },
      el('span', { class: 'grow', style: 'font-size:16px;color:var(--accentText);white-space:nowrap;overflow:hidden;text-overflow:ellipsis' }, value),
      el('span', { style: 'color:var(--accentText);display:inline-flex', html: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>' })));
}
function covers12(m, first, last) { const s = parseDate(m.startDate), e = m.endDate ? parseDate(m.endDate) : null; return (!s || s <= last) && (!e || e >= first); }

// Sous le « Total du mois » de Vérifier › mois
(() => { const tc = Recap.totalCard;
  Recap.totalCard = function (y, mo) { const a = tc(y, mo), b = FT.visible(y, mo) ? FT.card(y, mo) : null; return b ? el('div', { class: 'col' }, a, b) : a; }; })();

// Cloche « À voir » : le récap est prêt, du dernier jour du mois jusqu'au 15 du mois suivant (fin de l'actualisation)
const _alertesLot13 = alertesList;
alertesList = function (t = now()) {
  const out = _alertesLot13(t), d = dateOf(t);
  const [y, mo] = d.getDate() === new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate() ? [d.getFullYear(), d.getMonth()] : d.getDate() <= 15 ? [new Date(d.getFullYear(), d.getMonth() - 1, 1).getFullYear(), new Date(d.getFullYear(), d.getMonth() - 1, 1).getMonth()] : [null];
  if (y != null && FT.lines(y, mo).length) out.push({ urgent: false, title: 'Actualisation France Travail : ton récap est prêt', sub: monthLabel(y, mo) + ' · employeur, dates, heures à recopier', where: 'Vérifier',
    go: () => { state.stack = []; state.tab = 2; state.vag = null; push(() => VerifyMonth(y, mo)); } });
  return out;
};
