/* «Опоры → Убеждения»: список дисфункциональных убеждений (Фокс, гл. 12),
 * доказательства обратного, здоровые замещающие убеждения и справочник искажений. */
(function () {
  'use strict';
  const D = (window.D = window.D || {});
  const U = D.util;
  const C = () => D.content || {};

  let pending = null;
  let saveEl = null;

  function changed() {
    if (saveEl) { saveEl.classList.remove('err'); saveEl.textContent = 'Сохранено ✓'; }
  }
  function failed() {
    if (saveEl) { saveEl.classList.add('err'); saveEl.textContent = 'Не сохранено — нет места'; }
  }
  function flushPending() {
    if (!pending) return;
    clearTimeout(pending.timer);
    const g = pending.ground;
    pending = null;
    if (D.store.saveGround(g)) changed();
    else failed();
  }
  function save(g) {
    if (pending) { clearTimeout(pending.timer); pending = null; }
    if (D.store.saveGround(g)) changed();
    else failed();
  }
  function schedule(g) {
    if (pending) clearTimeout(pending.timer);
    pending = { ground: g, timer: setTimeout(flushPending, 400) };
    if (saveEl) { saveEl.classList.remove('err'); saveEl.textContent = 'Сохранение…'; }
  }

  function render(view, signal) {
    const g = D.store.ground();

    let html = '<div class="view-head"><h1>Убеждения</h1></div>' + U.segSwitch('opory', '#/beliefs');

    html += '<div class="card pad">' +
      '<h3>Что я думаю о себе</h3>' +
      '<p class="hint">Отметь то, что хоть иногда звучит в голове как правда. Без оценок — просто честно.</p>' +
      '<div class="chips dense">' + (C().BELIEFS_BAD || []).map((b, i) => {
        const v = String(i);
        const on = g.beliefsBad.indexOf(v) >= 0;
        return '<button type="button" class="chip' + (on ? ' is-on' : '') + '" data-bchip="beliefsBad" data-bval="' + v + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + U.esc(b) + '</button>';
      }).join('') + '</div>' +
      '<div class="row" style="margin-top:10px"><input class="inp grow" type="text" data-list="beliefsBad" placeholder="Своё убеждение" aria-label="Своё убеждение">' +
      '<button type="button" class="btn small" data-list-add="beliefsBad">Добавить</button></div>' +
      (g.beliefsBad.length ? '<p class="hint">Отмечено: ' + g.beliefsBad.length + '. Начни с одного — самого громкого.</p>' : '') +
      '</div>';

    html += '<div class="card pad">' +
      '<h3>Проверка одного убеждения</h3>' +
      '<p class="hint">Только проверяемые факты. «Я чувствую» — не доказательство.</p>' +
      '<textarea class="area" data-gfield="evidence" rows="5" placeholder="Моё убеждение состоит в том, что …, но это неправда, потому что …\n\nЗа него: …\nПротив него: …\nЧто бы сказал добрый друг: …">' + U.esc(g.evidence) + '</textarea>' +
      '<div class="row between" style="margin-top:8px"><span class="save-state" data-savestate></span></div>' +
      '</div>';

    html += '<div class="card pad">' +
      '<h3>Здоровые убеждения</h3>' +
      '<p class="hint">Выбери те, которые хочется сделать своими. Их полезно повторять вслух — утром, по дороге, перед сном.</p>' +
      '<div class="chips dense">' + (C().BELIEFS_GOOD || []).map((b, i) => {
        const v = String(i);
        const on = g.beliefsGood.indexOf(v) >= 0;
        return '<button type="button" class="chip' + (on ? ' is-on' : '') + '" data-bchip="beliefsGood" data-bval="' + v + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + U.esc(b) + '</button>';
      }).join('') + '</div>' +
      '<div class="row" style="margin-top:10px"><input class="inp grow" type="text" data-list="beliefsGood" placeholder="Своё" aria-label="Своё здоровое убеждение">' +
      '<button type="button" class="btn small" data-list-add="beliefsGood">Добавить</button></div>' +
      '</div>';

    html += '<details class="card">' +
      '<summary>Справочник искажений: призма ПРЛ</summary>' +
      '<div class="details-body">' +
      '<p class="hint">«Очки с неправильными диоптриями»: видно только негатив. Вопросы к себе: «Моя призма заставляет меня чувствовать себя…», «Когда я думаю о (человек), призма заставляет меня видеть…»</p>' +
      '<div class="kv">' + (C().DISTORTIONS || []).map(d => '<div class="kv-row"><span class="kv-key">' + U.esc(d.title) + '</span><span class="kv-val" style="font-weight:500;max-width:62%">' + U.esc(d.hint) + '</span></div>').join('') + '</div>' +
      '<p class="hint" style="margin-top:10px">Истинное видение — не «всё хорошо», а сбалансированно: что есть на самом деле, без призмы.</p>' +
      '</div></details>';

    html += '<div class="card pad">' +
      '<h3>Мои истины</h3>' +
      '<p class="hint">Короткие фразы, которые возвращают в реальность, когда накрыло. Их стоит держать на виду.</p>' +
      (g.affirm.length ? '<div class="chips">' + g.affirm.map(a => '<span class="chip plain">' + U.esc(a) + ' <button type="button" class="chip small" data-list-del="affirm" data-list-val="' + U.esc(a) + '" aria-label="Удалить">×</button></span>').join('') + '</div>' : '') +
      '<div class="row" style="margin-top:10px"><input class="inp grow" type="text" data-list="affirm" placeholder="Например: это говорит моё прошлое, а не настоящее" aria-label="Моя истина">' +
      '<button type="button" class="btn small" data-list-add="affirm">Добавить</button></div>' +
      '</div>';

    html += '<p class="disclaimer">Убеждения меняются медленно и не по щелчку. Это нормально: цель — не «поверить сразу», а заметить, что есть другая версия.</p>';

    view.innerHTML = html;
    saveEl = view.querySelector('[data-savestate]');

    function add(key, val) {
      const s = String(val || '').trim();
      if (!s) return false;
      if (g[key].indexOf(s) < 0) g[key].push(s.slice(0, 200));
      save(g);
      return true;
    }

    view.addEventListener('click', ev => {
      const chip = ev.target.closest('[data-bchip]');
      if (chip) {
        const key = chip.getAttribute('data-bchip');
        const val = chip.getAttribute('data-bval');
        const i = g[key].indexOf(val);
        if (i >= 0) g[key].splice(i, 1);
        else g[key].push(val);
        save(g);
        D.rerender();
        return;
      }
      const del = ev.target.closest('[data-list-del]');
      if (del) {
        const key = del.getAttribute('data-list-del');
        const val = del.getAttribute('data-list-val');
        const i = g[key].indexOf(val);
        if (i >= 0) g[key].splice(i, 1);
        save(g);
        D.rerender();
        return;
      }
      const addBtn = ev.target.closest('[data-list-add]');
      if (addBtn) {
        const key = addBtn.getAttribute('data-list-add');
        const inp = view.querySelector('[data-list="' + key + '"]');
        if (inp && add(key, inp.value)) D.rerender();
      }
    }, { signal });

    view.addEventListener('input', ev => {
      if (ev.target.matches('[data-gfield]')) {
        g[ev.target.getAttribute('data-gfield')] = ev.target.value;
        schedule(g);
      }
    }, { signal });

    view.addEventListener('keydown', ev => {
      if (ev.key === 'Enter' && ev.target.matches('[data-list]')) {
        ev.preventDefault();
        const key = ev.target.getAttribute('data-list');
        if (add(key, ev.target.value)) D.rerender();
      }
    }, { signal });
  }

  window.addEventListener('pagehide', flushPending);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushPending();
  });

  D.views = D.views || {};
  D.views.beliefs = { render, flushPending };
})();
