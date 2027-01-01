/* PayeCheck web — lot 10 : onglet Jour comme Android (repos pas terminé, en service, en pause, repos fractionné, choix de la pause).
 * Repris du code Android (Pointage.kt : restBanner, restCard, startCard, startButton, serviceCard, pauseCard ; PauseChoice ; Amplitude.kt ; Service.kt). */

const LONG_MIN = 180; // pause de 3 h ou plus : 1re partie d'un repos fractionné 3 h + 9 h (Alarms.LONG_MIN)

// ---------- Repos en cours (Pointage.restBanner) : bandeau de la carte « Commencer ma journée »
function restBannerX() {
  const t = now(), rs = restsOf(t), open = [...rs].reverse().find(r => r.end == null); if (!open) return null;
  const ms = open.ms(t), lw = lastWeekly(rs, t), hebdoDu = lw && open.start + 24 * HOUR >= lw.end + 6 * 24 * HOUR;
  const reduits = reducedSinceWeekly(rs, t), k = open.kind(t);
  const legal = open.start + (open.crew || open.secondPart || reduits < RC.MAX_REDUITS ? RC.REDUIT : RC.NORMAL);
  const B = (text, fg, bg, waitUntil = 0, why = '') => ({ text, fg, bg, waitUntil, ms, why });
  if (ms >= RC.HEBDO) return B('Repos hebdo complet · ' + dur(ms), '--violet', '--violetBg');
  if (hebdoDu) { const a = open.start + RC.HEBDO; return B('⚠ Repos hebdo dû · reprise conseillée ' + longDate(new Date(a)).replace(/ \d{4}$/, '').toLowerCase() + ' à ' + hm(a), '--warn', '--warnBg2'); }
  if (ms >= RC.HEBDO_REDUIT) return B('Repos hebdo · ' + dur(ms) + ' / 45 h', '--violet', '--violetBg');
  if (t < legal) {
    const why = open.crew ? 'double équipage, 9 h' : open.secondPart ? 'repos fractionné 3 h + 9 h' : reduits >= RC.MAX_REDUITS ? '3 réduits déjà faits, 11 h' : 'réduit 9 h';
    return B('Repos ' + dur(ms) + ' · reprise à ' + hm(legal) + ' (' + why + ')', '--muted', '--card2', legal, why);
  }
  if (k === K.FRACTIONNE) return B('✓ Repos fractionné 3 h + 9 h complet', '--green', '--greenBg');
  if (k === K.NORMAL && open.crew && ms < RC.NORMAL) return B('✓ 9 h atteintes (double équipage)', '--green', '--greenBg');
  if (k === K.NORMAL) return B('✓ Repos complet · ' + dur(ms), '--green', '--greenBg');
  const n = RC.MAX_REDUITS - reduits - 1, s = n > 1 ? 's' : '';
  return B('Repos réduit · ' + dur(ms) + ' · ' + n + ' réduit' + s + ' restant' + s, '--blue', '--blueBg');
}

/** « Début de service » : gris tant que le repos légal n'est pas atteint, jamais bloqué (Pointage.startButton) */
function startButtonX(m, banner) {
  const t = now(), wait = banner ? banner.waitUntil : 0, grey = wait > t;
  const go = () => { if (m) Service.start(m); else SansM.start(); render(); };
  return el('button', { class: 'btn ' + (grey ? 'secondary' : 'primary'), style: grey ? 'color:var(--muted)' : '', 'aria-label': grey ? 'Début de service, repos pas terminé, reprise à ' + hm(wait) : null,
    onclick: () => {
      const b = restBannerX();
      if (b && b.waitUntil > now()) sheet('Repos pas terminé', 'Tu as ' + dur(b.ms) + ' de repos. Reprise possible à ' + hm(b.waitUntil) + ' (RSE).\n\nSi on te fait reprendre plus tôt, pointe quand même : c\'est ta preuve (noté dans Repos).',
        [{ label: 'Commencer quand même', kind: 'primary', go }, { label: 'Annuler', kind: 'link' }]);
      else go();
    } }, icon('hammers'), grey ? 'Début de service · dans ' + dur(wait - t) : 'Début de service');
}

