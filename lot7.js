/* PayeCheck web — lot 7 : pointer sans mission (puis rattacher), photos (preuves) du jour.
 * Repris du code Android (SansMission.kt, Pointage.kt, Photos.kt, Reclamation.kt, Store.kt). */

// ---------- Sans mission (SansMission.kt) : on pointe tout de suite, on rattache plus tard
const SansM = {
  /** La mission « Sans mission » cachée (créée au premier besoin) */
  get() {
    let m = Store.mission(SANS_MISSION);
    if (!m) { m = Object.assign(newMission('Sans mission', '', false), { id: SANS_MISSION, workDays: 127, temp: true }); Store.saveMission(m); }
    return m;
  },
  start() { Service.start(this.get()); render(); },
  /** Journées pointées à rattacher, la plus ancienne d'abord (aussi celles d'une mission supprimée) */
  pending() {
    return Store.days().filter(d => { if (!(d.start > 0)) return false; const m = Store.mission(d.missionId); return d.missionId === SANS_MISSION || !m || m.temp; })
      .sort((a, b) => a.start - b.start);
  },
  attach(keys, missionId) {
    const map = Store.dayMap();
    this.pending().filter(d => keys.includes(dayKey(d))).forEach(d => { const x = map[dayKey(d)]; if (x) { x.missionId = missionId; Store.saveDay(x); } });
  },
  pendingAttach: null, selected: null, choice: null
};

/** Appelé après l'enregistrement d'une mission : range les journées choisies dans « + Nouvelle mission » */
function sansAfterSave(id) { const k = SansM.pendingAttach; if (!k) return false; SansM.pendingAttach = null; SansM.attach(k, id); toast('Journées rattachées'); return true; }

function openSansMission() { SansM.selected = null; push(SansMissionScreen); }

/** Ligne orange « ⚠ N journées sans mission · Compléter » (onglets Jour et Missions) */
function sansWarnLine() {
  const list = SansM.pending().filter(d => d.end != null); if (!list.length) return null;
  const sans = Store.salarie() ? 'sans employeur' : 'sans mission';
  const t = list.length === 1 ? '⚠ Journée du ' + ddMM(parseDate(list[0].date)) + ' ' + sans : '⚠ ' + list.length + ' journées ' + sans;
  return el('div', { class: 'row', style: 'gap:10px;background:var(--warnBg2);border-radius:14px;padding:10px 10px 10px 14px;min-height:48px' },
    el('div', { class: 'grow', style: 'font-size:14px;font-weight:600;color:var(--warn)' }, t),
    el('button', { class: 'link', style: 'padding:0 10px', onclick: openSansMission }, 'Compléter'));
}

/** Onglet Jour sans mission (Pointage.noMissionCard) */
function noMissionCard(col) {
  const hello = (new Date().getHours() >= 5 && new Date().getHours() <= 17 ? 'Bonjour' : 'Bonsoir') + (Store.str('prenom') ? ' ' + Store.str('prenom') : '');
  col.append(el('div', { class: 'card', style: 'padding:20px;gap:12px' },
    el('div', { style: 'font-size:19px;font-weight:700' }, hello),
    el('div', { style: 'font-size:18px;font-weight:700' }, 'Ajoute ta mission pour commencer'),
    el('div', { class: 'muted', style: 'font-size:14px' }, 'Agence, société, dates et prise de poste.'),
    el('button', { class: 'btn primary', onclick: () => { state.medit = null; push(() => MissionEdit('new')); } }, 'Nouvelle mission'),
    el('div', { style: 'text-align:center' }, el('button', { class: 'link', style: 'text-align:center', onclick: () => SansM.start() }, 'Pointer sans mission')),
    el('div', { class: 'caption', style: 'text-align:center' }, "L'agence t'appelle ? Pointe tout de suite, complète plus tard.")));
}

