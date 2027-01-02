/* «Помощь → Врачу»: чек-листы вопросов о терапии и лекарствах,
 * «за и против» приёма препаратов. Отмеченное сохраняется. */
(function () {
  'use strict';
  const D = (window.D = window.D || {});
  const U = D.util;
  const C = () => D.content || {};

  function render(view, signal) {
    const g = D.store.ground();
    const chosen = g.doctorQs || {};

    function qList(list, prefix) {
      return '<div class="chips" style="flex-direction:column;align-items:stretch;gap:6px;margin-top:8px">' +
        (list || []).map((q, i) => {
          const id = prefix + '-' + i;
          const on = !!chosen[id];
          return '<button type="button" class="chip' + (on ? ' is-on' : '') + '" style="border-radius:12px;text-align:left;justify-content:flex-start" data-dq="' + id + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + U.esc(q) + '</button>';
        }).join('') + '</div>';
    }

    let html = '<div class="view-head"><h1>Врачу</h1></div>' + U.segSwitch('pomosh', '#/doctor');

    html += '<div class="card pad">' +
      '<h3>Вопросы о терапии</h3>' +
      '<p class="hint">Отметь, что хочешь спросить на приёме. Это нормально — прийти со списком.</p>' +
      qList(C().DOCTOR_THERAPY, 't') +
      '</div>';

    html += '<div class="card pad">' +
      '<h3>Вопросы о лекарствах</h3>' +
      qList(C().DOCTOR_MEDS, 'm') +
      '</div>';

    html += '<div class="card pad">' +
      '<h3>Что стоит помнить про лекарства</h3>' +
      '<ul class="plain-list">' + (C().MEDS_CONS || []).map(m => '<li>' + U.esc(m) + '</li>').join('') + '</ul>' +
      '<p class="hint">Дозировки и назначения — только от врача. Здесь их нет специально.</p>' +
      '</div>';

    html += '<details class="card">' +
      '<summary>«За и против» перед приёмом препарата</summary>' +
      '<div class="details-body">' +
      '<p class="hint">Из «Совладания», табл. 10.2. Заполни сам(а), а потом обсуди с врачом.</p>' +
      '<div class="kv">' +
      '<div class="kv-row"><span class="kv-key">Что я надеюсь получить</span><span class="kv-val">—</span></div>' +
      '<div class="kv-row"><span class="kv-key">Чего я боюсь</span><span class="kv-val">—</span></div>' +
      '<div class="kv-row"><span class="kv-key">Что будет, если не принимать</span><span class="kv-val">—</span></div>' +
      '<div class="kv-row"><span class="kv-key">Как пойму, что работает</span><span class="kv-val">—</span></div>' +
      '<div class="kv-row"><span class="kv-key">Когда вернусь с вопросами</span><span class="kv-val">—</span></div>' +
      '</div>' +
      '<p class="hint" style="margin-top:10px">Для этого есть поля в «Разборе» и заметка в дневнике — можно писать там.</p>' +
      '</div></details>';

    html += '<div class="info"><p><b>Если стало хуже в первые дни приёма</b> — не бросай резко и позвони врачу. ' +
      'Резкая отмена бывает опаснее, чем продолжение.</p></div>';

    html += '<p class="disclaimer">Список вопросов составлен по книге «Совладание с пограничным расстройством личности» (табл. 7.1 и 10.1). ' +
      'Он не заменяет разговор с врачом.</p>';

    view.innerHTML = html;

    view.addEventListener('click', ev => {
      const q = ev.target.closest('[data-dq]');
      if (!q) return;
      const id = q.getAttribute('data-dq');
      const next = Object.assign({}, chosen);
      if (next[id]) delete next[id];
      else next[id] = 1;
      D.store.saveGround({ doctorQs: next });
      D.rerender();
    }, { signal });
  }

  D.views = D.views || {};
  D.views.doctor = { render };
})();
