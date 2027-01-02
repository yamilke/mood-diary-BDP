/* Экран «Опоры → Ядро»: что заложено опытом, контрмеры, сценарии роста
 * и 10 пар «ненависть к себе → любовь к себе» (Фокс, гл. 15, 17, 19). */
(function () {
  'use strict';
  const D = (window.D = window.D || {});
  const U = D.util;
  const C = () => D.content || {};

  const CORE_WORDS = ['никчёмность', 'невидимость', 'брошенность', '«я плохой»', '«я обуза»',
    '«меня нельзя любить»', '«я слабый»', '«я не справлюсь»', '«я не важен»', 'стыд', 'страх отвержения'];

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

    let html = '<div class="view-head"><h1>Опоры</h1></div>' + U.segSwitch('opory', '#/ground');

    html += '<div class="card pad">' +
      '<h3>Моё ядро личности</h3>' +
      '<p class="hint">Ядро — то, что заложено детским и подростковым опытом и включается при стрессе. В нём есть и больное, и сильное.</p>' +
      '<div class="field"><label class="field-label" for="coreText">Когда я был(а) ребёнком, со мной происходило… и это научило меня чувствовать</label>' +
      '<textarea class="area" id="coreText" data-gfield="core" rows="4" placeholder="Например: меня не замечали, и я решила, что я не важна">' + U.esc(g.core) + '</textarea></div>' +
      '<div class="field"><span class="field-label">Одним-двумя словами моё ядро звучит так</span>' +
      '<div class="chips dense">' + CORE_WORDS.map(w => {
        const on = g.coreWords.indexOf(w) >= 0;
        return '<button type="button" class="chip' + (on ? ' is-on' : '') + '" data-gchip="coreWords" data-gval="' + U.esc(w) + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + U.esc(w) + '</button>';
      }).join('') + '</div>' +
      '<div class="row" style="margin-top:8px"><input class="inp grow" type="text" data-list="coreWords" placeholder="Своё слово" aria-label="Своё слово про ядро">' +
      '<button type="button" class="btn small" data-list-add="coreWords">Добавить</button></div>' +
      '</div>' +
      '<div class="row between" style="margin-top:8px"><span class="save-state" data-savestate></span></div>' +
      '</div>';

    html += '<div class="card pad">' +
      '<h3>Контрмеры</h3>' +
      '<p class="hint">Факты, которые доказывают, что больная часть ядра — неправда. Не «я хороший», а конкретно.</p>' +
      (g.counter.length ? '<ul class="plain-list">' + g.counter.map(c => '<li>' + U.esc(c) + ' <button type="button" class="chip small" data-list-del="counter" data-list-val="' + U.esc(c) + '" aria-label="Удалить">×</button></li>').join('') + '</ul>' : '') +
      '<div class="row" style="margin-top:8px"><input class="inp grow" type="text" data-list="counter" placeholder="Например: первым(ой) в семье закончил(а) учёбу" aria-label="Контрмера">' +
      '<button type="button" class="btn small" data-list-add="counter">Добавить</button></div>' +
      '</div>';

    html += '<div class="card pad">' +
      '<h3>Противоядия к убеждениям</h3>' +
      '<p class="hint">Список убеждений, которые бьют по ядру, и что на них отвечать — в разделе «Убеждения».</p>' +
      '<button type="button" class="btn small" data-goto="#/beliefs">Открыть убеждения</button>' +
      '</div>';

    html += '<div class="card pad">' +
      '<h3>Сценарии роста</h3>' +
      '<p class="hint">Обнадёживающие фразы своим голосом. Запиши на диктофон в телефоне и слушай — Фокс советует делать это как можно чаще.</p>' +
      '<textarea class="area" data-gfield-slow="growth" rows="4" placeholder="Когда включается моё ядро — ощущение, что я никчёмная, — я знаю, что это неправда, потому что…">' + U.esc(g.growth) + '</textarea>' +
      '</div>';

    html += '<details class="card">' +
      '<summary>10 пар: вместо ненависти к себе — любовь к себе</summary>' +
      '<div class="details-body">' +
      '<p class="hint">Из книги Фокса, гл. 19. Выбери пару, которая сейчас ближе, и запиши свой вариант.</p>' +
      (C().LOVE_PAIRS || []).map((p, i) => {
        const key = String(i);
        const val = g.lovePairs[key] || '';
        return '<details class="sub"><summary>' + U.esc(p.good) + '</summary>' +
          '<div class="details-body">' +
          '<p class="hint" style="margin-bottom:6px">Вместо: <b>' + U.esc(p.bad) + '</b></p>' +
          '<p>' + U.esc(p.how) + '</p>' +
          '<textarea class="area" data-love="' + key + '" rows="2" placeholder="Мой вариант: я поступлю иначе — …">' + U.esc(val) + '</textarea>' +
          '</div></details>';
      }).join('') +
      '</div></details>';

    html += '<p class="disclaimer">Эти записи — про тебя и для тебя. Если становится слишком тяжело, сделай паузу и вернись позже.</p>';

    view.innerHTML = html;
    saveEl = view.querySelector('[data-savestate]');

    function addToList(key, val) {
      const s = String(val || '').trim();
      if (!s) return false;
      if (g[key].indexOf(s) < 0) g[key].push(s.slice(0, 160));
      save(g);
      return true;
    }

    view.addEventListener('click', ev => {
      const chip = ev.target.closest('[data-gchip]');
      if (chip) {
        const key = chip.getAttribute('data-gchip');
        const val = chip.getAttribute('data-gval');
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
      const add = ev.target.closest('[data-list-add]');
      if (add) {
        const key = add.getAttribute('data-list-add');
        const inp = view.querySelector('[data-list="' + key + '"]');
        if (inp && addToList(key, inp.value)) D.rerender();
      }
    }, { signal });

    view.addEventListener('input', ev => {
      if (ev.target.matches('[data-gfield]')) {
        g[ev.target.getAttribute('data-gfield')] = ev.target.value;
        schedule(g);
        return;
      }
      if (ev.target.matches('[data-gfield-slow]')) {
        g[ev.target.getAttribute('data-gfield-slow')] = ev.target.value;
        schedule(g);
        return;
      }
      if (ev.target.matches('[data-love]')) {
        g.lovePairs[ev.target.getAttribute('data-love')] = ev.target.value;
        schedule(g);
      }
    }, { signal });

    view.addEventListener('keydown', ev => {
      if (ev.key === 'Enter' && ev.target.matches('[data-list]')) {
        ev.preventDefault();
        const key = ev.target.getAttribute('data-list');
        if (addToList(key, ev.target.value)) D.rerender();
      }
    }, { signal });
  }

  window.addEventListener('pagehide', flushPending);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushPending();
  });

  D.views = D.views || {};
  D.views.ground = { render, flushPending };
})();