/** Repos pas fini : le temps restant et le bouton gris, rien d'autre (Pointage.restCard) */
function restCardX(col, b, m, last) {
  const t = now();
  col.append(el('div', { class: 'card', style: 'padding:20px;gap:8px;align-items:center;text-align:center' },
    el('div', { style: 'font-size:13px;color:var(--muted)' }, longDate(new Date()) + ' · repos depuis ' + hm(t - b.ms)),
    el('div', { class: 'huge' }, dur(b.waitUntil - t)),
    el('div', { style: 'font-size:13px;color:var(--muted);padding-bottom:6px' }, 'avant de pouvoir reprendre · ' + hm(b.waitUntil) + ' (' + b.why + ')'),
    el('div', { style: 'align-self:stretch' }, m ? startButtonX(m, b) : el('button', { class: 'link', onclick: () => startButtonX(null, b).click() }, 'Pointer sans mission'))));
  if (last) col.append(el('button', { class: 'link', style: 'align-self:center', onclick: () => push(() => DayDetail(dateOf(last.start), last.n || 1)) }, 'Voir / modifier la dernière journée'));
  ticker = setInterval(render, 60000);
}

/** Repos fini : « Commencer ma journée », le bandeau de repos et le bouton (Pointage.startCard) */
function startCardX(col, m, today, tomorrow) {
  const banner = Store.lastFinished() ? restBannerX() : null;
  const sc = el('div', { class: 'card', style: 'padding:20px;gap:12px' },
    el('div', { style: 'font-size:14px;color:var(--muted)' }, longDate(new Date())),
    el('div', { style: 'font-size:24px;font-weight:700' }, 'Commencer ma journée'));
  if (banner) sc.append(el('div', { class: 'row', style: 'gap:8px;border-radius:12px;padding:9px 12px;background:var(' + banner.bg + ')' },
    el('span', { style: 'display:inline-flex;color:var(' + banner.fg + ')' }, icon('bed', 18)), el('div', { class: 'grow', style: 'font-size:14px;font-weight:600;color:var(' + banner.fg + ')' }, banner.text)));
  const bn = m && !m.temp ? (ferieBanner(m, today) || endBanner(m, today)) : null; if (bn) sc.append(bn);
  sc.append(startButtonX(m, banner));
  if (!banner) sc.append(el('div', { class: 'caption', style: 'color:var(--faint)' }, 'Heure de l\'appui, modifiable dans la journée.'));
  if (m && !m.temp) {
    const next = worksOn(m, tomorrow) ? null : Store.missions().find(x => x.id !== m.id && !x.temp && !x.closed && worksOn(x, tomorrow));
    const tSaved = Store.daysOn(iso(tomorrow))[0];
    if (next) sc.append(el('div', { class: 'caption', style: 'color:var(--muted)' }, 'Demain : ' + [(next.societe || next.agence) + (next.societe && !isSal(next) ? ' (' + next.agence + ')' : ''), next.startTime ? 'prise de poste ' + next.startTime : ''].filter(Boolean).join(' · ')));
    else if (covers(m, tomorrow) && !worksOn(m, tomorrow) && !(tSaved && tSaved.start > 0)) sc.append(el('div', { class: 'caption', style: 'color:var(--muted)' }, 'Demain : repos prévu dans ta mission.'));
  }
  col.append(sc);
  if (banner) ticker = setInterval(render, 60000);
}

