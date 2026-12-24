/* Экран записи дня. Форма с автосохранением. */
(function () {
  'use strict';
  const D = (window.D = window.D || {});
  const U = D.util;
  const S = () => D.store;

  const sliderDefs = {
    mood: { min: 0, max: 10, step: 1, label: 'Настроение' },
    anxiety: { min: 0, max: 10, step: 1, label: 'Тревога' },
    energy: { min: 1, max: 10, step: 1, label: 'Энергия' },
    irritability: { min: 1, max: 10, step: 1, label: 'Раздражительность' },
    'sleep.hours': { min: 0, max: 14, step: 0.25, label: 'Сколько часов сна' },
    'sleep.quality': { min: 1, max: 5, step: 1, label: 'Качество сна' },
    'sleep.awakenings': { min: 0, max: 10, step: 1, label: 'Пробуждений за ночь' }
  };

  /** Оценки, которые удобно ставить кнопками-цифрами (0–10). */
  const quickScales = ['mood', 'anxiety', 'energy', 'irritability'];

  function getPath(obj, path) {
    return path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
  }
  function setPath(obj, path, val) {
    const keys = path.split('.');
    let o = obj;
    for (let i = 0; i < keys.length - 1; i++) {
      if (typeof o[keys[i]] !== 'object' || o[keys[i]] === null) o[keys[i]] = {};
      o = o[keys[i]];
    }
    o[keys[keys.length - 1]] = val;
  }

  function sliderHtml(path, value) {
    const def = sliderDefs[path];
    const empty = value == null || value === '';
    const pos = empty ? Math.round((def.min + def.max) / 2) : value;
    const pct = U.clamp((pos - def.min) / (def.max - def.min), 0, 1) * 100;
    let quick = '';
    if (quickScales.includes(path)) {
      const nums = [];
      for (let i = def.min; i <= def.max; i++) {
        const on = !empty && Number(value) === i;
        nums.push('<button type="button" class="qscore' + (on ? ' is-on' : '') + '" data-quick-val="' + i +
          '" aria-label="' + U.esc(def.label) + ': ' + i + '" aria-pressed="' + on + '">' + i + '</button>');
      }
      quick = '<div class="quick-scores" data-quick="' + path + '">' + nums.join('') + '</div>';
    }
    return '' +
      '<div class="slider" data-slider="' + path + '">' +
      '<div class="slider-top">' +
      '<span class="slider-label">' + U.esc(def.label) + '</span>' +
      '<span class="slider-val' + (empty ? ' is-empty' : '') + '" data-val>' + (empty ? '—' : U.num(pos, def.step < 1 ? 1 : 0)) + '</span>' +
      '</div>' +
      '<input type="range" min="' + def.min + '" max="' + def.max + '" step="' + def.step + '" value="' + pos + '" ' +
      'style="--pct:' + pct.toFixed(1) + '%" ' +
      'data-field="' + path + '" class="' + (empty ? 'is-empty' : '') + '" aria-label="' + U.esc(def.label) + '">' +
      (quick ? '' : '<div class="slider-scale"><span>' + def.min + '</span><span>' + def.max + '</span></div>') +
      quick +
      '</div>';
  }

  /** Оценки 0–5 кнопками: эмоции, порывы. */
  function score05Html(group, defs, values) {
    const vals = values && typeof values === 'object' ? values : {};
    const rows = (defs || []).map(d => {
      const v = isNum(vals[d.key]) ? vals[d.key] : null;
      const buttons = [];
      for (let n = 0; n <= 5; n++) {
        const on = v === n;
        buttons.push('<button type="button" class="score05-btn' + (on ? ' is-on' : '') +
          '" data-score-path="' + group + '.' + d.key + '" data-score-val="' + n +
          '" aria-label="' + U.esc(d.label) + ': ' + n + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + n + '</button>');
      }
      return '<div class="score05-row" data-score-row data-score-path="' + group + '.' + d.key + '">' +
        '<span class="score05-label">' + U.esc(d.label) + '</span>' +
        '<div class="score05-btns">' + buttons.join('') + '</div></div>';
    }).join('');
    return '<div class="score05-list" data-score-group="' + group + '">' + rows + '</div>';
  }

  /** «Было ли действие» — отдельно от порыва. */
  function urgeActsHtml(acts) {
    const a = acts && typeof acts === 'object' ? acts : {};
    const rows = (D.data.urges || []).map(u =>
      '<label class="checkline"><input type="checkbox" data-field="urgeActs.' + u.key + '"' + (a[u.key] ? ' checked' : '') + '>' +
      '<span>' + U.esc(u.act) + '</span></label>').join('');
    return '<div class="urge-acts">' +
      '<div class="q">Было ли действие?</div>' +
      '<p class="hint">Порыв — это желание. Отметь, если оно перешло в действие: так честнее и полезнее для врача. Это не оценка тебя.</p>' +
      rows + '</div>';
  }

  function chipGroup(group, options, selected, opts) {
    opts = opts || {};
    const sel = new Set(selected || []);
    const limit = opts.limit || 0;
    let extra = 0;
    const body = options.map((o, i) => {
      const val = typeof o === 'string' ? o : o.value;
      const label = typeof o === 'string' ? o : o.label;
      const on = sel.has(val);
      const isExtra = limit > 0 && i >= limit && !on;
      if (isExtra) extra++;
      return '<button type="button" class="chip' + (on ? ' is-on' : '') + (isExtra ? ' is-extra' : '') +
        '" data-chip="' + group + '" data-val="' + U.esc(val) + '" aria-pressed="' + on + '">' +
        U.esc(label) + '</button>';
    }).join('');
    const more = extra
      ? '<button type="button" class="chip chip-more" data-chips-more data-more-label="ещё ' + extra + '">ещё ' + extra + '</button>'
      : '';
    return '<div class="chips' + (opts.small ? ' chips-sm' : '') + '" data-chip-group="' + group + '"' +
      (opts.single ? ' data-single="1"' : '') + (opts.attr || '') + '>' + body + more + '</div>';
  }

  function section(id, title, preview, body, open) {
    return '<details class="card entry-section" id="section-' + id + '" data-section="' + id + '"' + (open ? ' open' : '') + '>' +
      '<summary><span class="card-title">' + title + '</span>' +
      '<span class="card-preview" data-preview="' + id + '">' + U.esc(preview || '') + '</span>' +
      '</summary>' +
      '<div class="card-body">' + body + '</div>' +
      '</details>';
  }

  // Разделы «Дополнить день»: не стопка карточек, а компактные плитки.
  const SECTION_TILES = [
    { id: 'mood', label: 'Настроение' },
    { id: 'sleep', label: 'Сон' },
    { id: 'meds', label: 'Лекарства' },
    { id: 'complaints', label: 'Жалобы' },
    { id: 'good', label: 'Хорошие моменты' },
    { id: 'questions', label: 'Вопросы врачу' },
    { id: 'state', label: 'Состояние' },
    { id: 'extra', label: 'Дополнительно' }
  ];

  function sectionTilesHtml() {
    return '<div class="section-nav" data-section-nav>' +
      '<div class="section-nav-head">' +
      '<span class="section-nav-title">Дополнить день</span>' +
      '<span class="section-nav-progress" data-day-progress><b data-progress-count>0</b> из <span data-progress-total>10</span></span>' +
      '</div>' +
      '<div class="section-tiles">' +
      SECTION_TILES.map(t =>
        '<button type="button" class="section-tile" data-section-toggle="' + t.id + '" aria-expanded="false" aria-controls="section-' + t.id + '">' +
        '<span class="section-tile-name">' + t.label + '</span>' +
        '<span class="section-tile-meta" data-tile-meta="' + t.id + '"></span>' +
        '</button>').join('') +
      '</div></div>';
  }

  function textarea(field, value, placeholder, rows) {
    return '<textarea class="inp ta" data-field="' + field + '" rows="' + (rows || 3) + '" placeholder="' +
      U.esc(placeholder || '') + '">' + U.esc(value || '') + '</textarea>';
  }

  function medRowHtml(m) {
    m = m || { id: U.uid(), name: '', dose: '', time: '', effect: '' };
    return '<div class="row-card" data-row="med" data-id="' + U.esc(m.id) + '">' +
      '<div class="row-line">' +
      '<input class="inp" data-mfield="name" list="medList" placeholder="Препарат" value="' + U.esc(m.name) + '">' +
      '<button type="button" class="row-del" data-del-row aria-label="Удалить">' +
      '<svg viewBox="0 0 24 24" width="18" height="18"><path fill="currentColor" d="M6 6h12v2H6V6Zm2 4h2v8H8v-8Zm6 0h2v8h-2v-8Z"/></svg></button>' +
      '</div>' +
      '<div class="row-line">' +
      '<input class="inp" data-mfield="dose" placeholder="Доза (мг)" value="' + U.esc(m.dose) + '">' +
      '<input class="inp" data-mfield="time" placeholder="Во сколько" value="' + U.esc(m.time) + '">' +
      '</div>' +
      '</div>';
  }

  function textRowHtml(list, value, placeholder) {
    return '<div class="row-line" data-row="' + list + '">' +
      '<input class="inp" data-lfield="' + list + '" placeholder="' + U.esc(placeholder) + '" value="' + U.esc(value) + '">' +
      '<button type="button" class="row-del" data-del-row aria-label="Удалить">' +
      '<svg viewBox="0 0 24 24" width="18" height="18"><path fill="currentColor" d="M6 6h12v2H6V6Zm2 4h2v8H8v-8Zm6 0h2v8h-2v-8Z"/></svg></button>' +
      '</div>';
  }

  function goodRowHtml(value, starred) {
    return '<div class="row-line good-row" data-row="good">' +
      '<button type="button" class="good-star' + (starred ? ' is-on' : '') + '" data-star-good aria-pressed="' + (starred ? 'true' : 'false') + '" aria-label="Выделить хороший момент">★</button>' +
      '<input class="inp" data-lfield="good" placeholder="Что хорошего было?" value="' + U.esc(value || '') + '">' +
      '<button type="button" class="row-del" data-del-row aria-label="Удалить">' +
      '<svg viewBox="0 0 24 24" width="18" height="18"><path fill="currentColor" d="M6 6h12v2H6V6Zm2 4h2v8H8v-8Zm6 0h2v8h-2v-8Z"/></svg></button>' +
      '</div>';
  }

  /* ---------- жалобы: единая группа тем и пояснения к ним ---------- */

  function complaintNotesFromDom(container) {
    const map = {};
    container.querySelectorAll('[data-complaint-note]').forEach(inp => {
      const label = inp.getAttribute('data-complaint-note');
      const val = inp.value.trim();
      if (label && val) map[label] = val;
    });
    return map;
  }

  function complaintNotesHtml(labels, details) {
    if (!labels || !labels.length) return '';
    return '<div class="q">Что именно? Коротко своими словами</div>' + labels.map(label => {
      const val = details && details[label] ? details[label] : '';
      return '<label class="complaint-note"><span>' + U.esc(label) + '</span>' +
        '<input class="inp" data-complaint-note="' + U.esc(label) + '" placeholder="Например: их мало, не хватает" value="' + U.esc(val) + '"></label>';
    }).join('');
  }

  function refreshComplaintNotes(container, selected) {
    const host = container.querySelector('[data-complaint-notes]');
    if (!host) return;
    const old = complaintNotesFromDom(container);
    host.innerHTML = complaintNotesHtml(selected || [], old);
  }

  /* ---------- настроение: как каждая тема повлияла (v25) ---------- */

  function moodEffectsFromDom(container) {
    const map = {};
    container.querySelectorAll('[data-mood-effect]').forEach(row => {
      const label = row.getAttribute('data-mood-effect');
      const onBtn = row.querySelector('[data-mood-dir].is-on');
      const dir = onBtn ? onBtn.getAttribute('data-mood-dir') : '';
      const inp = row.querySelector('[data-mood-text]');
      const text = inp ? inp.value.trim() : '';
      if (label && (dir || text)) map[label] = { dir, text };
    });
    return map;
  }

  function moodEffectsHtml(labels, effects) {
    if (!labels || !labels.length) return '';
    const fx = effects && typeof effects === 'object' ? effects : {};
    const rows = labels.map(label => {
      const item = fx[label] || {};
      const dir = item.dir || '';
      const dirs = [
        ['better', 'улучшило'],
        ['worse', 'ухудшило'],
        ['mixed', 'по-разному']
      ].map(([value, text]) =>
        '<button type="button" class="chip mood-dir' + (dir === value ? ' is-on' : '') +
        '" data-mood-dir="' + value + '" aria-pressed="' + (dir === value ? 'true' : 'false') + '">' + text + '</button>'
      ).join('');
      return '<div class="mood-effect" data-mood-effect="' + U.esc(label) + '">' +
        '<div class="mood-effect-head"><span class="mood-effect-label">' + U.esc(label) + '</span>' +
        '<div class="mood-dirs">' + dirs + '</div></div>' +
        '<input class="inp" data-mood-text placeholder="Как именно? Например: поспал 4 часа" value="' + U.esc(item.text || '') + '">' +
        '</div>';
    }).join('');
    return '<div class="mood-effects-box">' +
      '<div class="q">Как это повлияло на настроение?</div>' +
      '<p class="hint">Отметь одно из трёх и при желании коротко допиши — это попадёт в «Анализ» и отчёт.</p>' +
      '<div class="mood-effects">' + rows + '</div></div>';
  }

  function refreshMoodEffects(container, selected) {
    const host = container.querySelector('[data-mood-effects]');
    if (!host) return;
    const old = moodEffectsFromDom(container);
    host.innerHTML = moodEffectsHtml(selected || [], old);
  }

  const TAG_GROUPS = {
    // свои темы настроения запоминаются (не больше 10), свои жалобы — только на этот день
    moodTags: { defaults: () => D.data.moodTags, limit: 8, placeholder: 'Например: семья', maxCustom: 10 },
    complaints: { defaults: () => D.data.complaintTags, limit: 10, placeholder: 'Например: не хватает денег', maxCustom: 0 }
  };

  function customTagsFor(group) {
    const learn = S().learning();
    const ct = learn.customTags && typeof learn.customTags === 'object' ? learn.customTags : {};
    return Array.isArray(ct[group]) ? ct[group] : [];
  }

  function hiddenTagsFor(group) {
    const learn = S().learning();
    const ht = learn.hiddenTags && typeof learn.hiddenTags === 'object' ? learn.hiddenTags : {};
    return Array.isArray(ht[group]) ? ht[group] : [];
  }

  function ensureTagContainers() {
    const learn = S().learning();
    if (!learn.customTags || typeof learn.customTags !== 'object' || Array.isArray(learn.customTags)) {
      learn.customTags = { moodTags: [], complaints: [] };
    }
    if (!learn.hiddenTags || typeof learn.hiddenTags !== 'object' || Array.isArray(learn.hiddenTags)) {
      learn.hiddenTags = { moodTags: [], complaints: [] };
    }
    for (const g of Object.keys(TAG_GROUPS)) {
      if (!Array.isArray(learn.customTags[g])) learn.customTags[g] = [];
      if (!Array.isArray(learn.hiddenTags[g])) learn.hiddenTags[g] = [];
    }
    return learn;
  }

  function tagOptionsWith(group, selected) {
    const meta = TAG_GROUPS[group];
    const hidden = new Set(hiddenTagsFor(group).map(x => U.tagKey(x)));
    const out = [];
    const seen = new Set();
    const add = x => {
      const t = String(x || '').trim();
      const key = U.tagKey(t);
      if (!t || seen.has(key)) return;
      seen.add(key);
      out.push(t);
    };
    (meta.defaults() || []).forEach(x => { if (!hidden.has(U.tagKey(x))) add(x); });
    if (meta.maxCustom > 0) {
      const custom = customTagsFor(group).filter(x => !hidden.has(U.tagKey(x)));
      // запоминаем только последние свои варианты, чтобы список не рос бесконечно
      custom.slice(-meta.maxCustom).forEach(add);
    }
    (selected || []).forEach(add);
    return out;
  }

  function tagEditorHtml(group) {
    const meta = TAG_GROUPS[group];
    const options = tagOptionsWith(group, []);
    const hidden = hiddenTagsFor(group);
    const rows = options.map(label =>
      '<div class="sym-editor-row"><span>' + U.esc(label) + '</span>' +
      '<button type="button" class="mini-btn" data-tag-remove="' + U.esc(label) + '" data-tag-group="' + group + '">убрать</button></div>'
    ).join('');
    const hint = meta.maxCustom > 0
      ? 'Убери лишние заголовки или добавь свои — список сохранится на телефоне.'
      : 'Убери лишние заголовки. Свой вариант из «+ Свой вариант» попадёт только в этот день.';
    return '<p class="hint">' + hint + '</p>' +
      '<div class="sym-editor-list">' + (rows || '<p class="hint">Список пуст — верни стандартные.</p>') + '</div>' +
      (hidden.length ? '<button type="button" class="mini-btn" data-tag-reset="' + group + '">Вернуть стандартные</button>' : '');
  }

  function chipAddHtml(group) {
    const meta = TAG_GROUPS[group];
    const note = meta.maxCustom > 0 ? '' : '<p class="hint chip-add-hint">Только для этого дня — в общий список не добавляется.</p>';
    return '<div class="chip-add no-print">' +
      '<div class="sym-actions">' +
      '<button type="button" class="mini-btn" data-chip-add-toggle="' + group + '">+ Свой вариант</button>' +
      '<button type="button" class="mini-btn" data-tag-edit-toggle="' + group + '">Настроить</button>' +
      '</div>' +
      '<div class="chip-add-box" data-chip-add-box="' + group + '" hidden>' +
      '<div class="row-line"><input class="inp" data-chip-new="' + group + '" placeholder="' + U.esc(meta.placeholder) + '">' +
      '<button type="button" class="btn primary" data-chip-add-save="' + group + '">Добавить</button></div>' +
      note + '</div>' +
      '<div class="sym-editor tag-editor" data-tag-editor="' + group + '" hidden>' + tagEditorHtml(group) + '</div>' +
      '</div>';
  }

  function refreshTagGroup(container, group, selected) {
    const meta = TAG_GROUPS[group];
    const old = container.querySelector('[data-chip-group="' + group + '"]');
    if (!old) return;
    const oldNotes = group === 'complaints' ? complaintNotesFromDom(container) : null;
    const opts = tagOptionsWith(group, selected);
    old.outerHTML = chipGroup(group, opts, selected || [], { limit: meta.limit });
    const ed = container.querySelector('[data-tag-editor="' + group + '"]');
    if (ed) ed.innerHTML = tagEditorHtml(group);
    if (group === 'complaints') {
      const host = container.querySelector('[data-complaint-notes]');
      if (host) host.innerHTML = complaintNotesHtml(selected || [], oldNotes);
    }
    if (group === 'moodTags') refreshMoodEffects(container, selected || []);
  }

  /** Короткая строка для свёрнутой карточки «Настроение»: «сон (хуже), семья · текст». */
  function moodPreviewOf(e, trim) {
    const tags = (e.moodTags || []).slice(0, 2).map(t => {
      const fx = e.moodEffects && e.moodEffects[t];
      const d = fx && fx.dir && U.MOOD_DIR_SUMMARY[fx.dir] ? shortDir(fx.dir) : '';
      return d ? t + ' (' + d + ')' : t;
    }).join(', ');
    return [tags, trim(e.moodWhy, 30)].filter(Boolean).join(' · ');
  }

  function shortDir(dir) {
    return dir === 'better' ? 'лучше' : dir === 'worse' ? 'хуже' : dir === 'mixed' ? 'по-разному' : '';
  }

  /* ---------- «Как вчера» и заполненность дня ---------- */

  function isNum(v) {
    return typeof v === 'number' && isFinite(v);
  }

  function hasSleepInfo(e) {
    const sl = (e && e.sleep) || {};
    if (isNum(sl.hours) || isNum(sl.quality) || isNum(sl.awakenings)) return true;
    return ['bed', 'wake', 'remember'].some(k => String(sl[k] || '').trim());
  }

  function hasMedsInfo(e) {
    return (e && e.meds || []).some(m => m && ['name', 'dose', 'time'].some(k => String(m[k] || '').trim()));
  }

  /** Ближайший прошлый день (до 30 дней назад), где есть подходящие данные. */
  function prevDateWith(date, test) {
    let d = U.addDays(date, -1);
    for (let i = 0; i < 30; i++) {
      if (test(S().entry(d))) return d;
      d = U.addDays(d, -1);
    }
    return null;
  }

  function copyPrevLabel(date, srcDate) {
    return srcDate === U.addDays(date, -1) ? 'Как вчера' : 'Повторить за ' + U.fmtDateShort(srcDate);
  }

  /** Есть ли в записи что-то из блока «Состояние». */
  function hasStateInfo(e) {
    const anyScore = o => !!o && typeof o === 'object' &&
      Object.keys(o).some(k => isNum(o[k]));
    return anyScore(e.emotions) || anyScore(e.urges) ||
      (e.urgeActs && typeof e.urgeActs === 'object' && Object.keys(e.urgeActs).some(k => e.urgeActs[k])) ||
      (e.skillsUsed || []).some(x => String(x || '').trim());
  }

  /** Сколько разделов дня заполнено (для счётчика на «Сегодня»). */
  function dayProgress(e) {
    const sl = e.sleep || {};
    const slFilled = isNum(sl.hours) || isNum(sl.quality) || isNum(sl.awakenings) ||
      ['bed', 'wake', 'remember', 'dream'].some(k => String(sl[k] || '').trim());
    const details = e.complaintDetails && typeof e.complaintDetails === 'object' ? e.complaintDetails : {};
    const checks = [
      isNum(e.mood) || isNum(e.anxiety) || isNum(e.energy) || isNum(e.irritability),
      (e.moodTags || []).some(x => String(x || '').trim()) || String(e.moodWhy || '').trim() !== '' ||
        Object.keys(e.moodEffects || {}).length > 0,
      slFilled,
      String(e.diary || '').trim() !== '',
      (e.meds || []).some(m => m && ['name', 'dose', 'time'].some(k => String(m[k] || '').trim())),
      (e.complaints || []).some(x => String(x || '').trim()) || String(e.anxietyWhy || '').trim() !== '' ||
        Object.keys(details).some(k => String(details[k] || '').trim()),
      (e.good || []).some(x => String(typeof x === 'string' ? x : (x && x.text) || '').trim()),
      (e.questions || []).some(x => String(x || '').trim()),
      hasStateInfo(e),
      String(e.appetite || '').trim() !== '' || !!e.panic || String(e.panicNote || '').trim() !== '' ||
        !!e.psychotic || String(e.psychoticNote || '').trim() !== '' ||
        String(e.psychoticDuration || '').trim() !== '' || !!e.psychoticNight
    ];
    return { count: checks.filter(Boolean).length, total: checks.length };
  }

  function clearRangeUi(el) {
    if (!el) return;
    el.classList.add('is-empty');
    const wrap = el.closest('[data-slider]');
    const valEl = wrap && wrap.querySelector('[data-val]');
    if (valEl) {
      valEl.textContent = '—';
      valEl.classList.add('is-empty');
    }
  }

  function updateProgress(container, e) {
    const box = container.querySelector('[data-day-progress]');
    if (!box) return;
    const p = dayProgress(e);
    const pct = Math.round(p.count / p.total * 100);
    const cnt = box.querySelector('[data-progress-count]');
    if (cnt) cnt.textContent = String(p.count);
    const tot = box.querySelector('[data-progress-total]');
    if (tot) tot.textContent = String(p.total);
    const pctEl = box.querySelector('[data-progress-pct]');
    if (pctEl) pctEl.textContent = pct + '%';
    const fill = box.querySelector('[data-progress-fill]');
    if (fill) fill.style.width = pct + '%';
    box.classList.toggle('is-full', p.count === p.total);
  }

  /* ---------- рендер ---------- */

  function render(container, date, signal) {
    flushPendingSave();
    const e = S().entry(date);
    const isToday = date === U.todayISO();
    const prev = U.addDays(date, -1);
    const next = U.addDays(date, 1);
    const canNext = next <= U.todayISO();

    const trim = (s, n) => { s = (s || '').trim().replace(/\s+/g, ' '); return s.length > n ? s.slice(0, n) + '…' : s; };
    const moodPreview = moodPreviewOf(e, trim);
    const complaintsPreview = [e.complaints.slice(0, 2).join(', '), trim(e.anxietyWhy, 26)].filter(Boolean).join(' · ');
    const extraPreview = [e.energy != null ? 'энергия ' + e.energy : '', e.panic ? 'паника' : '',
      e.psychotic ? 'психотические симптомы' : ''].filter(Boolean).join(' · ');
    const statePreview = [
      (e.skillsUsed || []).length ? 'навыки: ' + e.skillsUsed.length : '',
      hasStateInfo(e) ? 'эмоции и порывы' : ''
    ].filter(Boolean).join(' · ');
    const sleepPreview = e.sleep.hours != null ? U.num(e.sleep.hours) + ' ч' : '';
    const medPreview = e.meds.length ? e.meds.map(m => m.name).filter(Boolean).join(', ') : '';
    const goodPreview = e.good.filter(Boolean).length
      ? (e.goodStarred && e.goodStarred.length ? '★ ' + e.goodStarred.length + ' · ' : '') + trim(e.good.filter(Boolean)[0], 26)
      : '';
    const qPreview = e.questions.filter(Boolean).length ? e.questions.filter(Boolean).length + ' шт.' : '';

    const entryCount = Object.keys(S().state.entries || {}).length;
    const showIntro = isToday && !S().settings().introDone && entryCount < 3;
    const prevSleepDate = prevDateWith(date, hasSleepInfo);
    const prevMedsDate = prevDateWith(date, hasMedsInfo);
    const copyBtn = (kind, srcDate) => srcDate
      ? '<button type="button" class="copy-btn" data-copy-prev="' + kind + '" data-copy-date="' + srcDate + '">' +
        U.esc(copyPrevLabel(date, srcDate)) + '</button>'
      : '';

    const html = '' +
      (isToday && S().loadCorrupt
        ? '<div class="card alert-card corrupt-card" data-corrupt-card>' +
          '<div class="card-head"><span class="card-title">Не удалось прочитать записи</span></div>' +
          '<div class="card-body"><p>Сохранённые на телефоне данные повреждены и не открылись. ' +
          'Исходный текст мы не удаляли. Загрузи бэкап в настройках или начни с чистого листа.</p>' +
          '<button type="button" class="btn primary" data-goto="#/settings">Загрузить бэкап</button> ' +
          '<button type="button" class="btn" data-clear-corrupt>Начать заново</button></div></div>'
        : '') +
      (showIntro
        ? '<div class="card intro-card"><div class="card-head"><span class="card-title">С чего начать</span></div>' +
          '<div class="card-body"><ul class="intro-list">' +
          '<li>Оцени настроение и тревогу от 0 до 10 — нажми цифру или подвинь ползунок.</li>' +
          '<li>Ниже запиши мысль в дневник или открой нужный раздел плиткой. Обязательных полей нет.</li>' +
          '<li>Всё сохраняется само на этом телефоне. Отчёт для врача — во вкладке «Отчёт».</li>' +
          '</ul><button type="button" class="btn" data-intro-done>Понятно</button></div></div>'
        : '') +

      '<div class="daynav">' +
      '<button type="button" class="nav-btn" data-goto="#/entry/' + prev + '" aria-label="Предыдущий день">‹</button>' +
      '<div class="daynav-center">' +
      '<div class="daynav-date">' + U.fmtDate(date) + '</div>' +
      '<div class="daynav-sub">' + U.weekdayName(date) + (isToday ? ' · сегодня' : ' · ' + U.humanDay(date)) + '</div>' +
      '</div>' +
      '<button type="button" class="nav-btn"' + (canNext ? ' data-goto="#/entry/' + next + '"' : ' disabled') + ' aria-label="Следующий день">›</button>' +
      '</div>' +

      '<div class="quick-links">' +
      '<button type="button" class="quick-link quick-link-help" data-goto="#/help">Стало тяжело</button>' +
      '<button type="button" class="quick-link" data-goto="#/chains">Разбор ситуации</button>' +
      '<button type="button" class="quick-link" data-goto="#/visits">Приёмы у врача</button>' +
      '</div>' +

      '<datalist id="medList">' + S().settings().meds.map(m => '<option value="' + U.esc(m.name) + '">').join('') + '</datalist>' +

      '<div class="card card-static">' +
      '<div class="card-head"><span class="card-title">Как ты сегодня?</span>' +
      '<span class="card-preview savestate" data-savestate>автосохранение</span></div>' +
      '<div class="card-body">' +
      sliderHtml('mood', e.mood) +
      sliderHtml('anxiety', e.anxiety) +
      '</div></div>' +

      '<div class="card card-static diary-card">' +
      '<div class="card-head"><span class="card-title">Дневник</span></div>' +
      '<div class="card-body">' +
      textarea('diary', e.diary, 'Мысли, события, что тревожит, что помогло…', 3) +
      '</div></div>' +

      sectionTilesHtml() +

      section('mood', 'Настроение и что повлияло', moodPreview,
        chipGroup('moodTags', tagOptionsWith('moodTags', e.moodTags), e.moodTags, { limit: 8 }) +
        chipAddHtml('moodTags') +
        '<div data-mood-effects>' + moodEffectsHtml(e.moodTags, e.moodEffects) + '</div>' +
        '<div class="q">Общее за день</div>' +
        '<p class="hint guide-hint">Мягкие вопросы: что случилось? что ты почувствовал(а)? что помогло бы?</p>' +
        textarea('moodWhy', e.moodWhy, 'Почему такое настроение? Что было хорошего или плохого?', 2) +
        '<p class="hint">Общий текст дня: в «Анализе» и отчёте он показывается отдельно, а не под каждой темой.</p>',
        false) +

      section('sleep', 'Сон', sleepPreview,
        copyBtn('sleep', prevSleepDate) +
        sliderHtml('sleep.hours', e.sleep.hours) +
        '<div class="row-line">' +
        '<label class="field"><span>Лёг</span><input class="inp" data-field="sleep.bed" placeholder="23:30" inputmode="numeric" value="' + U.esc(e.sleep.bed) + '"></label>' +
        '<label class="field"><span>Встал</span><input class="inp" data-field="sleep.wake" placeholder="07:00" inputmode="numeric" value="' + U.esc(e.sleep.wake) + '"></label>' +
        '</div>' +
        '<div class="sleep-calc" data-sleep-calc></div>' +
        sliderHtml('sleep.awakenings', e.sleep.awakenings) +
        sliderHtml('sleep.quality', e.sleep.quality) +
        '<div class="q">Помнишь сон?</div>' +
        chipGroup('sleep.remember', D.data.dreamMemory, e.sleep.remember ? [e.sleep.remember] : [], { single: true, small: true }) +
        textarea('sleep.dream', e.sleep.dream, 'Что снилось? Опиши сюжет, людей, ощущения', 3),
        false) +

      section('meds', 'Лекарства', medPreview,
        copyBtn('meds', prevMedsDate) +
        '<div data-list="meds">' + (e.meds.length ? e.meds.map(medRowHtml).join('') : '') + '</div>' +
        '<button type="button" class="add-btn" data-add="meds">+ Добавить приём</button>',
        false) +

      section('complaints', 'Жалобы', complaintsPreview,
        '<p class="hint">Отметь, что беспокоит, и коротко допиши, что именно. Алгоритм учитывает выбранные темы и слова из пояснений.</p>' +
        chipGroup('complaints', tagOptionsWith('complaints', e.complaints), e.complaints, { limit: 10 }) +
        chipAddHtml('complaints') +
        '<div class="complaint-followups" data-complaint-notes>' + complaintNotesHtml(e.complaints, e.complaintDetails) + '</div>' +
        '<div class="q">Опиши своими словами</div>' +
        textarea('anxietyWhy', e.anxietyWhy, 'Например: денег мало, не хватает до зарплаты', 3),
        false) +

      section('good', 'Хорошие моменты', goodPreview,
        '<p class="hint">Даже мелочи: прогулка, вкусная еда, разговор, что-то получилось. Нажми ★ у особенно важного — оно попадёт в отчёт первым.</p>' +
        '<div data-list="good">' + (e.good.length
          ? e.good.map(g => goodRowHtml(g, (e.goodStarred || []).includes(g))).join('') : '') + '</div>' +
        '<button type="button" class="add-btn" data-add="good">+ Добавить</button>',
        false) +

      section('questions', 'Вопросы к врачу', qPreview,
        '<p class="hint">Что спросить на приёме. Автоматические вопросы появятся во вкладке «Анализ».</p>' +
        '<div data-list="questions">' + (e.questions.length ? e.questions.map(q => textRowHtml('questions', q, 'Вопрос врачу')).join('') : '') + '</div>' +
        '<button type="button" class="add-btn" data-add="questions">+ Добавить вопрос</button>',
        false) +

      section('state', 'Состояние и навыки', statePreview,
        '<div class="q">Эмоции сегодня</div>' +
        '<p class="hint">0 — нет, 5 — очень сильно. Это не оценка тебя, а наблюдение, чтобы видеть картину целиком.</p>' +
        score05Html('emotions', D.data.emotions, e.emotions) +
        '<div class="q">Порывы</div>' +
        '<p class="hint">Порыв — это желание, а не действие. 0 — нет, 5 — очень сильный. Если было действие — отметь это ниже.</p>' +
        score05Html('urges', D.data.urges, e.urges) +
        urgeActsHtml(e.urgeActs) +
        '<div class="q">Что помогло сегодня</div>' +
        '<p class="hint">Отметь навыки, которые использовал(а), даже если помогло немного. Так будет видно, что подходит именно тебе.</p>' +
        chipGroup('skillsUsed', D.data.dbtSkills, e.skillsUsed, { small: true }) +
        '<button type="button" class="btn" data-goto="#/help">Открыть навыки и помощь</button>',
        false) +

      section('extra', 'Дополнительно', extraPreview,
        sliderHtml('energy', e.energy) +
        sliderHtml('irritability', e.irritability) +
        '<div class="q">Аппетит</div>' +
        chipGroup('appetite', D.data.appetites, e.appetite ? [e.appetite] : [], { single: true, small: true }) +
        '<label class="checkline"><input type="checkbox" data-field="panic"' + (e.panic ? ' checked' : '') + '>' +
        '<span>Был панический эпизод</span></label>' +
        textarea('panicNote', e.panicNote, 'Если был — как прошёл, сколько длился', 2) +
        '<label class="checkline"><input type="checkbox" data-field="psychotic"' + (e.psychotic ? ' checked' : '') + '>' +
        '<span>Были психотические симптомы</span></label>' +
        '<div class="psychotic-when" data-psychotic-when' + (e.psychotic ? '' : ' hidden') + '>' +
        '<p class="hint">Голоса, видения, бред, ощущение слежки или воздействия.</p>' +
        textarea('psychoticNote', e.psychoticNote, 'Когда и что именно? Например: 12 декабря вечером слышал(а) голоса', 2) +
        '<div class="q">Сколько длилось</div>' +
        chipGroup('psychoticDuration', D.data.psychoticDurations, e.psychoticDuration ? [e.psychoticDuration] : [], { single: true, small: true }) +
        '<label class="checkline psychotic-night"><input type="checkbox" data-field="psychoticNight"' + (e.psychoticNight ? ' checked' : '') + '>' +
        '<span>Было ночью или без сна</span></label>' +
        '</div>',
        false);

    container.innerHTML = html;
    bind(container, date, signal);
    syncSleepCalc(container);
    updatePreviews(container, date);
  }

  /* ---------- сон: часы по времени засыпания и пробуждения ---------- */

  function setRangeUi(el, value) {
    const def = sliderDefs[el.getAttribute('data-field')];
    el.value = String(value);
    el.classList.remove('is-empty');
    if (!def) return;
    const pct = U.clamp((value - def.min) / (def.max - def.min), 0, 1) * 100;
    el.style.setProperty('--pct', pct.toFixed(1) + '%');
    const wrap = el.closest('[data-slider]');
    const valEl = wrap && wrap.querySelector('[data-val]');
    if (valEl) {
      valEl.textContent = U.num(value, def.step < 1 ? 1 : 0);
      valEl.classList.remove('is-empty');
    }
  }

  function syncSleepCalc(container, force) {
    const bedEl = container.querySelector('[data-field="sleep.bed"]');
    const wakeEl = container.querySelector('[data-field="sleep.wake"]');
    const calc = container.querySelector('[data-sleep-calc]');
    const bed = bedEl ? bedEl.value : '';
    const wake = wakeEl ? wakeEl.value : '';
    const dur = U.sleepDuration(bed, wake);
    if (calc) {
      calc.textContent = dur ? 'Спал(а): ' + dur.text : ((bed.trim() || wake.trim()) ? 'Укажи время засыпания и пробуждения — посчитаю часы сна' : '');
      calc.classList.toggle('is-empty', !dur);
    }
    const slider = container.querySelector('input[data-field="sleep.hours"]');
    if (dur && slider && (force || slider.classList.contains('is-empty'))) setRangeUi(slider, dur.hours);
    return dur;
  }

  /* ---------- чтение формы ---------- */

  function collect(container, date) {
    const e = D.data.blankEntry(date);
    const cur = S().entry(date);

    container.querySelectorAll('[data-field]').forEach(el => {
      const path = el.getAttribute('data-field');
      if (el.type === 'checkbox') setPath(e, path, el.checked);
      else if (el.type === 'range') {
        const v = parseFloat(el.value);
        setPath(e, path, isNaN(v) ? null : v);
        if (el.classList.contains('is-empty')) setPath(e, path, null);
      } else {
        setPath(e, path, el.value);
      }
    });

    container.querySelectorAll('[data-chip-group]').forEach(g => {
      const group = g.getAttribute('data-chip-group');
      const single = g.hasAttribute('data-single');
      const vals = Array.from(g.querySelectorAll('.chip.is-on')).map(c => c.getAttribute('data-val'));
      if (single) setPath(e, group, vals[0] || '');
      else setPath(e, group, vals);
    });

    // эмоции и порывы 0–5: выбранная кнопка в каждой строке
    container.querySelectorAll('[data-score-row]').forEach(row => {
      const path = row.getAttribute('data-score-path');
      if (!path) return;
      const on = row.querySelector('[data-score-val].is-on');
      setPath(e, path, on ? Number(on.getAttribute('data-score-val')) : null);
    });

    // настроение: как повлияла каждая выбранная тема (v25)
    const selectedMood = e.moodTags || [];
    const moodEffects = {};
    container.querySelectorAll('[data-mood-effect]').forEach(row => {
      const label = row.getAttribute('data-mood-effect');
      if (!label || !selectedMood.includes(label)) return;
      const onBtn = row.querySelector('[data-mood-dir].is-on');
      const dir = onBtn ? onBtn.getAttribute('data-mood-dir') : '';
      const inp = row.querySelector('[data-mood-text]');
      const text = inp ? inp.value.trim() : '';
      if (dir || text) moodEffects[label] = { dir, text };
    });
    e.moodEffects = moodEffects;

    // жалобы: пояснения только для выбранных тем
    const selectedComplaints = e.complaints || [];
    const details = {};
    container.querySelectorAll('[data-complaint-note]').forEach(inp => {
      const label = inp.getAttribute('data-complaint-note');
      const val = inp.value.trim();
      if (label && val && selectedComplaints.includes(label)) details[label] = val;
    });
    e.complaintDetails = details;

    // лекарства (старое поле effect сохраняем, если оно уже было в записи)
    e.meds = Array.from(container.querySelectorAll('[data-row="med"]')).map(row => {
      const name = row.querySelector('[data-mfield="name"]').value;
      const dose = row.querySelector('[data-mfield="dose"]').value;
      const time = row.querySelector('[data-mfield="time"]').value;
      const id = row.getAttribute('data-id') || U.uid();
      const prev = (cur.meds || []).find(m => m && m.id === id);
      return {
        id, name, dose, time,
        effect: prev ? (prev.effect || '') : ''
      };
    }).filter(m => m.name.trim() || m.dose.trim() || m.time.trim());

    // текстовые списки
    e.good = [];
    e.goodStarred = [];
    container.querySelectorAll('[data-row="good"]').forEach(row => {
      const inp = row.querySelector('[data-lfield="good"]');
      const text = inp ? inp.value.trim() : '';
      if (!text) return;
      e.good.push(text);
      const star = row.querySelector('[data-star-good]');
      if (star && star.classList.contains('is-on') && !e.goodStarred.includes(text)) e.goodStarred.push(text);
    });
    e.questions = Array.from(container.querySelectorAll('[data-lfield="questions"]')).map(i => i.value).filter(v => v.trim());

    // сохраняем id/дату создания; триада ведётся на отдельной вкладке
    if (cur.updatedAt) e.updatedAt = cur.updatedAt;
    if (cur.triad) e.triad = cur.triad;
    if (cur.choicePoint) e.choicePoint = cur.choicePoint;
    // старые мягкие вопросы больше не показываются в форме, но их текст не теряем
    if (cur.anxietyThoughts) e.anxietyThoughts = cur.anxietyThoughts;
    if (cur.anxietyHelp) e.anxietyHelp = cur.anxietyHelp;
    return e;
  }

  /* ---------- превью и состояние ---------- */

  function updateTileMeta(container, e) {
    const set = (id, text) => {
      const el = container.querySelector('[data-tile-meta="' + id + '"]');
      if (el) el.textContent = text || '';
    };
    const cnt = n => n > 0 ? String(n) : '';
    const hasText = v => String(v || '').trim() !== '';
    set('mood', cnt((e.moodTags || []).length) || (hasText(e.moodWhy) ? 'есть' : ''));
    const sl = e.sleep || {};
    set('sleep', isNum(sl.hours) ? U.num(sl.hours) + ' ч' :
      (isNum(sl.quality) || isNum(sl.awakenings) || hasText(sl.bed) || hasText(sl.wake) || hasText(sl.remember)) ? 'есть' : '');
    set('meds', cnt((e.meds || []).filter(m => m && ['name', 'dose', 'time'].some(k => hasText(m[k]))).length));
    const details = e.complaintDetails && typeof e.complaintDetails === 'object' ? e.complaintDetails : {};
    set('complaints', cnt((e.complaints || []).length) ||
      (hasText(e.anxietyWhy) || Object.keys(details).some(k => hasText(details[k])) ? 'есть' : ''));
    set('good', cnt((e.good || []).filter(Boolean).length));
    set('questions', cnt((e.questions || []).filter(Boolean).length));
    set('state', (e.skillsUsed || []).length ? 'навыки ' + e.skillsUsed.length : (hasStateInfo(e) ? 'есть' : ''));
    const extra = isNum(e.energy) || isNum(e.irritability) || hasText(e.appetite) || e.panic || e.psychotic ||
      hasText(e.panicNote) || hasText(e.psychoticNote);
    set('extra', extra ? 'есть' : '');
  }

  function updatePreviews(container, date) {
    const e = collect(container, date);
    const set = (id, text) => {
      const el = container.querySelector('[data-preview="' + id + '"]');
      if (el) el.textContent = text || '';
    };
    const trim = (s, n) => { s = (s || '').trim().replace(/\s+/g, ' '); return s.length > n ? s.slice(0, n) + '…' : s; };
    set('mood', moodPreviewOf(e, trim));
    set('complaints', [e.complaints.slice(0, 2).join(', '), trim(e.anxietyWhy, 26)].filter(Boolean).join(' · '));
    set('sleep', e.sleep.hours != null ? U.num(e.sleep.hours) + ' ч' +
      (e.sleep.awakenings != null ? ' · ' + e.sleep.awakenings + ' проб.' : '') : '');
    set('meds', e.meds.map(m => m.name).filter(Boolean).join(', '));
    set('good', e.good.length
      ? (e.goodStarred.length ? '★ ' + e.goodStarred.length + ' · ' : '') + trim((e.goodStarred[0] || e.good[0]), 26)
      : '');
    set('questions', e.questions.length ? e.questions.length + ' ' + U.plural(e.questions.length, 'вопрос', 'вопроса', 'вопросов') : '');
    set('extra', [
      e.energy != null ? 'энергия ' + e.energy : '',
      e.panic ? 'паника' : '',
      e.psychotic ? 'психотические симптомы' : ''
    ].filter(Boolean).join(' · '));
    const stateBits = [];
    if ((e.skillsUsed || []).length) stateBits.push('навыки: ' + e.skillsUsed.length);
    const urgeMax = Object.values(e.urges || {}).filter(isNum).reduce((m, v) => Math.max(m, v), -1);
    if (urgeMax >= 0) stateBits.push('порывы до ' + urgeMax + '/5');
    set('state', stateBits.join(' · '));
    updateProgress(container, e);
    updateTileMeta(container, e);
  }

  /* ---------- сохранение ---------- */

  // Ввод текста и движение ползунка не пишут в localStorage на каждый символ:
  // сначала короткая пауза, а если уйти со страницы — сбрасываем сразу.
  const SAVE_DELAY = 400;
  let pendingSave = null;

  function flushPendingSave() {
    if (!pendingSave) return;
    const p = pendingSave;
    clearTimeout(p.timer);
    pendingSave = null;
    p.run();
  }

  function scheduleSave(container, date) {
    if (pendingSave) clearTimeout(pendingSave.timer);
    const run = () => {
      if (pendingSave && pendingSave.run === run) pendingSave = null;
      save(container, date);
    };
    pendingSave = { timer: setTimeout(run, SAVE_DELAY), run };
    const st = container.querySelector('[data-savestate]');
    if (st && st.textContent !== 'Сохранение…') st.textContent = 'Сохранение…';
  }

  function save(container, date) {
    if (pendingSave) { clearTimeout(pendingSave.timer); pendingSave = null; }
    const e = collect(container, date);
    const hasAny = D.analyze.hasContent(e) ||
      (e.good && e.good.length) || (e.questions && e.questions.length) ||
      (e.diary && e.diary.trim());
    if (hasAny) S().setEntry(e);
    else S().deleteEntry(date);
    const st = container.querySelector('[data-savestate]');
    if (st) st.textContent = S().lastSaveOk === false ? 'Не сохранено' : 'Сохранено ✓';
  }

  /* ---------- события ---------- */

  function bind(container, date, signal) {
    const markRange = el => {
      el.classList.remove('is-empty');
      const min = parseFloat(el.min), max = parseFloat(el.max), v = parseFloat(el.value);
      const pct = U.clamp((v - min) / (max - min), 0, 1) * 100;
      el.style.setProperty('--pct', pct.toFixed(1) + '%');
      const wrap = el.closest('[data-slider]');
      const valEl = wrap && wrap.querySelector('[data-val]');
      if (valEl) {
        valEl.textContent = U.num(v, parseFloat(el.step) < 1 ? 1 : 0);
        valEl.classList.remove('is-empty');
      }
      markQuick(el);
    };

    const markQuick = el => {
      const wrap = el.closest('[data-slider]');
      if (!wrap) return;
      const v = el.classList.contains('is-empty') ? null : String(parseFloat(el.value));
      wrap.querySelectorAll('[data-quick-val]').forEach(b => {
        const on = v != null && b.getAttribute('data-quick-val') === v;
        b.classList.toggle('is-on', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    };

    const onInput = ev => {
      const el = ev.target;
      if (el.matches('[data-chip-new]')) return;
      if (el.matches('input[type="range"]')) markRange(el);
      if (el.matches('[data-field="sleep.bed"], [data-field="sleep.wake"]')) syncSleepCalc(container, true);
      if (el.matches('[data-field="psychotic"]')) {
        const wrap = container.querySelector('[data-psychotic-when]');
        if (wrap) wrap.hidden = !el.checked;
      }
      updatePreviews(container, date);
      scheduleSave(container, date);
    };

    const opts = { signal };
    const syncSectionNav = () => {
      container.querySelectorAll('[data-section-toggle]').forEach(btn => {
        const id = btn.getAttribute('data-section-toggle');
        const det = container.querySelector('details.entry-section[data-section="' + id + '"]');
        const open = !!(det && det.open);
        btn.classList.toggle('is-on', open);
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
    };
    container.querySelectorAll('details.entry-section').forEach(det => {
      det.addEventListener('toggle', () => {
        if (det.open) {
          container.querySelectorAll('details.entry-section').forEach(other => {
            if (other !== det && other.open) other.open = false;
          });
        }
        syncSectionNav();
      }, opts);
    });

    container.addEventListener('input', onInput, opts);
    container.addEventListener('change', onInput, opts);
    container.addEventListener('keydown', ev => {
      if (ev.key !== 'Enter') return;
      if (ev.target.matches('[data-chip-new]')) {
        ev.preventDefault();
        const group = ev.target.getAttribute('data-chip-new');
        const btn = container.querySelector('[data-chip-add-save="' + group + '"]');
        if (btn) btn.click();
      }
    }, opts);

    container.addEventListener('click', ev => {
      // плитка раздела: открыть только один раздел (или свернуть его)
      const sectionToggle = ev.target.closest('[data-section-toggle]');
      if (sectionToggle) {
        const id = sectionToggle.getAttribute('data-section-toggle');
        const det = container.querySelector('details.entry-section[data-section="' + id + '"]');
        if (!det) return;
        const willOpen = !det.open;
        container.querySelectorAll('details.entry-section').forEach(other => {
          other.open = (other === det) ? willOpen : false;
        });
        syncSectionNav();
        if (willOpen) {
          // оставляем панель разделов под шапкой, чтобы был виден и вход, и начало раздела
          const nav = container.querySelector('[data-section-nav]');
          const bar = document.querySelector('.topbar');
          const offset = (bar ? bar.getBoundingClientRect().height : 0) + 8;
          if (nav) {
            const top = nav.getBoundingClientRect().top + window.scrollY - offset;
            window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
          }
        }
        return;
      }

      // закрыть подсказки первого запуска
      const introDone = ev.target.closest('[data-intro-done]');
      if (introDone) {
        S().settings().introDone = true;
        S().save();
        const card = introDone.closest('.intro-card');
        if (card) card.remove();
        return;
      }

      // «Начать заново» после повреждения данных
      const clearCorruptBtn = ev.target.closest('[data-clear-corrupt]');
      if (clearCorruptBtn) {
        S().clearCorrupt(true);
        const c = clearCorruptBtn.closest('[data-corrupt-card]');
        if (c) c.remove();
        D.toast('Можно начинать заново');
        return;
      }

      // «Как вчера»: перенести сон или лекарства из ближайшего прошлого дня
      const copyPrev = ev.target.closest('[data-copy-prev]');
      if (copyPrev) {
        const kind = copyPrev.getAttribute('data-copy-prev');
        const srcDate = copyPrev.getAttribute('data-copy-date');
        if (!srcDate || !U.isISODate(srcDate)) return;
        const src = S().entry(srcDate);

        if (kind === 'sleep') {
          const sl = src.sleep || {};
          const bedEl = container.querySelector('[data-field="sleep.bed"]');
          const wakeEl = container.querySelector('[data-field="sleep.wake"]');
          if (bedEl) bedEl.value = sl.bed || '';
          if (wakeEl) wakeEl.value = sl.wake || '';
          const hoursEl = container.querySelector('input[data-field="sleep.hours"]');
          if (hoursEl) {
            if (sl.hours != null) setRangeUi(hoursEl, sl.hours);
            else clearRangeUi(hoursEl);
          }
          const awEl = container.querySelector('input[data-field="sleep.awakenings"]');
          if (awEl) {
            if (sl.awakenings != null) setRangeUi(awEl, sl.awakenings);
            else clearRangeUi(awEl);
          }
          const qEl = container.querySelector('input[data-field="sleep.quality"]');
          if (qEl) {
            if (sl.quality != null) setRangeUi(qEl, sl.quality);
            else clearRangeUi(qEl);
          }
          const remGroup = container.querySelector('[data-chip-group="sleep.remember"]');
          if (remGroup) {
            const remember = String(sl.remember || '').trim();
            remGroup.querySelectorAll('.chip').forEach(c => {
              const on = !!remember && c.getAttribute('data-val') === remember;
              c.classList.toggle('is-on', on);
              c.setAttribute('aria-pressed', on ? 'true' : 'false');
            });
          }
          syncSleepCalc(container, sl.hours == null);
          updatePreviews(container, date);
          save(container, date);
          D.toast('Сон скопирован');
          return;
        }

        if (kind === 'meds') {
          const host = container.querySelector('[data-list="meds"]');
          if (!host) return;
          const existing = new Set(Array.from(container.querySelectorAll('[data-row="med"] [data-mfield="name"]'))
            .map(i => i.value.trim().toLowerCase()).filter(Boolean));
          let added = 0;
          (src.meds || []).forEach(m => {
            if (!m) return;
            const name = String(m.name || '').trim();
            const dose = String(m.dose || '').trim();
            const time = String(m.time || '').trim();
            if (!name) return; // без названия не переносим, чтобы не плодить пустые строки
            const key = name.toLowerCase();
            if (existing.has(key)) return;
            existing.add(key);
            host.insertAdjacentHTML('beforeend', medRowHtml({
              id: U.uid(), name: m.name || '', dose: m.dose || '', time: m.time || '', effect: m.effect || ''
            }));
            added++;
          });
          updatePreviews(container, date);
          save(container, date);
          D.toast(added ? 'Добавлено лекарств: ' + added : 'Все лекарства из прошлой записи уже есть');
          return;
        }
        return;
      }

      // кнопка-цифра: быстрый ввод оценки
      const qscore = ev.target.closest('[data-quick-val]');
      if (qscore) {
        const wrap = qscore.closest('[data-slider]');
        const input = wrap && wrap.querySelector('input[type="range"]');
        if (!input) return;
        input.value = qscore.getAttribute('data-quick-val');
        markRange(input);
        updatePreviews(container, date);
        save(container, date);
        return;
      }

      // оценки 0–5: эмоции и порывы. Повторное нажатие снимает оценку.
      const scoreBtn = ev.target.closest('[data-score-val]');
      if (scoreBtn) {
        const row = scoreBtn.closest('[data-score-row]');
        if (!row) return;
        const wasOn = scoreBtn.classList.contains('is-on');
        row.querySelectorAll('[data-score-val]').forEach(b => {
          b.classList.remove('is-on');
          b.setAttribute('aria-pressed', 'false');
        });
        if (!wasOn) {
          scoreBtn.classList.add('is-on');
          scoreBtn.setAttribute('aria-pressed', 'true');
        }
        updatePreviews(container, date);
        save(container, date);
        return;
      }

      // тап по ползунку без сдвига (значение осталось на середине) тоже фиксируем
      const emptyRange = ev.target.closest('input[type="range"].is-empty');
      if (emptyRange) {
        markRange(emptyRange);
        updatePreviews(container, date);
        save(container, date);
        return;
      }

      const more = ev.target.closest('[data-chips-more]');
      if (more) {
        const group = more.closest('[data-chip-group]');
        const expanded = group.classList.toggle('is-expanded');
        more.textContent = expanded ? 'свернуть' : more.getAttribute('data-more-label');
        return;
      }

      const starGood = ev.target.closest('[data-star-good]');
      if (starGood) {
        const on = !starGood.classList.contains('is-on');
        starGood.classList.toggle('is-on', on);
        starGood.setAttribute('aria-pressed', on ? 'true' : 'false');
        const row = starGood.closest('[data-row="good"]');
        if (row) row.classList.toggle('is-starred', on);
        updatePreviews(container, date);
        save(container, date);
        return;
      }

      const tagEditToggle = ev.target.closest('[data-tag-edit-toggle]');
      if (tagEditToggle) {
        const group = tagEditToggle.getAttribute('data-tag-edit-toggle');
        const ed = container.querySelector('[data-tag-editor="' + group + '"]');
        if (!ed) return;
        ed.hidden = !ed.hidden;
        if (!ed.hidden) {
          const box = container.querySelector('[data-chip-add-box="' + group + '"]');
          if (box) box.hidden = true;
        }
        return;
      }

      const tagRemove = ev.target.closest('[data-tag-remove]');
      if (tagRemove) {
        const group = tagRemove.getAttribute('data-tag-group');
        const label = tagRemove.getAttribute('data-tag-remove') || '';
        if (!TAG_GROUPS[group]) return;
        const learn = ensureTagContainers();
        const isDefault = (TAG_GROUPS[group].defaults() || []).some(x => x.toLowerCase() === label.toLowerCase());
        if (isDefault) {
          if (!learn.hiddenTags[group].some(x => x.toLowerCase() === label.toLowerCase())) {
            learn.hiddenTags[group].push(label);
          }
        }
        learn.customTags[group] = learn.customTags[group].filter(x => x.toLowerCase() !== label.toLowerCase());
        S().save();
        const selected = Array.from(container.querySelectorAll('[data-chip-group="' + group + '"] .chip.is-on'))
          .map(c => c.getAttribute('data-val'))
          .filter(x => x.toLowerCase() !== label.toLowerCase());
        refreshTagGroup(container, group, selected);
        updatePreviews(container, date);
        save(container, date);
        D.toast(isDefault ? 'Заголовок скрыт' : 'Свой вариант удалён');
        return;
      }

      const tagReset = ev.target.closest('[data-tag-reset]');
      if (tagReset) {
        const group = tagReset.getAttribute('data-tag-reset');
        if (!TAG_GROUPS[group]) return;
        const learn = ensureTagContainers();
        learn.hiddenTags[group] = [];
        S().save();
        const selected = Array.from(container.querySelectorAll('[data-chip-group="' + group + '"] .chip.is-on'))
          .map(c => c.getAttribute('data-val'));
        refreshTagGroup(container, group, selected);
        updatePreviews(container, date);
        save(container, date);
        D.toast('Стандартные заголовки возвращены');
        return;
      }

      const chipAddToggle = ev.target.closest('[data-chip-add-toggle]');
      if (chipAddToggle) {
        const group = chipAddToggle.getAttribute('data-chip-add-toggle');
        const box = container.querySelector('[data-chip-add-box="' + group + '"]');
        if (box) {
          box.hidden = !box.hidden;
          if (!box.hidden) {
            const ed = container.querySelector('[data-tag-editor="' + group + '"]');
            if (ed) ed.hidden = true;
            const inp = box.querySelector('[data-chip-new]');
            if (inp) inp.focus();
          }
        }
        return;
      }

      const chipAddSave = ev.target.closest('[data-chip-add-save]');
      if (chipAddSave) {
        const group = chipAddSave.getAttribute('data-chip-add-save');
        if (!TAG_GROUPS[group]) return;
        const meta = TAG_GROUPS[group];
        const box = container.querySelector('[data-chip-add-box="' + group + '"]');
        const inp = box && box.querySelector('[data-chip-new]');
        const raw = inp ? inp.value.trim() : '';
        if (!raw) { if (inp) inp.focus(); return; }
        const rawKey = U.tagKey(raw);
        const existing = tagOptionsWith(group, []).find(x => U.tagKey(x) === rawKey);
        const selected = Array.from(container.querySelectorAll('[data-chip-group="' + group + '"] .chip.is-on')).map(c => c.getAttribute('data-val'));
        if (existing) {
          if (!selected.some(x => U.tagKey(x) === rawKey)) selected.push(existing);
          if (inp) inp.value = '';
          if (box) box.hidden = true;
          refreshTagGroup(container, group, selected);
          updatePreviews(container, date);
          save(container, date);
          D.toast('Уже есть в списке — отметил(а)');
          return;
        }
        selected.push(raw);
        if (inp) inp.value = '';
        if (box) box.hidden = true;
        if (meta.maxCustom > 0) {
          // свои темы настроения запоминаем, но не больше лимита
          const learn = ensureTagContainers();
          learn.hiddenTags[group] = learn.hiddenTags[group].filter(x => U.tagKey(x) !== rawKey);
          learn.customTags[group] = learn.customTags[group].filter(x => U.tagKey(x) !== rawKey);
          learn.customTags[group].push(raw);
          if (learn.customTags[group].length > meta.maxCustom) {
            learn.customTags[group] = learn.customTags[group].slice(-meta.maxCustom);
          }
          S().save();
        }
        refreshTagGroup(container, group, selected);
        updatePreviews(container, date);
        save(container, date);
        D.toast(meta.maxCustom > 0 ? 'Добавлено: ' + raw : 'Отмечено: ' + raw + ' (только этот день)');
        return;
      }

      // настроение: кнопка направления «улучшило / ухудшило / по-разному»
      const moodDir = ev.target.closest('[data-mood-dir]');
      if (moodDir) {
        const row = moodDir.closest('[data-mood-effect]');
        if (!row) return;
        const wasOn = moodDir.classList.contains('is-on');
        row.querySelectorAll('[data-mood-dir]').forEach(b => {
          b.classList.remove('is-on');
          b.setAttribute('aria-pressed', 'false');
        });
        if (!wasOn) {
          moodDir.classList.add('is-on');
          moodDir.setAttribute('aria-pressed', 'true');
        }
        updatePreviews(container, date);
        save(container, date);
        return;
      }

      const chip = ev.target.closest('[data-chip]');
      if (chip) {
        const group = chip.closest('[data-chip-group]');
        const single = group && group.hasAttribute('data-single');
        if (single) {
          const wasOn = chip.classList.contains('is-on');
          group.querySelectorAll('.chip').forEach(c => { c.classList.remove('is-on'); c.setAttribute('aria-pressed', 'false'); });
          if (!wasOn) { chip.classList.add('is-on'); chip.setAttribute('aria-pressed', 'true'); }
        } else {
          chip.classList.toggle('is-on');
          chip.setAttribute('aria-pressed', chip.classList.contains('is-on') ? 'true' : 'false');
        }
        if (group && group.getAttribute('data-chip-group') === 'complaints') {
          const labels = Array.from(group.querySelectorAll('.chip.is-on')).map(c => c.getAttribute('data-val'));
          refreshComplaintNotes(container, labels);
        }
        if (group && group.getAttribute('data-chip-group') === 'moodTags') {
          const labels = Array.from(group.querySelectorAll('.chip.is-on')).map(c => c.getAttribute('data-val'));
          refreshMoodEffects(container, labels);
        }
        updatePreviews(container, date);
        save(container, date);
        return;
      }

      const del = ev.target.closest('[data-del-row]');
      if (del) {
        const row = del.closest('[data-row]');
        if (row) row.remove();
        updatePreviews(container, date);
        save(container, date);
        return;
      }

      const add = ev.target.closest('[data-add]');
      if (add) {
        const list = add.getAttribute('data-add');
        if (list === 'meds') {
          const host = container.querySelector('[data-list="meds"]');
          host.insertAdjacentHTML('beforeend', medRowHtml());
          const last = host.lastElementChild;
          const inp = last.querySelector('[data-mfield="name"]');
          if (inp) inp.focus();
        } else if (list === 'good') {
          const host = container.querySelector('[data-list="good"]');
          host.insertAdjacentHTML('beforeend', goodRowHtml('', false));
          const last = host.lastElementChild;
          const inp = last.querySelector('[data-lfield]');
          if (inp) inp.focus();
        } else {
          const host = container.querySelector('[data-list="' + list + '"]');
          const ph = list === 'good' ? 'Что хорошего было?' : 'Вопрос врачу';
          host.insertAdjacentHTML('beforeend', textRowHtml(list, '', ph));
          const last = host.lastElementChild;
          const inp = last.querySelector('[data-lfield]');
          if (inp) inp.focus();
        }
        save(container, date);
        return;
      }

      const goto = ev.target.closest('[data-goto]');
      if (goto) {
        const d = goto.getAttribute('data-goto');
        save(container, date);
        // саму навигацию выполнит глобальный обработчик в app.js
        return;
      }
    }, opts);
  }

  // не теряем последние введённые символы при уходе со страницы / сворачивании
  window.addEventListener('pagehide', flushPendingSave);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushPendingSave();
  });

  D.views = D.views || {};
  D.views.entry = { render, save, collect, flushPendingSave };
})();
