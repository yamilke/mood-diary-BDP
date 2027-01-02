/* «Опоры → Люди»: кто тянет назад и кто поддерживает (Фокс, гл. 20),
 * плюс короткий список «мои люди» по трём кругам близости (Фокс, гл. 9). */
(function () {
  'use strict';
  const D = (window.D = window.D || {});
  const U = D.util;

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

  function render(view, signal) {
    const g = D.store.ground();

    const back = g.pushes.filter(p => p.dir === 'back');
    const forward = g.pushes.filter(p => p.dir === 'forward');

    function listHtml(items, dir, empty) {
      if (!items.length) return '<p class="hint">' + empty + '</p>';
      return '<ul class="plain-list">' + items.map(p =>
        '<li>' + U.esc(p.name) +
        ' <button type="button" class="chip small" data-push-del="' + U.esc(p.name) + '" aria-label="Удалить">×</button>' +
        '</li>').join('') + '</ul>';
    }

    let html = '<div class="view-head"><h1>Люди</h1></div>' + U.segSwitch('opory', '#/people');

    html += '<div class="card pad">' +
      '<h3>Кто тянет назад</h3>' +
      '<p class="hint">Люди, чьи слова или поведение возвращают тебя в старые модели. Это не значит «плохие люди» — значит, рядом с ними тяжелее.</p>' +
      listHtml(back, 'back', 'Пока никого. Это тоже нормально.') +
      '<div class="row" style="margin-top:10px">' +
      '<input class="inp grow" type="text" data-push="back" placeholder="Имя или кто это" aria-label="Кто тянет назад">' +
      '<button type="button" class="btn small" data-push-add="back">Добавить</button></div>' +
      '<div class="row between" style="margin-top:8px"><span class="save-state" data-savestate></span></div>' +
      '<details class="sub" style="margin-top:8px"><summary>Что с этим делать</summary><div class="details-body">' +
      '<ul class="plain-list">' +
      '<li>Уменьшить время и глубину общения — не обязательно рвать полностью.</li>' +
      '<li>Не рассказывать им то, что потом используется против тебя.</li>' +
      '<li>Если встреча неизбежна — заранее решить, сколько она продлится.</li>' +
      '<li>Иногда единственный честный шаг — не видеться.</li>' +
      '</ul></div></details>' +
      '</div>';

    html += '<div class="card pad">' +
      '<h3>Кто поддерживает</h3>' +
      '<p class="hint">Рядом с кем становится легче, кто не обесценивает и не спорит с чувствами.</p>' +
      listHtml(forward, 'forward', 'Пока никого. Можно добавить хотя бы одного человека — даже того, с кем связь слабая.') +
      '<div class="row" style="margin-top:10px">' +
      '<input class="inp grow" type="text" data-push="forward" placeholder="Имя или кто это" aria-label="Кто поддерживает">' +
      '<button type="button" class="btn small" data-push-add="forward">Добавить</button></div>' +
      '<details class="sub" style="margin-top:8px"><summary>Как усилить их влияние</summary><div class="details-body">' +
      '<ul class="plain-list">' +
      '<li>Сказать прямо: «мне помогает, когда ты…».</li>' +
      '<li>Не ждать, что догадаются: просить конкретно и заранее.</li>' +
      '<li>Писать первым(ой), даже если неловко.</li>' +
      '<li>Держать регулярность: одно и то же время звонка работает лучше, чем «когда получится».</li>' +
      '</ul></div></details>' +
      '</div>';

    html += '<div class="card pad">' +
      '<h3>Проверка: это отношение здоровое?</h3>' +
      '<p class="hint">Из книги Фокса, гл. 9. Отмечай по одному человеку, а не «вообще про людей».</p>' +
      '<details class="sub"><summary>Признаки нездоровых отношений</summary><div class="details-body">' +
      '<ul class="plain-list">' +
      '<li>обзывают или высмеивают при ссоре;</li>' +
      '<li>обесценивают то, что для тебя важно;</li>' +
      '<li>физически или эмоционально небезопасно;</li>' +
      '<li>приходится скрывать свои чувства;</li>' +
      '<li>используют как «свалку» для своих проблем;</li>' +
      '<li>рядом с ними падает уверенность в себе;</li>' +
      '<li>ты чувствуешь себя «причиной всех проблем».</li>' +
      '</ul></div></details>' +
      '<details class="sub"><summary>Признаки здоровых отношений</summary><div class="details-body">' +
      '<ul class="plain-list">' +
      '<li>доверие и уважение к твоим идеям;</li>' +
      '<li>можно быть уязвимым(ой) без расплаты;</li>' +
      '<li>не обзывают, даже когда злятся;</li>' +
      '<li>есть общие планы и мечты;</li>' +
      '<li>«мы одна команда» в трудный момент.</li>' +
      '</ul></div></details>' +
      '</div>';

    html += '<div class="card pad">' +
      '<h3>Про отношения в целом</h3>' +
      '<p>Крейсман: «минимум паразитизма и максимум симбиоза» — зависимость, при которой комфортно, а не отчаянно. ' +
      'И лучшее, что можно сделать для отношений, — не растворяться в них.</p>' +
      '<p class="hint">Изменение другого человека — его право. Менять можно только своё участие.</p>' +
      '</div>';

    view.innerHTML = html;
    saveEl = view.querySelector('[data-savestate]');

    function addPush(dir, name) {
      const n = String(name || '').trim();
      if (!n) return false;
      if (g.pushes.some(p => p.name === n)) return false;
      g.pushes.push({ name: n.slice(0, 80), dir });
      save(g);
      return true;
    }

    view.addEventListener('click', ev => {
      const add = ev.target.closest('[data-push-add]');
      if (add) {
        const dir = add.getAttribute('data-push-add');
        const inp = view.querySelector('[data-push="' + dir + '"]');
        if (inp && addPush(dir, inp.value)) D.rerender();
        return;
      }
      const del = ev.target.closest('[data-push-del]');
      if (del) {
        const name = del.getAttribute('data-push-del');
        const i = g.pushes.findIndex(p => p.name === name);
        if (i >= 0) g.pushes.splice(i, 1);
        save(g);
        D.rerender();
      }
    }, { signal });

    view.addEventListener('keydown', ev => {
      if (ev.key === 'Enter' && ev.target.matches('[data-push]')) {
        ev.preventDefault();
        const dir = ev.target.getAttribute('data-push');
        if (addPush(dir, ev.target.value)) D.rerender();
      }
    }, { signal });
  }

  D.views = D.views || {};
  D.views.people = { render, flushPending };
})();