// ---------- En service (Pointage.serviceCard)
/** Amplitude du jour (Amplitude.ligne) : fin à 13 h pour un repos de 11 h, 15 h avec un repos réduit */
function amplitudeLigne(d, t = now()) {
  const ms = d.start > 0 ? Math.max(0, (d.end ?? t) - d.start) : 0, lv = ms > 15 * HOUR ? 2 : ms > 13 * HOUR ? 1 : 0;
  const c = lv === 2 ? 'var(--red)' : lv === 1 ? 'var(--warn)' : 'var(--text)', bg = lv === 2 ? 'var(--redBg)' : lv === 1 ? 'var(--warnBg2)' : 'var(--card2)';
  const sub = lv === 0 ? '· fin à ' + hm(d.start + 13 * HOUR) + ' pour un repos de 11 h' : lv === 1 ? '· repos réduit (9 h) derrière' : '· plus de 15 h : repos trop court';
  return el('div', { class: 'col', style: 'gap:2px;border-radius:12px;padding:9px 12px;background:' + bg },
    el('div', { style: 'font-size:14px;color:' + c }, el('b', {}, 'Amplitude ' + dur(ms)), ' ' + sub),
    lv === 0 ? el('div', { class: 'caption', style: 'color:var(--faint)' }, '(' + hm(d.start + 15 * HOUR) + ' avec un repos réduit de 9 h)') : null);
}
function missionHeaderX(m) {
  const no = !m || m.temp;
  return el('div', { class: 'hlink' }, el('div', { class: 'ttl' }, no ? (Store.salarie() ? 'Employeur à compléter' : 'Sans mission') : isSal(m) ? [m.societe, m.contrat].filter(Boolean).join(' · ') : [m.agence, m.societe].filter(Boolean).join(' · ')),
    el('button', { style: no ? 'color:var(--warn)' : '', onclick: () => no ? (typeof quickComplete === 'function' ? quickComplete() : openSansMission()) : push(MissionPicker) }, no ? 'Compléter' : 'Changer'));
}
function serviceCardX(col, d) {
  const m = Store.mission(d.missionId), t = now(), worked = workedMs(d, t), limit = limitHours(d, t), left = limit * HOUR - worked;
  const night = limit === 10 ? ' (travail de nuit)' : '';
  const barC = left <= 0 ? 'var(--red)' : left < 30 * MIN ? 'var(--warnBar)' : 'var(--green)';
  const [lt, lc] = left <= 0 ? ['Limite de ' + limit + ' h atteinte', 'var(--red)'] : left < 30 * MIN ? ['⚠ Plus que ' + dur(left) + ' avant ' + limit + ' h' + night, 'var(--warn)'] : ['Limite du jour : reste ' + dur(left) + ' avant ' + limit + ' h' + night, 'var(--muted)'];
  const showPauses = (d.pauses || []).length || worked >= 4 * HOUR;
  col.append(missionHeaderX(m));
  col.append(el('div', { class: 'card', style: 'padding:20px;gap:12px' },
    el('div', { class: 'row', style: 'gap:12px' },
      el('div', { class: 'grow col', style: 'gap:4px' }, el('div', { style: 'font-size:13px;font-weight:600;color:var(--green)' }, '● En service depuis ' + hm(d.start)), el('div', { class: 'huge' }, dur(worked))),
      // Bouton pause rond : plus gros, contour jaune (bien visible en cabine)
      el('button', { 'aria-label': 'Pause', onclick: () => push(PauseScreenX), style: 'flex:0 0 84px;width:84px;height:84px;border-radius:42px;background:var(--warnBg);border:3px solid var(--accent);color:var(--accentText);display:flex;align-items:center;justify-content:center;cursor:pointer' }, icon('bed', 44))),
    el('div', { style: 'height:6px;border-radius:3px;background:var(--card2);overflow:hidden' }, el('div', { style: 'height:100%;border-radius:3px;background:' + barC + ';width:' + Math.min(100, worked / (limit * HOUR) * 100) + '%' })),
    el('div', { style: 'font-size:13px;color:' + lc }, lt),
    showPauses && typeof pausesLigne === 'function' ? pausesLigne(d, t) : null,
    amplitudeLigne(d, t)));
  col.append(paniersCard(d, false));
  col.append(el('button', { class: 'link', style: 'align-self:center', onclick: () => push(() => DayDetail(dateOf(d.start), d.n || 1)) }, 'Voir / corriger la journée'));
  col.append(el('button', { class: 'btn primary', onclick: () => endFlow() }, 'Fin de service'));
  ticker = setInterval(render, 30000);
}

