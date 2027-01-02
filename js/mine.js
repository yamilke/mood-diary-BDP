/* «Опоры → Моё»: «тогда / сейчас», сигналы ядра, этап изменений,
 * 5 типов стресса и письмо себе (Фокс, гл. 6, 20, 21, 22). */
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

    let html = '<div class="view-head"><h1>Моё</h1></div>' + U.segSwitch('opory', '#/mine');

    html += '<div class="card pad">' +
      '<h3>Тогда и сейчас</h3>' +
      '<p class="hint">Без нападок на себя: опиши старые привычки и новые, как две разные дороги.</p>' +
      '<div class="field"><label class="field-label" for="tnThen">Старое («тогда») — заставляло меня…</label>' +
      '<textarea class="area" id="tnThen" data-tn="then" rows="3" placeholder="быть подозрительной, расстроенной и злой, резать себя">' + U.esc(g.thenNow.then) + '</textarea></div>' +
      '<div class="field"><label class="field-label" for="tnNow">Новое («сейчас») — даёт мне…</label>' +
      '<textarea class="area" id="tnNow" data-tn="now" rows="3" placeholder="отдышаться: я знаю свои кнопки, триггеры и реакции">' + U.esc(g.thenNow.now) + '</textarea></div>' +
      '<div class="row between" style="margin-top:8px"><span class="save-state" data-savestate></span></div>' +
      '</div>';

    html += '<div class="card pad">' +
      '<h3>Сигналы ядра</h3>' +
      '<p class="hint">Когда ядро активируется, оно больше не командует — оно подаёт знак. Эти знаки можно выучить и встречать спокойно.</p>' +
      '<textarea class="area" data-gfield="signals" rows="4" placeholder="Моё ядро обычно заставляло меня… Сейчас оно посылает сигналы: … Когда я их замечаю, я делаю…">' + U.esc(g.signals) + '</textarea>' +
      '</div>';

    html += '<div class="card pad">' +
      '<h3>Где я сейчас</h3>' +
      '<p class="hint">Этапы изменений: срыв — не конец, а один из этапов. Ниже — что уместно делать на каждом.</p>' +
      '<div class="chips">' + (C().STAGES || []).map(s => {
        const on = g.stage === s.title;
        return '<button type="button" class="chip' + (on ? ' is-on' : '') + '" data-stage="' + U.esc(s.title) + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + U.esc(s.title) + '</button>';
      }).join('') + '</div>' +
      (g.stage ? (function () {
        const s = (C().STAGES || []).find(x => x.title === g.stage);
        if (!s) return '';
        return '<div class="info" style="margin-top:12px"><p><b>' + U.esc(s.title) + ':</b> ' + U.esc(s.hint) + '</p>' +
          '<ul class="plain-list">' + s.todo.map(t => '<li>' + U.esc(t) + '</li>').join('') + '</ul></div>';
      })() : '') +
      '</div>';

    html += '<div class="card pad">' +
      '<h3>5 типов стресса и мой план</h3>' +
      '<p class="hint">Регресс чаще всего приходит от стресса. Полезно заранее знать, какой тип у тебя сейчас и что помогает именно под него.</p>' +
      (C().STRESS_TYPES || []).map((s, i) => {
        const key = String(i);
        const val = g.stressPlan[key] || '';
        return '<details class="sub"><summary>' + U.esc(s.title) + '</summary>' +
          '<div class="details-body">' +
          '<p class="hint">' + U.esc(s.hint) + '</p>' +
          '<textarea class="area" data-stress="' + key + '" rows="3" placeholder="Под этим стрессом я думаю…, чувствую…, веду себя так… Поддержу самопринятие с помощью…">' + U.esc(val) + '</textarea>' +
          '</div></details>';
      }).join('') +
      '</div>';

    html += '<div class="card pad">' +
      '<h3>Письмо себе</h3>' +
      '<p class="hint">Поздравительное письмо. Его можно перечитать в плохой день — оно про то, что ты уже сделал(а).</p>' +
      '<textarea class="area" data-slow="letter" rows="8" placeholder="Дорогой(ая) …,\nя хочу сказать, что…">' + U.esc(g.letter) + '</textarea>' +
      '</div>';

    html += '<p class="disclaimer">Всё это можно заполнять годами. Пустые поля — не долг, а место, куда можно вернуться.</p>';

    view.innerHTML = html;
    saveEl = view.querySelector('[data-savestate]');

    view.addEventListener('click', ev => {
      const st = ev.target.closest('[data-stage]');
      if (st) {
        const v = st.getAttribute('data-stage');
        g.stage = g.stage === v ? '' : v;
        save(g);
        D.rerender();
      }
    }, { signal });

    view.addEventListener('input', ev => {
      if (ev.target.matches('[data-gfield]')) {
        g[ev.target.getAttribute('data-gfield')] = ev.target.value;
        schedule(g);
        return;
      }
      if (ev.target.matches('[data-tn]')) {
        g.thenNow[ev.target.getAttribute('data-tn')] = ev.target.value;
        schedule(g);
        return;
      }
      if (ev.target.matches('[data-stress]')) {
        g.stressPlan[ev.target.getAttribute('data-stress')] = ev.target.value;
        schedule(g);
        return;
      }
      if (ev.target.matches('[data-slow]')) {
        g[ev.target.getAttribute('data-slow')] = ev.target.value;
        schedule(g);
      }
    }, { signal });
  }

  window.addEventListener('pagehide', flushPending);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushPending();
  });

  D.views = D.views || {};
  D.views.mine = { render, flushPending };
})();
