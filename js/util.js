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

  function debounce(fn, ms) {
    let t = null;
    return function (...args) {
      clearTimeout(t);
      t = setTimeout(() => fn.apply(this, args), ms);
    };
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

  D.util = {
    MONTHS, MONTHS_NOM, WEEKDAYS, WEEKDAYS_SHORT,
    pad, toISO, parseISO, todayISO, addDays, isISODate, daysBetween,
    fmtDate, fmtDateShort, weekdayName, monthTitle, humanDay,
    clamp, esc, uid, avg, median, round1, pearson, debounce, plural, num
  };
})();