/** Fin de service sur une journée sans mission (Pointage) : la compléter maintenant */
function sansDayBlock(d) {
  if (!d || d.missionId !== SANS_MISSION) return null;
  return el('div', { class: 'col', style: 'gap:8px' },
    el('div', { style: 'font-size:14px;font-weight:600;color:var(--warn);background:var(--warnBg2);border-radius:12px;padding:10px 12px' }, '⚠ Mission à compléter'),
    el('button', { class: 'btn primary', onclick: openSansMission }, 'Compléter maintenant'),
    el('div', { class: 'caption', style: 'color:var(--muted)' }, 'Agence et société, pour calculer tes paniers.'));
}

// Case à cocher au style Android (Ui.checkRow)
function checkBox(on) {
  return el('span', { style: 'flex:0 0 24px;height:24px;box-sizing:border-box;border-radius:7px;display:flex;align-items:center;justify-content:center;font-size:15px;font-weight:800;color:var(--onAccent);' + (on ? 'background:var(--accent)' : 'border:2px solid var(--border)') }, on ? '✓' : '');
}
function checkLine(label, on, toggle) {
  return el('div', { class: 'rowi click', style: 'gap:10px', onclick: toggle }, checkBox(on), el('div', { class: 'grow', style: 'font-size:16px' }, label));
}

/** Missions › À compléter : cocher les journées, puis les rattacher (SansMissionScreen) */
function SansMissionScreen() {
  const col = el('div', { class: 'col' });
  col.append(backHeader('À compléter'));
  const all = SansM.pending(), done = all.filter(d => d.end != null), running = all.find(d => d.end == null);
  if (!all.length) { col.append(el('div', { class: 'rows' }, el('div', { class: 'rowi' }, el('div', { class: 'grow' }, el('div', { style: 'font-size:16px' }, 'Tout est rattaché ✓'), el('div', { class: 'sub' }, 'Tes journées ont une mission, les paniers sont calculés.'))))); return col; }
  if (!SansM.selected) SansM.selected = done.map(dayKey);
  const chosen = SansM.selected;
  col.append(el('div', { class: 'muted', style: 'font-size:14px' }, "Choisis les journées d'une même mission, puis rattache-les."),
    el('div', { class: 'section' }, all.length === 1 ? '1 journée' : all.length + ' journées'));
  col.append(el('div', { class: 'rows' }, ...all.map(d => {
    const label = longDate(parseDate(d.date)), sub = hm(d.start) + ' → ' + (d.end != null ? hm(d.end) : 'en cours');
    if (d.end == null) return el('div', { class: 'rowi' }, el('div', { class: 'grow' }, el('div', { style: 'font-size:16px' }, label), el('div', { class: 'sub' }, sub + ' · tu peux la compléter maintenant')), el('div', { class: 'muted' }, 'en cours'));
    const k = dayKey(d);
    return checkLine(label + ' · ' + sub + ' · ' + dur(workedMs(d)), chosen.includes(k), () => { const i = chosen.indexOf(k); if (i >= 0) chosen.splice(i, 1); else chosen.push(k); render(); });
  })));
  const keys = done.map(dayKey).filter(k => chosen.includes(k)).concat(running ? [dayKey(running)] : []);
  col.append(el('button', { class: 'btn primary', onclick: () => { if (keys.length) { SansM.choice = null; push(() => RattacherScreen(keys)); } } }, keys.length <= 1 ? 'Rattacher à une mission' : 'Rattacher les ' + keys.length + ' à une mission'),
    el('div', { class: 'caption' }, "Décoche une journée si elle n'est pas de la même mission."));
  return col;
}

