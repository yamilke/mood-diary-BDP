/* Экран истории: список записей и переход к любому дню. */
(function () {
  'use strict';
  const D = (window.D = window.D || {});
  const U = D.util;

  function moodClass(v) {
    if (v == null) return '';
    return v >= 7 ? 'tone-good' : v >= 4 ? 'tone-mid' : 'tone-bad';
  }

  function preview(e) {
    const bits = [];
    if (e.mood != null) bits.push('<span class="pill ' + moodClass(e.mood) + '">настр. ' + e.mood + '/10</span>');
    if (e.anxiety != null) bits.push('<span class="pill ' + (e.anxiety >= 6 ? 'tone-bad' : e.anxiety >= 3 ? 'tone-mid' : 'tone-good') + '">тревога ' + e.anxiety + '/10</span>');
    if (e.sleep && e.sleep.hours != null) bits.push('<span class="pill">сон ' + U.num(e.sleep.hours) + ' ч</span>');
    if (e.panic) bits.push('<span class="pill tone-bad">паника</span>');
    return bits.join('');
  }

  function render(container, signal) {
    const dates = D.store.dates().filter(d => D.store.hasEntry(d));
    const today = U.todayISO();

    let html = '<div class="view-head"><h1>История</h1>' +
      '<p class="sub">' + (dates.length ? 'Записей: ' + dates.length : 'Пока пусто') + '</p></div>';

    // переход к произвольной дате
    html += '<div class="card jump-card"><label class="field"><span>Открыть день</span>' +
      '<input type="date" class="inp" id="jumpDate" value="' + today + '" max="' + today + '"></label>' +
      '<button type="button" class="btn" id="jumpBtn">Открыть</button></div>';

    if (!dates.length) {
      html += '<div class="empty"><div class="empty-ico">📝</div>' +
        '<h2>Здесь появятся твои записи</h2>' +
        '<p>Заполняй дневник каждый день — даже по 1 минуте. Потом всё это превратится в отчёт для врача.</p>' +
        '<button type="button" class="btn primary" data-goto="#/today">Заполнить сегодня</button></div>';
      container.innerHTML = html;
      bind(container, signal);
      return;
    }

    let lastMonth = '';
    html += '<div class="hist-list">';
    for (const d of dates) {
      const e = D.store.entry(d);
      const dt = U.parseISO(d);
      const monthKey = dt.getFullYear() + '-' + dt.getMonth();
      if (monthKey !== lastMonth) {
        lastMonth = monthKey;
        html += '<div class="month-sep">' + U.monthTitle(dt.getFullYear(), dt.getMonth()) + '</div>';
      }
      const snip = ((e.diary || e.moodWhy || e.anxietyWhy || '') + '').trim().replace(/\s+/g, ' ');
      html += '<button type="button" class="hist-item" data-goto="#/entry/' + d + '">' +
        '<div class="hist-date"><b>' + dt.getDate() + '</b><span>' +
        U.WEEKDAYS_SHORT[dt.getDay()] + (d === today ? ' · сегодня' : '') + '</span></div>' +
        '<div class="hist-main"><div class="hist-pills">' + (preview(e) || '<span class="pill">есть запись</span>') + '</div>' +
        (snip ? '<div class="hist-snip">' + U.esc(snip.slice(0, 90)) + (snip.length > 90 ? '…' : '') + '</div>' : '') +
        '</div></button>';
    }
    html += '</div>';

    container.innerHTML = html;
    bind(container, signal);
  }

  function bind(container, signal) {
    container.addEventListener('click', ev => {
      const btn = ev.target.closest('#jumpBtn');
      if (btn) {
        const inp = container.querySelector('#jumpDate');
        const val = inp && inp.value;
        if (!U.isISODate(val || '')) { D.toast('Выбери корректную дату'); return; }
        D.navigate('#/entry/' + val);
      }
    }, { signal });
  }

  D.views = D.views || {};
  D.views.history = { render };
})();
