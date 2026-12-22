/* Экран «Приёмы у врача»: что изменили в лечении, что сказал врач, следующие шаги. */
(function () {
  'use strict';
  const D = (window.D = window.D || {});
  const U = D.util;
  const S = () => D.store;

  function visitRowHtml(v) {
    return '<div class="visit-card" data-visit-id="' + U.esc(v.id) + '">' +
      '<div class="visit-head">' +
      '<label class="field visit-date"><span>Дата</span>' +
      '<input type="date" class="inp" data-vfield="date" value="' + U.esc(v.date) + '"></label>' +
      '<span class="savestate" data-visit-state></span>' +
      '<button type="button" class="row-del" data-visit-del aria-label="Удалить приём">' +
      '<svg viewBox="0 0 24 24" width="18" height="18"><path fill="currentColor" d="M6 6h12v2H6V6Zm2 4h2v8H8v-8Zm6 0h2v8h-2v-8Z"/></svg>' +
      '</button></div>' +
      '<label class="field"><span>Врач</span>' +
      '<input class="inp" data-vfield="doctor" placeholder="Психиатр, Иванов И. И." value="' + U.esc(v.doctor) + '"></label>' +
      '<label class="field"><span>Что изменили</span>' +
      '<textarea class="inp ta" rows="2" data-vfield="changes" placeholder="Например: увеличили дозу, добавили препарат…">' +
      U.esc(v.changes) + '</textarea></label>' +
      '<label class="field"><span>Что сказал врач</span>' +
      '<textarea class="inp ta" rows="2" data-vfield="said" placeholder="Например: продолжить ещё месяц, сдать анализы…">' +
      U.esc(v.said) + '</textarea></label>' +
      '<label class="field"><span>Следующие шаги</span>' +
      '<textarea class="inp ta" rows="2" data-vfield="next" placeholder="Например: контрольный приём через 4 недели…">' +
      U.esc(v.next) + '</textarea></label>' +
      '</div>';
  }

  function render(container, signal) {
    const visits = S().visits();
    let html = '<div class="view-head"><h1>Приёмы у врача</h1>' +
      '<p class="sub">Короткая запись о приёме: что изменили в лечении, что сказал врач и что делать дальше. Сохраняется само, как только печатаешь. Всё попадает в отчёт для врача. Это не медицинский документ — обычная заметка для себя.</p></div>';

    html += '<div class="card"><div class="card-head"><span class="card-title">Записи о приёмах</span>' +
      '<span class="card-preview">' + (visits.length ? visits.length : 'пока пусто') + '</span></div>' +
      '<div class="card-body">' +
      '<button type="button" class="btn primary add-btn" data-visit-add>+ Добавить приём</button>' +
      (visits.length ? visits.map(visitRowHtml).join('') :
        '<p class="hint">Добавь приём после визита к врачу — потом легче вспомнить, что меняли и почему.</p>') +
      '</div></div>';

    container.innerHTML = html;
    bind(container, signal);
  }

  function readRow(card) {
    const v = { id: card.getAttribute('data-visit-id'), date: '', doctor: '', changes: '', said: '', next: '' };
    card.querySelectorAll('[data-vfield]').forEach(el => {
      v[el.getAttribute('data-vfield')] = el.value;
    });
    return v;
  }

  function saveRow(card) {
    const ok = S().saveVisit(readRow(card));
    const st = card.querySelector('[data-visit-state]');
    if (st) {
      if (!ok) st.textContent = 'Заполни поля';
      else st.textContent = S().lastSaveOk === false ? 'Не сохранено' : 'Сохранено ✓';
    }
    updateCount(card);
  }

  function updateCount(node) {
    const host = node && node.closest ? node.closest('.view, #view') || document : document;
    const pv = host.querySelector('.card-head .card-preview');
    if (!pv) return;
    const n = S().visits().length;
    pv.textContent = n ? String(n) : 'пока пусто';
  }

  function bind(container, signal) {
    container.addEventListener('click', ev => {
      const add = ev.target.closest('[data-visit-add]');
      if (add) {
        const card = document.createElement('div');
        card.innerHTML = visitRowHtml(D.data.blankVisit(U.todayISO()));
        const el = card.firstElementChild;
        const body = container.querySelector('.card-body');
        // новая запись — сверху, как и в списке после перезагрузки
        body.insertBefore(el, body.querySelector('[data-visit-add]').nextSibling);
        const first = el.querySelector('[data-vfield="doctor"]');
        if (first) first.focus();
        const hint = container.querySelector('.card-body > .hint');
        if (hint) hint.remove();
        updateCount(container);
        return;
      }

      const del = ev.target.closest('[data-visit-del]');
      if (del) {
        const card = del.closest('[data-visit-id]');
        if (!card) return;
        const id = card.getAttribute('data-visit-id');
        if (id) S().deleteVisit(id);
        card.remove();
        updateCount(container);
        D.toast('Приём удалён');
        return;
      }
    }, { signal });

    const onEdit = ev => {
      if (!ev.target || !ev.target.matches || !ev.target.matches('[data-vfield]')) return;
      const card = ev.target.closest('[data-visit-id]');
      if (card) saveRow(card);
    };
    container.addEventListener('input', onEdit, { signal });
    container.addEventListener('change', onEdit, { signal });
  }

  D.views = D.views || {};
  D.views.visits = { render };
})();