/** Choisir la mission où ranger les journées (RattacherScreen) */
function RattacherScreen(keys) {
  const col = el('div', { class: 'col' });
  col.append(backHeader(keys.length === 1 ? 'Rattacher 1 journée' : 'Rattacher ' + keys.length + ' journées'));
  const days = SansM.pending().filter(d => keys.includes(dayKey(d)));
  col.append(el('div', { class: 'muted', style: 'font-size:14px' }, days.map(d => ddMM(parseDate(d.date))).join(', ')));
  // Missions récentes d'abord (en cours puis terminées)
  const missions = Store.missions().filter(m => !m.temp).sort((a, b) => (mEnded(a) ? 1 : 0) - (mEnded(b) ? 1 : 0) || (b.startDate || '').localeCompare(a.startDate || ''));
  if (SansM.choice == null) { const f = missions.find(m => !mEnded(m)); SansM.choice = f ? f.id : null; }
  const dates = m => [m.startDate, m.endDate].filter(Boolean).map(s => ddMM(parseDate(s))).join(' → ') || '';
  col.append(el('div', { class: 'rows' },
    ...missions.map(m => checkLine((missionName(m) || m.agence) + (dates(m) ? ' · ' + dates(m) : ''), SansM.choice === m.id, () => { SansM.choice = m.id; render(); })),
    el('div', { class: 'rowi click', onclick: () => {
      SansM.pendingAttach = keys; const first = days[0];
      state.medit = newMission('', '', Store.salarie()); if (first) state.medit.startDate = first.date;
      push(() => MissionEdit('new')); } },
      el('div', { class: 'grow' }, el('div', { style: 'font-size:16px' }, '+ Nouvelle mission'), el('div', { class: 'sub' }, 'Crée la mission : ces journées y seront rangées')), chev())));
  col.append(el('button', { class: 'btn primary', onclick: () => { const id = SansM.choice; if (!id) return; SansM.attach(keys, id); SansM.choice = null; toast('Journées rattachées'); state.stack.splice(-2, 2); render(); } }, 'Rattacher'));
  return col;
}

// ---------- Photos (preuves) du jour (Photos.kt) : gardées dans l'iPhone (IndexedDB), réduites à 1600 px en JPEG
const Photos = {
  keys: [], urls: {}, ready: null,
  db() { return this._db || (this._db = new Promise((ok, ko) => { const r = indexedDB.open('payecheck-photos', 1); r.onupgradeneeded = () => r.result.createObjectStore('p'); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); })); },
  async tx(mode, f) { const db = await this.db(); return new Promise((ok, ko) => { const t = db.transaction('p', mode), s = t.objectStore('p'); const r = f(s); t.oncomplete = () => ok(r && r.result); t.onerror = () => ko(t.error); }); },
  load() { return this.ready = this.tx('readonly', s => s.getAllKeys()).then(k => { this.keys = (k || []).sort(); }).catch(() => { this.keys = []; }); },
  /** Chemins « date/nom.jpg » d'une journée */
  list(date) { return this.keys.filter(k => k.startsWith(date + '/')); },
  ofMonth(y, mo, ag) { const ds = [...new Set(monthDays(y, mo).filter(x => x.agence === ag).map(x => x.day.date))]; return ds.flatMap(d => this.list(d)); },
  get(k) { return this.tx('readonly', s => s.get(k)); },
  async url(k) { if (!this.urls[k]) { const b = await this.get(k); if (b) this.urls[k] = URL.createObjectURL(b); } return this.urls[k]; },
  /** Réduit et range une photo. Faux si l'image ne se lit pas. */
  async add(date, file, name) {
    try {
      const img = await createImageBitmap(file), big = Math.max(img.width, img.height), k = big > 1600 ? 1600 / big : 1;
      const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.8)); if (!blob) return null;
      const key = date + '/' + (name || Date.now() + '.jpg');
      await this.tx('readwrite', s => s.put(blob, key)); await this.load(); return key;
    } catch (e) { return null; }
  },
  async del(k) { await this.tx('readwrite', s => s.delete(k)); if (this.urls[k]) { URL.revokeObjectURL(this.urls[k]); delete this.urls[k]; } await this.load(); },
  /** Sauvegarde (format Android) : { "date/nom.jpg": base64 } */
  async exportAll() {
    const out = {};
    for (const k of this.keys) { const b = await this.get(k); if (!b) continue; const a = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000)); out[k] = btoa(s); }
    return out;
  },
  async importAll(obj) {
    await this.tx('readwrite', s => s.clear()); Object.values(this.urls).forEach(u => URL.revokeObjectURL(u)); this.urls = {};
    for (const [k, b64] of Object.entries(obj)) { if (!/^\d{4}-\d\d-\d\d\/[\w.-]+\.jpg$/.test(k)) continue; const bin = Uint8Array.from(atob(b64), c => c.charCodeAt(0)); await this.tx('readwrite', s => s.put(new Blob([bin], { type: 'image/jpeg' }), k)); }
    await this.load();
  },
  async files(keys) { const out = []; for (const k of keys) { const b = await this.get(k); if (b) out.push(new File([b], 'photo-' + k.replace('/', '-'), { type: 'image/jpeg' })); } return out; }
};
Photos.load().then(() => { if (typeof render === 'function') render(); });

