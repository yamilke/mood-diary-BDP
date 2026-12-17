/* Экран записи дня. Форма с автосохранением. */
(function () {
  'use strict';
  const D = (window.D = window.D || {});
  const U = D.util;
  const S = () => D.store;

  const sliderDefs = {
    mood: { min: 1, max: 10, step: 1, label: 'Настроение' },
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
    const extraPreview = [e.energy != null ? 'энергия ' + e.energy : '', e.panic ? 'паника' : ''].filter(Boolean).join(' · ');
    const sleepPreview = e.sleep.hours != null ? U.num(e.sleep.hours) + ' ч' : '';
    const medPreview = e.meds.length ? e.meds.map(m => m.name).filter(Boolean).join(', ') : '';
    const goodPreview = e.good.filter(Boolean).length ? trim(e.good.filter(Boolean)[0], 30) : '';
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

      section('mood', 'Настроение: что повлияло', moodPreview,
        chipGroup('moodTags', D.data.moodTags, e.moodTags, { limit: 8 }) +
        textarea('moodWhy', e.moodWhy, 'Почему такое настроение? Что было хорошего или плохого?', 2),
        false) +

      section('anxiety', 'Тревога: что и как', anxPreview,
        '<div class="q">Из-за чего тревога?</div>' +
        chipGroup('anxietyTags', D.data.anxietyTags, e.anxietyTags, { limit: 7 }) +
        '<div class="q">Как проявляется в теле?</div>' +
        chipGroup('anxietyBody', D.data.anxietyBody, e.anxietyBody, { limit: 6 }) +
        textarea('anxietyWhy', e.anxietyWhy, 'Опиши, что тревожило и как это ощущалось', 2),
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

      section('meds', 'Лекарства', medPreview,
        '<div data-list="meds">' + (e.meds.length ? e.meds.map(medRowHtml).join('') : '') + '</div>' +
        '<button type="button" class="add-btn" data-add="meds">+ Добавить приём</button>',
        false) +

      section('good', 'Хорошие моменты', goodPreview,
        '<p class="hint">Даже мелочи: прогулка, вкусная еда, разговор, что-то получилось.</p>' +
        '<div data-list="good">' + (e.good.length ? e.good.map(g => textRowHtml('good', g, 'Что хорошего было?')).join('') : '') + '</div>' +
        '<button type="button" class="add-btn" data-add="good">+ Добавить</button>',
        false) +

      section('diary', 'Свободный дневник', '',
        '<p class="hint">Пиши как есть, без правил. Приложение ищет в тексте упоминания побочек и состояний и предлагает вопросы врачу.</p>' +
        textarea('diary', e.diary, 'Мысли, события, что тревожит, что помогло…', 8),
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
    e.good = Array.from(container.querySelectorAll('[data-lfield="good"]')).map(i => i.value).filter(v => v.trim());
    e.questions = Array.from(container.querySelectorAll('[data-lfield="questions"]')).map(i => i.value).filter(v => v.trim());

    // сохраняем id/дату создания
    if (cur.updatedAt) e.updatedAt = cur.updatedAt;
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
    set('sleep', e.sleep.hours != null ? U.num(e.sleep.hours) + ' ч' +
      (e.sleep.awakenings != null ? ' · ' + e.sleep.awakenings + ' проб.' : '') : '');
    set('meds', e.meds.map(m => m.name).filter(Boolean).join(', '));
    set('good', e.good.length ? trim(e.good[0], 30) : '');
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
    if (st) st.textContent = 'Сохранено ✓';
  }

  /* ---------- события ---------- */

  function bind(container, date, signal) {
    const onInput = ev => {
      const el = ev.target;
      if (el.matches('input[type="range"]')) {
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
      }
      updatePreviews(container, date);
      scheduleSave(container, date);
    };

    const opts = { signal };
    container.addEventListener('input', onInput, opts);
    container.addEventListener('change', onInput, opts);

    container.addEventListener('click', ev => {
      const more = ev.target.closest('[data-chips-more]');
      if (more) {
        const group = more.closest('[data-chip-group]');
        const expanded = group.classList.toggle('is-expanded');
        more.textContent = expanded ? 'свернуть' : more.getAttribute('data-more-label');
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