// ---------- En pause (Pointage.pauseCard)
const PauseX = {
  change(f) { const d = Store.activeDay(); if (!d) return; const p = runningPause(d); if (!p) return; f(p); Store.saveDay(d); render(); },
  extend(min) { this.change(p => { p.planned += min; }); },
  /** La pause finit dans « min » minutes à partir de maintenant (Service.snoozePause) */
  snooze(min) { this.change(p => { p.planned = Math.floor((now() + min * MIN - p.start) / MIN) + 1; }); }
};
function pauseRing(frac) {
  const r = 105, c = 2 * Math.PI * r, f = Math.max(0, Math.min(1, frac));
  return '<svg viewBox="0 0 230 230" width="230" height="230" style="display:block"><circle cx="115" cy="115" r="' + r + '" fill="none" stroke="var(--card2)" stroke-width="14"/>'
    + '<circle cx="115" cy="115" r="' + r + '" fill="none" stroke="var(--accent)" stroke-width="14" stroke-linecap="round" stroke-dasharray="' + (c * f) + ' ' + c + '" transform="rotate(-90 115 115)"/></svg>';
}
function pauseCardX(col, d) {
  const pz = runningPause(d); if (!pz) return;
  const t = now(), endAt = pz.start + pz.planned * MIN, left = endAt - t, longPause = pz.planned >= LONG_MIN, done3h = t - pz.start >= RC.TRANCHE;
  let label, count, countC = 'var(--text)', sub = longPause ? 'reprise prévue ' + hm(endAt) : 'pause de ' + pz.planned + ' min · fin ' + hm(endAt), frac = (t - pz.start) / (pz.planned * MIN);
  if (longPause) { label = 'Repos fractionné depuis ' + hm(pz.start); count = dur(t - pz.start); if (left < 0) { countC = 'var(--red)'; sub = 'reprise prévue ' + hm(endAt) + ' · dépassée'; } frac = Math.min(1, frac); }
  else if (done3h) { label = 'Repos fractionné'; count = dur(t - pz.start); sub = 'depuis ' + hm(pz.start); frac = 1; }
  else if (left >= 0) { label = 'Reprise dans'; count = mmss(left); }
  else { label = 'Pause dépassée de'; count = mmss(-left); countC = 'var(--red)'; }
  col.append(el('div', { class: 'row', style: 'gap:8px' }, el('span', { class: 'pill2', style: 'color:var(--text);background:var(--card2)' }, longPause ? 'Repos fractionné' : 'En pause'),
    el('span', { style: 'font-size:13px;color:var(--muted)' }, longDate(dateOf(d.start)))));
  col.append(el('div', { style: 'position:relative;height:240px;display:flex;align-items:center;justify-content:center' },
    el('div', { html: pauseRing(frac) }),
    el('div', { style: 'position:absolute;display:flex;flex-direction:column;align-items:center;gap:4px;text-align:center;max-width:180px' },
      el('div', { style: 'font-size:14px;color:var(--muted)' }, label), el('div', { style: 'font-size:48px;font-weight:700;font-variant-numeric:tabular-nums;color:' + countC }, count), el('div', { style: 'font-size:14px;color:var(--muted)' }, sub))));
  if ((longPause || done3h) && done3h) col.append(el('div', { class: 'row', style: 'gap:8px;background:var(--greenBg);border-radius:12px;padding:10px 12px' },
    el('span', { style: 'display:inline-flex;color:var(--green)' }, icon('bed', 18)), el('div', { class: 'grow', style: 'font-size:14px;font-weight:600;color:var(--green)' }, '✓ Repos fractionné 3 h + 9 h : 3 h faites · il te reste 9 h ce soir')));
  if (!longPause && typeof pausesPendant === 'function') { const v = pausesPendant(d, t); if (v) col.append(v); }
  if (!longPause) col.append(el('button', { class: 'btn secondary', onclick: () => PauseX.extend(15) }, '+ 15 min'));
  col.append(el('button', { class: 'btn primary', onclick: () => { Service.endPause(); render(); } }, icon('hammers'), 'Reprendre maintenant'));
  if (longPause) {
    const z = new Date(endAt), v = String(z.getHours()).padStart(2, '0') + ':' + String(z.getMinutes()).padStart(2, '0');
    const inp = el('input', { type: 'time', value: v, 'aria-label': 'Heure de reprise', style: 'position:absolute;opacity:0;pointer-events:none;width:1px;height:1px' });
    inp.addEventListener('change', () => { if (!inp.value) return; const [h, mm] = inp.value.split(':').map(Number); const n = now(); let a = at(dateOf(n), h, mm); if (a <= n) a = at(addDays(dateOf(n), 1), h, mm); PauseX.snooze(Math.round((a - n) / MIN)); });
    col.append(el('div', { style: 'text-align:center;position:relative' }, inp, el('button', { class: 'link', onclick: () => { try { inp.showPicker(); } catch (e) { inp.focus(); inp.click(); } } }, 'Changer l\'heure de reprise')));
  }
  col.append(paniersCard(d, false));
  ticker = setInterval(render, 1000);
}