/** Ajouter une photo : appareil photo ou galerie (Photos.pick) ; then(key) avec la photo rangée */
function pickPhoto(date, then) {
  const go = cam => {
    const inp = el('input', { type: 'file', accept: 'image/*' }); if (cam) inp.setAttribute('capture', 'environment');
    inp.addEventListener('change', async () => { const f = inp.files[0]; if (!f) return; const k = await Photos.add(date, f);
      if (k) { toast('Photo ajoutée'); if (then) then(k); render(); } else toast('Impossible de lire cette photo'); });
    inp.click();
  };
  sheet('Ajouter une photo', null, [{ label: 'Prendre une photo', go: () => go(true) }, { label: 'Choisir dans la galerie', go: () => go(false) }, { label: 'Annuler', kind: 'link' }]);
}

/** Vignette 76 px (ouvre la photo en grand) et case « + » en pointillés */
function photoTile(k, desc) {
  const im = el('img', { alt: desc || 'Photo du jour', style: 'width:76px;height:76px;object-fit:cover;border-radius:12px;background:var(--card2);flex:0 0 76px;cursor:pointer' });
  Photos.url(k).then(u => { if (u) im.src = u; });
  im.addEventListener('click', () => push(() => PhotoScreen(k)));
  return im;
}
function photoAddTile(desc, onClick) {
  return el('button', { 'aria-label': desc, onclick: onClick, style: 'flex:0 0 76px;width:76px;height:76px;border-radius:12px;border:2px dashed var(--accent);background:none;color:var(--accentText);font:inherit;font-size:28px;font-weight:700;cursor:pointer' }, '+');
}
/** Section « Photos (preuves) » du détail d'une journée */
function photosSection(date) {
  const d = iso(date);
  return [el('div', { class: 'section' }, 'Photos (preuves)'),
    el('div', { class: 'card', style: 'padding:14px;gap:8px' },
      el('div', { style: 'display:flex;gap:8px;overflow-x:auto;scrollbar-width:none' }, ...Photos.list(d).map(k => photoTile(k)), photoAddTile('Ajouter une photo', () => pickPhoto(d))),
      el('div', { class: 'caption', style: 'color:var(--muted)' }, 'Ticket du chrono, lettre de voiture, bon de livraison… Rangés à ce jour, sur ton téléphone.'))];
}

/** Une photo en grand, avec « Supprimer » (PhotoScreen) */
function PhotoScreen(k) {
  const col = el('div', { class: 'col' }), date = parseDate(k.split('/')[0]);
  col.append(backHeader(date ? 'Photo · ' + longDate(date) : 'Photo'));
  const im = el('img', { alt: 'Photo', style: 'width:100%;border-radius:12px;background:var(--card2)' }); Photos.url(k).then(u => { if (u) im.src = u; });
  col.append(im, el('div', {}, el('button', { class: 'link danger', onclick: () => sheet('Supprimer la photo ?', 'Elle sera effacée du téléphone.',
    [{ label: 'Supprimer', kind: 'danger', go: async () => { await Photos.del(k); pop(); } }, { label: 'Annuler', kind: 'link' }]) }, 'Supprimer la photo')));
  return col;
}
