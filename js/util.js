/* Общие утилиты. Глобальный объект D — пространство имён приложения. */
(function () {
  'use strict';
  const D = (window.D = window.D || {});

  const MONTHS = ['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
  const MONTHS_NOM = ['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
  const WEEKDAYS = ['воскресенье','понедельник','вторник','среда','четверг','пятница','суббота'];
  const WEEKDAYS_SHORT = ['вс','пн','вт','ср','чт','пт','сб'];

  function pad(n) { return String(n).padStart(2, '0'); }

  /** Локальная дата в формате YYYY-MM-DD (без сдвигов UTC). */
  function toISO(d) {
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function parseISO(iso) {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  function todayISO() { return toISO(new Date()); }

  function addDays(iso, n) {
    const d = parseISO(iso);
    d.setDate(d.getDate() + n);
    return toISO(d);
  }

  /** Проверка, что строка — существующая календарная дата YYYY-MM-DD. */
  function isISODate(s) {
    if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    const d = parseISO(s);
    return !isNaN(d.getTime()) && toISO(d) === s;
  }

  function daysBetween(aISO, bISO) {
    return Math.round((parseISO(bISO) - parseISO(aISO)) / 86400000);
  }

  /** «17 декабря 2026» */
  function fmtDate(iso) {
    const d = parseISO(iso);
    return d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear();
  }

  /** «чт, 17 дек» */
  function fmtDateShort(iso) {
    const d = parseISO(iso);
    return WEEKDAYS_SHORT[d.getDay()] + ', ' + d.getDate() + ' ' + MONTHS[d.getMonth()].slice(0, 3);
  }

  function weekdayName(iso) { return WEEKDAYS[parseISO(iso).getDay()]; }

  function monthTitle(year, monthIndex) { return MONTHS_NOM[monthIndex] + ' ' + year; }

  /** «сегодня» / «вчера» / «5 дней назад» */
  function humanDay(iso) {
    const diff = daysBetween(iso, todayISO());
    if (diff === 0) return 'сегодня';
    if (diff === 1) return 'вчера';
    if (diff > 1 && diff < 7) return diff + ' дн. назад';
    return fmtDateShort(iso);
  }

  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function avg(arr) {
    const nums = arr.filter(v => typeof v === 'number' && isFinite(v));
    if (!nums.length) return null;
    return nums.reduce((a, b) => a + b, 0) / nums.length;
  }

  function round1(v) { return v == null ? null : Math.round(v * 10) / 10; }

  function median(arr) {
    const nums = arr.filter(v => typeof v === 'number' && isFinite(v)).sort((a, b) => a - b);
    if (!nums.length) return null;
    const m = Math.floor(nums.length / 2);
    return nums.length % 2 ? nums[m] : (nums[m - 1] + nums[m]) / 2;
  }

  /** Коэффициент корреляции Пирсона, null если мало данных. */
  function pearson(xs, ys) {
    const pairs = xs.map((x, i) => [x, ys[i]]).filter(([x, y]) =>
      typeof x === 'number' && isFinite(x) && typeof y === 'number' && isFinite(y));
    if (pairs.length < 4) return null;
    const n = pairs.length;
    const mx = pairs.reduce((a, p) => a + p[0], 0) / n;
    const my = pairs.reduce((a, p) => a + p[1], 0) / n;
    let num = 0, dx = 0, dy = 0;
    for (const [x, y] of pairs) {
      num += (x - mx) * (y - my);
      dx += (x - mx) ** 2;
      dy += (y - my) ** 2;
    }
    if (dx === 0 || dy === 0) return null;
    return num / Math.sqrt(dx * dy);
  }

  function plural(n, one, few, many) {
    const a = Math.abs(n) % 100;
    const b = a % 10;
    if (a > 10 && a < 20) return many;
    if (b > 1 && b < 5) return few;
    if (b === 1) return one;
    return many;
  }

  /** «7,5 ч» — русская запятая */
  function num(v, digits) {
    if (v == null || !isFinite(v)) return '—';
    const d = digits == null ? 1 : digits;
    return String(Math.round(v * Math.pow(10, d)) / Math.pow(10, d)).replace('.', ',');
  }

  /** Время «23:30» / «7.05» / «7» → минуты от полуночи; null, если не время. */
  function parseTime(s) {
    const m = String(s == null ? '' : s).trim().match(/^(\d{1,2})(?:[:.\s]?(\d{2}))?$/);
    if (!m) return null;
    const h = parseInt(m[1], 10);
    const min = m[2] ? parseInt(m[2], 10) : 0;
    if (h < 0 || h > 23 || min < 0 || min > 59) return null;
    return h * 60 + min;
  }

  /** Часы сна по времени засыпания и пробуждения (с переходом через полночь). */
  function sleepDuration(bed, wake) {
    const b = parseTime(bed), w = parseTime(wake);
    if (b == null || w == null) return null;
    let mins = w - b;
    if (mins <= 0) mins += 1440;
    if (mins >= 1440) return null;
    const hours = Math.round(mins / 15) / 4; // ближайшие 15 минут
    const h = Math.floor(mins / 60), m = mins % 60;
    const text = h ? (h + ' ч' + (m ? ' ' + m + ' мин' : '')) : (m + ' мин');
    return { minutes: mins, hours, h, m, text };
  }

  /** Ключ для сравнения заголовков тем: без регистра, ё → е, лишних пробелов. */
  function tagKey(s) {
    return String(s == null ? '' : s).trim().toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ');
  }

  const MOOD_DIR_LABELS = { better: 'улучшило', worse: 'ухудшило', mixed: 'по-разному' };
  const MOOD_DIR_SUMMARY = { better: 'улучшало', worse: 'ухудшало', mixed: 'по-разному' };

  /** «чаще ухудшало (9 из 12)» — по счётчикам направлений темы; при равенстве — «направления разделились (2 и 2)». */
  function moodDirSummary(dirs) {
    if (!dirs || typeof dirs !== 'object') return '';
    const keys = ['worse', 'better', 'mixed'];
    const counts = keys.map(k => Math.max(0, Number(dirs[k]) || 0));
    const total = counts.reduce((s, n) => s + n, 0);
    const bestN = Math.max.apply(null, counts);
    if (!total || !bestN) return '';
    const leaders = keys.filter((k, i) => counts[i] === bestN);
    if (leaders.length > 1) {
      return 'направления разделились (' + leaders.map(() => bestN).join(' и ') + ')';
    }
    return 'чаще ' + MOOD_DIR_SUMMARY[leaders[0]] + ' (' + bestN + ' из ' + total + ')';
  }

  /** Иконка корзины для строк-удалений — одинаковая во всех экранах. */
  function trashIcon() {
    return '<svg viewBox="0 0 24 24" width="18" height="18"><path fill="currentColor" d="M6 6h12v2H6V6Zm2 4h2v8H8v-8Zm6 0h2v8h-2v-8Z"/></svg>';
  }

  /** Подпись статуса сохранения: одна и та же на всех экранах с автосохранением. */
  function saveStateText(ok) {
    return ok === false ? 'Не сохранено' : 'Сохранено ✓';
  }

  /** Скрытые заголовки чипов из learning — всегда объект. */
  function hiddenTagsOf(learn) {
    return learn && learn.hiddenTags && typeof learn.hiddenTags === 'object' ? learn.hiddenTags : {};
  }

  /** Навигация по дням (стрелки ‹ › и дата) — общая для «Сегодня» и «Разбора дня». */
  function daynavHtml(kind, date, prev, next, canNext) {
    const isToday = date === todayISO();
    return '<div class="daynav">' +
      '<button type="button" class="nav-btn" data-goto="#/' + kind + '/' + prev + '" aria-label="Предыдущий день">‹</button>' +
      '<div class="daynav-center">' +
      '<div class="daynav-date">' + fmtDate(date) + '</div>' +
      '<div class="daynav-sub">' + weekdayName(date) + (isToday ? ' · сегодня' : ' · ' + humanDay(date)) + '</div>' +
      '</div>' +
      '<button type="button" class="nav-btn"' + (canNext ? ' data-goto="#/' + kind + '/' + next + '"' : ' disabled') + ' aria-label="Следующий день">›</button>' +
      '</div>';
  }

  /** Кнопки 0..max для шкалы; повторное нажатие снимает оценку. */
  function scoreRow(path, value, max, labels) {
    let html = '<div class="score-row" data-score-row data-score-path="' + esc(path) + '">';
    for (let i = 0; i <= max; i++) {
      const on = value === i;
      html += '<button type="button" class="score-btn' + (on ? ' is-on' : '') + '"' +
        ' data-score-path="' + esc(path) + '" data-score-val="' + i + '"' +
        ' aria-pressed="' + (on ? 'true' : 'false') + '">' + i + '</button>';
    }
    html += '</div>';
    if (labels && labels.length) {
      html += '<div class="row between" style="margin-top:4px"><small class="hint tiny" style="margin:0">' +
        esc(labels[0]) + '</small><small class="hint tiny" style="margin:0">' + esc(labels[1]) + '</small></div>';
    }
    return html;
  }

  /** Шкала с подписью и текущим значением. */
  function scaleHtml(opts) {
    const v = opts.value;
    const shown = v == null ? '—' : (opts.labelOf ? opts.labelOf(v) : String(v));
    return '<div class="scale" data-scale="' + esc(opts.path) + '">' +
      '<div class="scale-head">' +
      '<span class="scale-label">' + esc(opts.label) + '</span>' +
      '<span class="scale-val' + (v == null ? ' empty' : '') + '">' + esc(shown) + '</span>' +
      '</div>' +
      scoreRow(opts.path, v, opts.max, opts.ends) +
      (opts.hint ? '<p class="hint tiny">' + esc(opts.hint) + '</p>' : '') +
      '</div>';
  }

  /**
   * Чипы выбора: встроенные варианты + свои (их можно убрать крестиком).
   * opts: { key, base, custom, selected, attr, valAttr, path, placeholder, addInput }
   */
  function chipsHtml(opts) {
    const attr = opts.attr || 'data-chip';
    const valAttr = opts.valAttr || 'data-val';
    const sel = opts.selected || [];
    const base = opts.base || [];
    const custom = opts.custom || [];
    let html = '<div class="chips dense">';
    for (const v of base) {
      const on = sel.indexOf(v) >= 0;
      html += '<button type="button" class="chip' + (on ? ' is-on' : '') + '" ' +
        attr + '="' + esc(opts.path) + '" ' + valAttr + '="' + esc(v) + '" aria-pressed="' + (on ? 'true' : 'false') + '">' +
        esc(opts.labelOf ? opts.labelOf(v) : v) + '</button>';
    }
    for (const v of custom) {
      if (base.indexOf(v) >= 0) continue;
      const on = sel.indexOf(v) >= 0;
      html += '<span class="chip-wrap">' +
        '<button type="button" class="chip' + (on ? ' is-on' : '') + '" ' +
        attr + '="' + esc(opts.path) + '" ' + valAttr + '="' + esc(v) + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + esc(v) + '</button>' +
        '<button type="button" class="chip-x" data-cdel="' + esc(opts.key) + '" data-cdel-val="' + esc(v) + '" aria-label="Убрать вариант из списка">×</button>' +
        '</span>';
    }
    html += '</div>';
    if (opts.addInput !== false) {
      html += '<div class="row" style="margin-top:8px">' +
        '<input class="inp grow" type="text" maxlength="60" data-cadd-input="' + esc(opts.key) + '" placeholder="' + esc(opts.placeholder || 'Свой вариант') + '" aria-label="Свой вариант">' +
        '<button type="button" class="btn small" data-cadd="' + esc(opts.key) + '">Добавить</button></div>';
    }
    return html;
  }

  /**
   * Перед печатью: поля ввода и многострочные поля заменяются обычным текстом,
   * иначе в PDF попадают пустые рамки и серые подсказки. После печати всё возвращается.
   */
  function preparePrint() {
    if (document.body.hasAttribute('data-printing')) return;
    document.body.setAttribute('data-printing', '1');
    const added = [];
    document.querySelectorAll('textarea, input[type="text"], input[type="tel"]').forEach(el => {
      if (!el.value) return;
      const div = document.createElement('div');
      div.className = 'print-only';
      div.textContent = el.value || '';
      el.parentNode.insertBefore(div, el);
      added.push(div);
    });
    const cleanup = () => {
      added.forEach(d => d.remove());
      document.body.removeAttribute('data-printing');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    setTimeout(cleanup, 60000);
  }

  /** Разделы-режимы внутри одной вкладки. */
  const SEGMENTS = {
    itogi: [
      { route: '#/analysis', label: 'Мне' },
      { route: '#/report', label: 'Врачу' },
      { route: '#/visits', label: 'Приёмы' }
    ],
    istoriya: [
      { route: '#/history', label: 'Дни' },
      { route: '#/analysis', label: 'Итоги' },
      { route: '#/report', label: 'Врачу' },
      { route: '#/visits', label: 'Приёмы' }
    ],
    razbor: [
      { route: '#/triad', label: 'День' },
      { route: '#/chains', label: 'Ситуация' }
    ],
    opory: [
      { route: '#/ground', label: 'Ядро' },
      { route: '#/beliefs', label: 'Убеждения' },
      { route: '#/people', label: 'Люди' },
      { route: '#/mine', label: 'Моё' }
    ],
    pomosh: [
      { route: '#/help', label: 'Сейчас' },
      { route: '#/skills', label: 'Навыки' },
      { route: '#/plan', label: 'План' },
      { route: '#/close', label: 'Близкому' },
      { route: '#/doctor', label: 'Врачу' }
    ]
  };

  /** Переключатель режимов: один экран — несколько спокойных входов вместо отдельных вкладок. */
  function segSwitch(kind, active) {
    const items = SEGMENTS[kind] || [];
    return '<nav class="seg" aria-label="Разделы">' + items.map(it =>
      '<button type="button" class="seg-btn' + (it.route === active ? ' is-on' : '') + '"' +
      (it.route === active ? ' aria-current="page"' : '') +
      ' data-goto="' + it.route + '">' + esc(it.label) + '</button>').join('') + '</nav>';
  }

  D.util = {
    MONTHS, MONTHS_NOM, WEEKDAYS, WEEKDAYS_SHORT,
    SEGMENTS, segSwitch,
    trashIcon, saveStateText, hiddenTagsOf, daynavHtml,
    scoreRow, scaleHtml, chipsHtml, preparePrint,
    pad, toISO, parseISO, todayISO, addDays, isISODate, daysBetween,
    fmtDate, fmtDateShort, weekdayName, monthTitle, humanDay,
    clamp, esc, uid, avg, median, round1, pearson, plural, num,
    parseTime, sleepDuration,
    tagKey, MOOD_DIR_LABELS, MOOD_DIR_SUMMARY, moodDirSummary
  };
})();