// ---------- Choix de la pause (PauseChoice) : ce que valide chaque formule, repos fractionné
function formuleValide(f) { return f === FORMULA.F30 ? 'Travail' : 'Travail · Conduite'; }
function apresPause(d, minutes) { const t = now(), fake = { start: t, end: t + minutes * MIN, planned: minutes }; return PR.bilan(Object.assign({}, d, { pauses: (d.pauses || []).concat([fake]) }), t + minutes * MIN); }
function defaultResume(t) { const x = t + RC.TRANCHE, s = 5 * MIN; return Math.ceil(x / s) * s; }
function PauseScreenX() {
  const col = el('div', { class: 'col', style: 'gap:14px' });
  col.append(backHeader('Pause'));
  const next = nextPauseMinutes(), d = Store.activeDay();
  if (next) {
    col.append(el('div', {}, el('span', { class: 'pill2', style: 'color:var(--green);background:var(--greenBg)' }, '✓ 1re pause faite')),
      el('div', { style: 'font-size:24px;font-weight:700' }, 'Pause 2 sur 2'),
      el('div', { class: 'card', style: 'text-align:center;gap:6px;background:var(--warnBg);box-shadow:inset 0 0 0 2px var(--accent);border-radius:18px' },
        el('div', { class: 'huge', style: 'color:var(--accentText);font-weight:900' }, next + ' min'), el('div', { style: 'font-size:14px;color:var(--warnText)' }, 'fin à ' + hm(now() + next * MIN))));
    if (d) { const b = apresPause(d, next), ok = b.travailOk && b.conduite === 2;
      col.append(el('div', { style: 'text-align:center;font-size:14px;font-weight:600;color:' + (ok ? 'var(--green)' : 'var(--muted)') }, 'Après cette pause : ' + PR.travailTexte(b) + ' · ' + PR.conduiteTexte(b))); }
    col.append(el('div', { style: 'text-align:center;font-size:13px;color:var(--muted)' }, 'Tout repart à zéro après cette pause.'),
      el('button', { class: 'btn primary', onclick: () => { Service.startPause(next, null); pop(); } }, 'Démarrer la pause'),
      el('button', { class: 'link', style: 'align-self:center', onclick: () => { Store.set('formula', 0, 'i'); Store.set('formulaStep', 0, 'i'); render(); } }, 'Changer de formule'));
    return col;
  }
  const FR = -1, sel = state.pauseSel ?? FORMULA.F45;
  col.append(el('div', { style: 'font-size:22px;font-weight:700' }, 'Choisis ta formule de pause'));
  [[FORMULA.F15_30, '15 + 30 min', '15 maintenant, 30 ensuite · ' + formuleValide(FORMULA.F15_30)], [FORMULA.F30_30, '30 + 30 min', '30 maintenant, 30 ensuite · ' + formuleValide(FORMULA.F30_30)],
    [FORMULA.F30, '30 min', 'en une seule fois · ' + formuleValide(FORMULA.F30)], [FORMULA.F45, '45 min', 'en une seule fois · ' + formuleValide(FORMULA.F45)],
    [FORMULA.F60, '1 h', 'en une seule fois · ' + formuleValide(FORMULA.F60)], [FR, 'Repos fractionné', '3 h ou plus · 1re partie du repos 3 h + 9 h']]
    .forEach(([f, tt, s]) => { const on = f === sel;
      col.append(el('div', { class: 'row', onclick: () => { state.pauseSel = f; render(); }, style: 'gap:12px;cursor:pointer;min-height:64px;padding:12px 16px;border-radius:18px;' + (on ? 'background:var(--warnBg);border:1px solid var(--warnBorder)' : 'background:var(--card2);border:1px solid var(--border)') },
        el('div', { class: 'grow' }, el('div', { style: 'font-size:20px;font-weight:900;color:' + (on ? 'var(--accentText)' : 'var(--text)') }, tt), el('div', { style: 'font-size:13px;color:var(--muted)' }, s)),
        on ? el('span', { style: 'color:var(--accentText);font-size:20px;font-weight:800' }, '✓') : null)); });
  if (sel === FR) {
    const t = now(); if (!state.resumeAt || state.resumeAt < t + RC.TRANCHE) state.resumeAt = defaultResume(t);
    const z = new Date(state.resumeAt), v = String(z.getHours()).padStart(2, '0') + ':' + String(z.getMinutes()).padStart(2, '0');
    const inp = el('input', { type: 'time', value: v, 'aria-label': 'Heure de reprise', style: 'position:absolute;opacity:0;pointer-events:none;width:1px;height:1px' });
    inp.addEventListener('change', () => { if (!inp.value) return; const [h, mm] = inp.value.split(':').map(Number); const n = now(); let a = at(dateOf(state.resumeAt), h, mm); if (a <= n) a = at(addDays(dateOf(state.resumeAt), 1), h, mm); state.resumeAt = a < n + RC.TRANCHE ? defaultResume(n) : a; render(); });
    col.append(el('div', { class: 'rows', style: 'position:relative' }, inp, el('div', { class: 'rowi click', onclick: () => { try { inp.showPicker(); } catch (e) { inp.focus(); inp.click(); } } },
      el('div', { class: 'grow', style: 'font-size:16px' }, 'Heure de reprise'), el('div', { class: 'muted' }, hm(state.resumeAt) + ' ›'))),
      el('button', { class: 'btn primary', onclick: () => { const min = Math.max(LONG_MIN, Math.round((state.resumeAt - now()) / MIN)); Service.startPause(min, null); state.pauseSel = null; state.resumeAt = null; pop(); } }, 'Démarrer le repos fractionné'));
    return col;
  }
  const first = formulaFirst(sel), two = sel === FORMULA.F15_30 || sel === FORMULA.F30_30;
  col.append(el('div', { style: 'text-align:center;font-size:14px;color:var(--muted)' }, (two ? 'Pause 1 sur 2 : ' : 'Pause : ') + first + ' min · fin à ' + hm(now() + first * MIN), el('br'), 'La plus longue est toujours la dernière'),
    el('button', { class: 'btn primary', onclick: () => { Service.startPause(first, sel); state.pauseSel = null; pop(); } }, 'Valider'));
  return col;
}
