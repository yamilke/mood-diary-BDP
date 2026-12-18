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
    'sleep.hours': { min: 0, max: 14, step: 0.5, label: 'Сколько часов сна' },
    'sleep.quality': { min: 1, max: 5, step: 1, label: 'Качество сна' },
    'sleep.awakenings': { min: 0, max: 10, step: 1, label: 'Пробуждений за ночь' }
  };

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

  function sliderHtml(path, value, opts) {
    const def = sliderDefs[path];
    opts = opts || {};
    const empty = value == null || value === '';
    const pos = empty ? Math.round((def.min + def.max) / 2) : value;
    const pct = U.clamp((pos - def.min) / (def.max - def.min), 0, 1) * 100;
    return '' +
      '<div class="slider" data-slider="' + path + '">' +
      '<div class="slider-top' + (opts.hideLabel ? ' is-bare' : '') + '">' +
      (opts.hideLabel ? '' : '<span class="slider-label">' + U.esc(def.label) + '</span>') +
      '<span class="slider-val' + (empty ? ' is-empty' : '') + '" data-val>' + (empty ? '—' : U.num(pos, def.step < 1 ? 1 : 0)) + '</span>' +
      '</div>' +
      '<input type="range" min="' + def.min + '" max="' + def.max + '" step="' + def.step + '" value="' + pos + '" ' +
      'style="--pct:' + pct.toFixed(1) + '%" ' +
      'data-field="' + path + '" class="' + (empty ? 'is-empty' : '') + '" aria-label="' + U.esc(def.label) + '">' +
      '<div class="slider-scale"><span>' + def.min + '</span><span>' + def.max + '</span></div>' +
      '</div>';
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
    return '<details class="card" data-section="' + id + '"' + (open ? ' open' : '') + '>' +
      '<summary><span class="card-title">' + title + '</span>' +
      '<span class="card-preview" data-preview="' + id + '">' + U.esc(preview || '') + '</span>' +
      '</summary>' +
      '<div class="card-body">' + body + '</div>' +
      '</details>';
  }

  function subSection(id, title, preview, body, open) {
    return '<details class="subcard" data-section="' + id + '"' + (open ? ' open' : '') + '>' +
      '<summary><span class="card-title">' + title + '</span>' +
      '<span class="card-preview" data-preview="' + id + '">' + U.esc(preview || '') + '</span>' +
      '</summary>' +
      '<div class="subcard-body">' + body + '</div>' +
      '</details>';
  }

  function textarea(field, value, placeholder, rows) {
    return '<textarea class="inp ta" data-field="' + field + '" rows="' + (rows || 3) + '" placeholder="' +
      U.esc(placeholder || '') + '">' + U.esc(value || '') + '</textarea>';
  }

  function medRowHtml(m) {
    m = m || { id: U.uid(), name: '', dose: '', time: '', effect: '' };
    const effects = D.data.medEffects;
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
      chipGroup('med.effect', effects, m.effect ? [m.effect] : [], { small: true, single: true }) +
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

  /* ---------- проявления: свои пункты и пояснения «почему / как» ---------- */

  function symptomOptions() {
    const learn = S().learning();
    const hidden = new Set((learn.hiddenSymptoms || []).map(x => String(x).toLowerCase()));
    const seen = new Set();
    const out = [];
    const add = (label) => {
      const t = String(label || '').trim();
      const key = t.toLowerCase();
      if (!t || seen.has(key) || hidden.has(key)) return;
      seen.add(key);
      out.push(t);
    };
    (D.data.defaultSymptoms || []).forEach(add);
    (learn.customSymptoms || []).forEach(add);
    return out;
  }

  function symptomOptionsWith(selected) {
    const opts = symptomOptions();
    const seen = new Set(opts.map(x => x.toLowerCase()));
    const extra = (selected || []).filter(x => x && !seen.has(String(x).toLowerCase()));
    return opts.concat(extra);
  }

  function symptomDetailsFromDom(container) {
    const map = {};
    container.querySelectorAll('[data-sym-follow]').forEach(box => {
      const label = box.getAttribute('data-sym-follow');
      const whyEl = box.querySelector('[data-sym-why]');
      const howEl = box.querySelector('[data-sym-how]');
      const why = whyEl ? whyEl.value : '';
      const how = howEl ? howEl.value : '';
      if (label && (why.trim() || how.trim())) map[label] = { why, how };
    });
    return map;
  }

  function symptomFollowupsHtml(labels, details) {
    if (!labels || !labels.length) return '';
    return '<div class="q">Почему и как проявляется?</div>' + labels.map(label => {
      const d = (details && details[label]) || {};
      return '<div class="sym-follow" data-sym-follow="' + U.esc(label) + '">' +
        '<div class="sym-follow-title">' + U.esc(label) + '</div>' +
        '<label class="field"><span>Почему?</span>' +
        '<input class="inp" data-sym-why placeholder="Из-за чего или отчего, по-твоему?" value="' + U.esc(d.why || '') + '"></label>' +
        '<label class="field"><span>Как проявляется?</span>' +
        '<input class="inp" data-sym-how placeholder="Что заметил(а), что делаешь?" value="' + U.esc(d.how || '') + '"></label>' +
        '</div>';
    }).join('');
  }

  const TAG_GROUPS = {
    moodTags: { defaults: () => D.data.moodTags, limit: 8, placeholder: 'Например: семья' },
    anxietyTags: { defaults: () => D.data.anxietyTags, limit: 7, placeholder: 'Например: семья' },
    anxietyBody: { defaults: () => D.data.anxietyBody, limit: 6, placeholder: 'Например: ком в горле' }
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
      learn.customTags = { moodTags: [], anxietyTags: [], anxietyBody: [] };
    }
    if (!learn.hiddenTags || typeof learn.hiddenTags !== 'object' || Array.isArray(learn.hiddenTags)) {
      learn.hiddenTags = { moodTags: [], anxietyTags: [], anxietyBody: [] };
    }
    for (const g of Object.keys(TAG_GROUPS)) {
      if (!Array.isArray(learn.customTags[g])) learn.customTags[g] = [];
      if (!Array.isArray(learn.hiddenTags[g])) learn.hiddenTags[g] = [];
    }
    return learn;
  }

  function tagOptionsWith(group, selected) {
    const meta = TAG_GROUPS[group];
    const hidden = new Set(hiddenTagsFor(group).map(x => String(x).toLowerCase()));
    const out = [];
    const seen = new Set();
    const add = x => {
      const t = String(x || '').trim();
      const key = t.toLowerCase();
      if (!t || seen.has(key)) return;
      seen.add(key);
      out.push(t);
    };
    (meta.defaults() || []).forEach(x => { if (!hidden.has(String(x).toLowerCase())) add(x); });
    customTagsFor(group).forEach(x => { if (!hidden.has(String(x).toLowerCase())) add(x); });
    (selected || []).forEach(add);
    return out;
  }

  function tagEditorHtml(group) {
    const options = tagOptionsWith(group, []);
    const hidden = hiddenTagsFor(group);
    const rows = options.map(label =>
      '<div class="sym-editor-row"><span>' + U.esc(label) + '</span>' +
      '<button type="button" class="mini-btn" data-tag-remove="' + U.esc(label) + '" data-tag-group="' + group + '">убрать</button></div>'
    ).join('');
    return '<p class="hint">Убери лишние заголовки или добавь свои — список сохранится на телефоне.</p>' +
      '<div class="sym-editor-list">' + (rows || '<p class="hint">Список пуст — добавь свой вариант.</p>') + '</div>' +
      (hidden.length ? '<button type="button" class="mini-btn" data-tag-reset="' + group + '">Вернуть стандартные</button>' : '');
  }

  function chipAddHtml(group) {
    const meta = TAG_GROUPS[group];
    return '<div class="chip-add no-print">' +
      '<div class="sym-actions">' +
      '<button type="button" class="mini-btn" data-chip-add-toggle="' + group + '">+ Свой вариант</button>' +
      '<button type="button" class="mini-btn" data-tag-edit-toggle="' + group + '">Настроить</button>' +
      '</div>' +
      '<div class="chip-add-box" data-chip-add-box="' + group + '" hidden>' +
      '<div class="row-line"><input class="inp" data-chip-new="' + group + '" placeholder="' + U.esc(meta.placeholder) + '">' +
      '<button type="button" class="btn primary" data-chip-add-save="' + group + '">Добавить</button></div></div>' +
      '<div class="sym-editor tag-editor" data-tag-editor="' + group + '" hidden>' + tagEditorHtml(group) + '</div>' +
      '</div>';
  }

  function refreshTagGroup(container, group, selected) {
    const meta = TAG_GROUPS[group];
    const old = container.querySelector('[data-chip-group="' + group + '"]');
    if (!old) return;
    const opts = tagOptionsWith(group, selected);
    old.outerHTML = chipGroup(group, opts, selected || [], { limit: meta.limit });
    const ed = container.querySelector('[data-tag-editor="' + group + '"]');
    if (ed) ed.innerHTML = tagEditorHtml(group);
  }

  function symptomEditorHtml() {
    const learn = S().learning();
    const options = symptomOptions();
    const hidden = learn.hiddenSymptoms || [];
    const rows = options.map(label =>
      '<div class="sym-editor-row"><span>' + U.esc(label) + '</span>' +
      '<button type="button" class="mini-btn" data-sym-remove="' + U.esc(label) + '">убрать</button></div>'
    ).join('');
    return '<p class="hint">Убери лишние пункты или добавь свои — список сохранится на телефоне.</p>' +
      '<div class="sym-editor-list">' + (rows || '<p class="hint">Список пуст — добавь свой пункт.</p>') + '</div>' +
      (hidden.length ? '<button type="button" class="mini-btn" data-sym-reset>Вернуть стандартные</button>' : '');
  }

  function refreshSymptomUi(container, date, selected, details) {
    const chipsEl = container.querySelector('[data-symptom-chips]');
    if (chipsEl) chipsEl.innerHTML = chipGroup('symptoms', symptomOptionsWith(selected), selected || []);
    const editorEl = container.querySelector('[data-sym-editor]');
    if (editorEl) editorEl.innerHTML = symptomEditorHtml();
    const followEl = container.querySelector('[data-sym-followups]');
    if (followEl) followEl.innerHTML = symptomFollowupsHtml(selected || [], details || {});
    updatePreviews(container, date);
    save(container, date);
  }

  /* ---------- рендер ---------- */

  function render(container, date, signal) {
    const e = S().entry(date);
    const isToday = date === U.todayISO();
    const prev = U.addDays(date, -1);
    const next = U.addDays(date, 1);
    const canNext = next <= U.todayISO();

    const trim = (s, n) => { s = (s || '').trim().replace(/\s+/g, ' '); return s.length > n ? s.slice(0, n) + '…' : s; };
    const moodPreview = [e.moodTags.slice(0, 2).join(', '), trim(e.moodWhy, 30)].filter(Boolean).join(' · ');
    const anxPreview = [e.anxietyTags.slice(0, 2).join(', '), e.anxietyBody.slice(0, 1).join('')].filter(Boolean).join(' · ');
    const complaintsPreview = [e.anxietyTags[0], e.anxietyBody[0], e.symptoms[0]].filter(Boolean).slice(0, 2).join(' · ');
    const extraPreview = [e.energy != null ? 'энергия ' + e.energy : '', e.panic ? 'паника' : ''].filter(Boolean).join(' · ');
    const sleepPreview = e.sleep.hours != null ? U.num(e.sleep.hours) + ' ч' : '';
    const medPreview = e.meds.length ? e.meds.map(m => m.name).filter(Boolean).join(', ') : '';
    const goodPreview = e.good.filter(Boolean).length
      ? (e.goodStarred && e.goodStarred.length ? '★ ' + e.goodStarred.length + ' · ' : '') + trim(e.good.filter(Boolean)[0], 26)
      : '';
    const symPreview = e.symptoms.length ? e.symptoms.slice(0, 2).join(', ') : '';
    const qPreview = e.questions.filter(Boolean).length ? e.questions.filter(Boolean).length + ' шт.' : '';

    const html = '' +
      '<div class="daynav">' +
      '<button type="button" class="nav-btn" data-goto="#/entry/' + prev + '" aria-label="Предыдущий день">‹</button>' +
      '<div class="daynav-center">' +
      '<div class="daynav-date">' + U.fmtDate(date) + '</div>' +
      '<div class="daynav-sub">' + U.weekdayName(date) + (isToday ? ' · сегодня' : ' · ' + U.humanDay(date)) + '</div>' +
      '</div>' +
      '<button type="button" class="nav-btn"' + (canNext ? ' data-goto="#/entry/' + next + '"' : ' disabled') + ' aria-label="Следующий день">›</button>' +
      '</div>' +

      '<datalist id="medList">' + S().settings().meds.map(m => '<option value="' + U.esc(m.name) + '">').join('') + '</datalist>' +

      '<div class="card card-static">' +
      '<div class="card-head"><span class="card-title">Как ты сегодня?</span>' +
      '<span class="card-preview savestate" data-savestate>автосохранение</span></div>' +
      '<div class="card-body">' +
      sliderHtml('mood', e.mood) +
      sliderHtml('anxiety', e.anxiety) +
      '</div></div>' +

      section('mood', 'Настроение и что повлияло', moodPreview,
        chipGroup('moodTags', tagOptionsWith('moodTags', e.moodTags), e.moodTags, { limit: 8 }) +
        chipAddHtml('moodTags') +
        '<p class="hint guide-hint">Мягкие вопросы: что случилось? что ты почувствовал(а)? что помогло бы?</p>' +
        textarea('moodWhy', e.moodWhy, 'Почему такое настроение? Что было хорошего или плохого?', 2),
        false) +

      section('sleep', 'Сон', sleepPreview,
        sliderHtml('sleep.hours', e.sleep.hours) +
        '<div class="row-line">' +
        '<label class="field"><span>Лёг</span><input class="inp" data-field="sleep.bed" placeholder="23:30" value="' + U.esc(e.sleep.bed) + '"></label>' +
        '<label class="field"><span>Встал</span><input class="inp" data-field="sleep.wake" placeholder="07:00" value="' + U.esc(e.sleep.wake) + '"></label>' +
        '</div>' +
        sliderHtml('sleep.awakenings', e.sleep.awakenings) +
        sliderHtml('sleep.quality', e.sleep.quality) +
        '<div class="q">Помнишь сон?</div>' +
        chipGroup('sleep.remember', D.data.dreamMemory, e.sleep.remember ? [e.sleep.remember] : [], { single: true, small: true }) +
        textarea('sleep.dream', e.sleep.dream, 'Что снилось? Опиши сюжет, людей, ощущения', 3),
        false) +

      section('diary', 'Свободный дневник', '',
        '<p class="hint">Пиши как есть, без правил. Приложение ищет в тексте упоминания побочек и состояний и предлагает вопросы врачу.</p>' +
        textarea('diary', e.diary, 'Мысли, события, что тревожит, что помогло…', 8),
        false) +

      section('meds', 'Лекарства', medPreview,
        '<div data-list="meds">' + (e.meds.length ? e.meds.map(medRowHtml).join('') : '') + '</div>' +
        '<button type="button" class="add-btn" data-add="meds">+ Добавить приём</button>',
        false) +

      section('complaints', 'Жалобы', complaintsPreview,
        '<p class="hint">Заголовки — это только темы. Допиши своими словами, что плохого случилось и что хорошего; алгоритм учитывает выбранные темы и учится на повторяющихся словах.</p>' +
        subSection('anxiety', 'Тревога: причины и проявления', anxPreview,
          '<div class="q">Из-за чего тревога?</div>' +
          chipGroup('anxietyTags', tagOptionsWith('anxietyTags', e.anxietyTags), e.anxietyTags, { limit: 7 }) +
          chipAddHtml('anxietyTags') +
          '<div class="q">Как проявляется в теле?</div>' +
          chipGroup('anxietyBody', tagOptionsWith('anxietyBody', e.anxietyBody), e.anxietyBody, { limit: 6 }) +
          chipAddHtml('anxietyBody') +
          '<div class="guide-questions">' +
          '<div class="q">Мягкие вопросы к себе</div>' +
          textarea('anxietyWhy', e.anxietyWhy, 'Что тревожит? Опиши ситуацию своими словами', 2) +
          textarea('anxietyThoughts', e.anxietyThoughts, 'Какие мысли или предположения приходят в голову?', 2) +
          textarea('anxietyHelp', e.anxietyHelp, 'Что могло бы немного поддержать или помочь прямо сейчас?', 2) +
          '</div>',
          false) +
        subSection('symptoms', 'Проявления: что беспокоит и как', symPreview,
          '<p class="hint">Отметь, что было. Для каждого пункта появится форма «почему?» и «как проявляется?». Список можно дополнить или сократить.</p>' +
          '<div data-symptom-chips>' + chipGroup('symptoms', symptomOptionsWith(e.symptoms), e.symptoms) + '</div>' +
          '<div class="sym-actions no-print">' +
          '<button type="button" class="mini-btn" data-sym-edit-toggle>Настроить</button>' +
          '<button type="button" class="mini-btn accent" data-sym-add-toggle>+ Своё проявление</button>' +
          '</div>' +
          '<div class="sym-editor" data-sym-editor hidden>' + symptomEditorHtml() + '</div>' +
          '<div class="sym-add" data-sym-add hidden>' +
          '<div class="row-line"><input class="inp" data-sym-new placeholder="Например: рассеянность">' +
          '<button type="button" class="btn primary" data-sym-add-save>Добавить</button></div></div>' +
          '<div class="sym-followups" data-sym-followups>' + symptomFollowupsHtml(e.symptoms, e.symptomDetails) + '</div>',
          false),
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

      section('extra', 'Дополнительно', extraPreview,
        sliderHtml('energy', e.energy) +
        sliderHtml('irritability', e.irritability) +
        '<div class="q">Аппетит</div>' +
        chipGroup('appetite', D.data.appetites, e.appetite ? [e.appetite] : [], { single: true, small: true }) +
        '<label class="checkline"><input type="checkbox" data-field="panic"' + (e.panic ? ' checked' : '') + '>' +
        '<span>Был панический эпизод</span></label>' +
        textarea('panicNote', e.panicNote, 'Если был — как прошёл, сколько длился', 2),
        false);

    container.innerHTML = html;
    bind(container, date, signal);
    updatePreviews(container, date);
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
      if (group === 'med.effect') return; // обрабатывается в строках
      if (single) setPath(e, group, vals[0] || '');
      else setPath(e, group, vals);
    });

    // проявления: пояснения «почему / как» только для выбранных пунктов
    e.symptoms = e.symptoms.filter(Boolean);
    const details = {};
    container.querySelectorAll('[data-sym-follow]').forEach(box => {
      const label = box.getAttribute('data-sym-follow');
      if (!label || !e.symptoms.includes(label)) return;
      const why = box.querySelector('[data-sym-why]');
      const how = box.querySelector('[data-sym-how]');
      const d = { why: why ? why.value : '', how: how ? how.value : '' };
      if (d.why.trim() || d.how.trim()) details[label] = d;
    });
    e.symptomDetails = details;

    // лекарства
    e.meds = Array.from(container.querySelectorAll('[data-row="med"]')).map(row => {
      const name = row.querySelector('[data-mfield="name"]').value;
      const dose = row.querySelector('[data-mfield="dose"]').value;
      const time = row.querySelector('[data-mfield="time"]').value;
      const on = row.querySelector('[data-chip="med.effect"].is-on');
      return {
        id: row.getAttribute('data-id') || U.uid(),
        name, dose, time,
        effect: on ? on.getAttribute('data-val') : ''
      };
    }).filter(m => m.name.trim() || m.dose.trim() || m.time.trim() || m.effect);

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
    return e;
  }

  /* ---------- превью и состояние ---------- */

  function updatePreviews(container, date) {
    const e = collect(container, date);
    const set = (id, text) => {
      const el = container.querySelector('[data-preview="' + id + '"]');
      if (el) el.textContent = text || '';
    };
    const trim = (s, n) => { s = (s || '').trim().replace(/\s+/g, ' '); return s.length > n ? s.slice(0, n) + '…' : s; };
    set('mood', [e.moodTags.slice(0, 2).join(', '), trim(e.moodWhy, 30)].filter(Boolean).join(' · '));
    set('anxiety', [e.anxietyTags.slice(0, 2).join(', '), e.anxietyBody.slice(0, 1).join('')].filter(Boolean).join(' · '));
    set('complaints', [e.anxietyTags[0], e.anxietyBody[0], e.symptoms[0]].filter(Boolean).slice(0, 2).join(' · '));
    set('sleep', e.sleep.hours != null ? U.num(e.sleep.hours) + ' ч' +
      (e.sleep.awakenings != null ? ' · ' + e.sleep.awakenings + ' проб.' : '') : '');
    set('meds', e.meds.map(m => m.name).filter(Boolean).join(', '));
    set('good', e.good.length
      ? (e.goodStarred.length ? '★ ' + e.goodStarred.length + ' · ' : '') + trim((e.goodStarred[0] || e.good[0]), 26)
      : '');
    set('symptoms', e.symptoms.slice(0, 2).join(', '));
    set('questions', e.questions.length ? e.questions.length + ' ' + U.plural(e.questions.length, 'вопрос', 'вопроса', 'вопросов') : '');
    set('extra', [
      e.energy != null ? 'энергия ' + e.energy : '',
      e.panic ? 'паника' : ''
    ].filter(Boolean).join(' · '));
  }

  /* ---------- сохранение ---------- */

  function scheduleSave(container, date) { save(container, date); }

  function save(container, date) {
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
    };

    const onInput = ev => {
      const el = ev.target;
      if (el.matches('[data-sym-new], [data-chip-new]')) return;
      if (el.matches('input[type="range"]')) markRange(el);
      updatePreviews(container, date);
      scheduleSave(container, date);
    };

    const opts = { signal };
    container.addEventListener('input', onInput, opts);
    container.addEventListener('change', onInput, opts);
    container.addEventListener('keydown', ev => {
      if (ev.key !== 'Enter') return;
      if (ev.target.matches('[data-sym-new]')) {
        ev.preventDefault();
        const btn = container.querySelector('[data-sym-add-save]');
        if (btn) btn.click();
      } else if (ev.target.matches('[data-chip-new]')) {
        ev.preventDefault();
        const group = ev.target.getAttribute('data-chip-new');
        const btn = container.querySelector('[data-chip-add-save="' + group + '"]');
        if (btn) btn.click();
      }
    }, opts);

    container.addEventListener('click', ev => {
      // тап по ползунку без сдвига (значение осталось на середине) тоже фиксируем
      const emptyRange = ev.target.closest('input[type="range"].is-empty');
      if (emptyRange) {
        markRange(emptyRange);
        updatePreviews(container, date);
        scheduleSave(container, date);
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
        scheduleSave(container, date);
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
        scheduleSave(container, date);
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
        scheduleSave(container, date);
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
        const box = container.querySelector('[data-chip-add-box="' + group + '"]');
        const inp = box && box.querySelector('[data-chip-new]');
        const raw = inp ? inp.value.trim() : '';
        if (!raw) { if (inp) inp.focus(); return; }
        const existing = tagOptionsWith(group, []).find(x => x.toLowerCase() === raw.toLowerCase());
        const selected = Array.from(container.querySelectorAll('[data-chip-group="' + group + '"] .chip.is-on')).map(c => c.getAttribute('data-val'));
        if (existing) {
          if (!selected.some(x => x.toLowerCase() === existing.toLowerCase())) selected.push(existing);
          if (inp) inp.value = '';
          if (box) box.hidden = true;
          refreshTagGroup(container, group, selected);
          updatePreviews(container, date);
          scheduleSave(container, date);
          D.toast('Уже есть в списке — отметил(а)');
          return;
        }
        const learn = ensureTagContainers();
        learn.hiddenTags[group] = learn.hiddenTags[group].filter(x => x.toLowerCase() !== raw.toLowerCase());
        learn.customTags[group].push(raw);
        selected.push(raw);
        S().save();
        if (inp) inp.value = '';
        if (box) box.hidden = true;
        refreshTagGroup(container, group, selected);
        updatePreviews(container, date);
        scheduleSave(container, date);
        D.toast('Добавлено: ' + raw);
        return;
      }

      const symEditToggle = ev.target.closest('[data-sym-edit-toggle]');
      if (symEditToggle) {
        const ed = container.querySelector('[data-sym-editor]');
        if (ed) ed.hidden = !ed.hidden;
        return;
      }

      const symAddToggle = ev.target.closest('[data-sym-add-toggle]');
      if (symAddToggle) {
        const box = container.querySelector('[data-sym-add]');
        if (box) {
          box.hidden = !box.hidden;
          if (!box.hidden) {
            const inp = box.querySelector('[data-sym-new]');
            if (inp) inp.focus();
          }
        }
        return;
      }

      const symRemove = ev.target.closest('[data-sym-remove]');
      if (symRemove) {
        const label = symRemove.getAttribute('data-sym-remove') || '';
        const learn = S().learning();
        const selected = Array.from(container.querySelectorAll('[data-symptom-chips] .chip.is-on')).map(c => c.getAttribute('data-val'));
        const details = symptomDetailsFromDom(container);
        const isDefault = (D.data.defaultSymptoms || []).some(x => x.toLowerCase() === label.toLowerCase());
        if (isDefault) {
          if (!learn.hiddenSymptoms.some(x => x.toLowerCase() === label.toLowerCase())) learn.hiddenSymptoms.push(label);
        }
        learn.customSymptoms = learn.customSymptoms.filter(x => x.toLowerCase() !== label.toLowerCase());
        S().save();
        refreshSymptomUi(container, date, selected.filter(x => x.toLowerCase() !== label.toLowerCase()), details);
        D.toast('Пункт убран из списка');
        return;
      }

      const symReset = ev.target.closest('[data-sym-reset]');
      if (symReset) {
        const learn = S().learning();
        learn.hiddenSymptoms = [];
        S().save();
        const selected = Array.from(container.querySelectorAll('[data-symptom-chips] .chip.is-on')).map(c => c.getAttribute('data-val'));
        const details = symptomDetailsFromDom(container);
        refreshSymptomUi(container, date, selected, details);
        D.toast('Стандартные пункты возвращены');
        return;
      }

      const symAddSave = ev.target.closest('[data-sym-add-save]');
      if (symAddSave) {
        const box = container.querySelector('[data-sym-add]');
        const inp = box && box.querySelector('[data-sym-new]');
        const label = inp ? inp.value.trim() : '';
        if (!label) { if (inp) inp.focus(); return; }
        const lower = label.toLowerCase();
        if (symptomOptions().some(x => x.toLowerCase() === lower)) {
          D.toast('Такой пункт уже есть');
          return;
        }
        const learn = S().learning();
        const selected = Array.from(container.querySelectorAll('[data-symptom-chips] .chip.is-on')).map(c => c.getAttribute('data-val'));
        const details = symptomDetailsFromDom(container);
        learn.hiddenSymptoms = learn.hiddenSymptoms.filter(x => x.toLowerCase() !== lower);
        if (!learn.customSymptoms.some(x => x.toLowerCase() === lower)) learn.customSymptoms.push(label);
        if (!selected.some(x => x.toLowerCase() === lower)) selected.push(label);
        S().save();
        if (inp) inp.value = '';
        if (box) box.hidden = true;
        refreshSymptomUi(container, date, selected, details);
        D.toast('Добавлено: ' + label);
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
        if (group && group.getAttribute('data-chip-group') === 'symptoms') {
          const labels = Array.from(group.querySelectorAll('.chip.is-on')).map(c => c.getAttribute('data-val'));
          const details = symptomDetailsFromDom(container);
          const followEl = container.querySelector('[data-sym-followups]');
          if (followEl) followEl.innerHTML = symptomFollowupsHtml(labels, details);
        }
        updatePreviews(container, date);
        scheduleSave(container, date);
        return;
      }

      const del = ev.target.closest('[data-del-row]');
      if (del) {
        const row = del.closest('[data-row]');
        if (row) row.remove();
        updatePreviews(container, date);
        scheduleSave(container, date);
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
        scheduleSave(container, date);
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

  D.views = D.views || {};
  D.views.entry = { render, save, collect };
})();
