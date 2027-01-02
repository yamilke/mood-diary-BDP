/* Маршрутизация, тема, уведомления, запуск. */
(function () {
  'use strict';
  const D = (window.D = window.D || {});
  const U = D.util;

  const view = document.getElementById('view');
  const toastEl = document.getElementById('toast');
  let toastTimer = null;

  D.toast = function (text) {
    if (!toastEl) return;
    toastEl.textContent = text;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200);
  };

  D.applyTheme = function () {
    const st = D.store.settings();
    const t = (st.theme || 'auto');
    if (t === 'auto') document.documentElement.removeAttribute('data-theme');
    else document.documentElement.setAttribute('data-theme', t);
    document.documentElement.classList.toggle('big-font', !!st.largeFont);
    document.documentElement.classList.toggle('simple-mode', !!st.simpleView);
    // цвет системной строки под выбранную тему (в т.ч. чёрную)
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      const sysDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
      const eff = t === 'auto' ? (sysDark ? 'dark' : 'light') : t;
      meta.removeAttribute('media');
      document.querySelectorAll('meta[name="theme-color"]').forEach(m => { if (m !== meta) m.remove(); });
      meta.setAttribute('content', eff === 'black' ? '#000000' : eff === 'dark' ? '#141317' : '#faf6ef');
    }
  };

  /** Простой вид: спокойный минимум, остальное доступно в полном виде. */
  D.isSimple = function () {
    return !!D.store.settings().simpleView;
  };

  // какой вкладке принадлежит экран (у каждой вкладки может быть несколько режимов)
  const TAB_OF = {
    today: 'today', entry: 'today',
    history: 'history', analysis: 'history', report: 'history', visits: 'history',
    triad: 'triad', chains: 'triad', chain: 'triad',
    ground: 'ground', beliefs: 'ground', people: 'ground', mine: 'ground',
    help: 'help', skills: 'help', plan: 'help', close: 'help', doctor: 'help'
  };

  const TITLES = {
    today: 'Сегодня', entry: 'Запись дня', history: 'История',
    triad: 'Разбор дня', chains: 'Разбор ситуации', chain: 'Разбор ситуации',
    analysis: 'Итоги', report: 'Отчёт для врача', visits: 'Приёмы у врача',
    ground: 'Опоры', beliefs: 'Убеждения', people: 'Люди', mine: 'Моё',
    help: 'Стало тяжело', skills: 'Навыки', plan: 'План на трудный момент',
    close: 'Близкому', doctor: 'Врачу', settings: 'Настройки'
  };

  function parseRoute() {
    const hash = location.hash.replace(/^#\/?/, '');
    const parts = hash.split('/').filter(Boolean);
    if (!parts.length) return { name: 'today', params: [] };
    return { name: parts[0], params: parts.slice(1) };
  }

  function setActiveTab(name) {
    const tabName = TAB_OF[name] || '';
    document.querySelectorAll('.tab').forEach(t => {
      const r = t.getAttribute('data-route');
      const active = r === tabName;
      t.classList.toggle('is-active', active);
      if (active) t.setAttribute('aria-current', 'page');
      else t.removeAttribute('aria-current');
    });
  }

  /** Записать отложенные сохранения всех экранов перед сменой. */
  function flushAllPending() {
    if (!D.views) return;
    ['entry', 'chains', 'ground', 'beliefs', 'people', 'mine', 'plan'].forEach(k => {
      const v = D.views[k];
      if (v && typeof v.flushPendingSave === 'function') v.flushPendingSave();
      if (v && typeof v.flushPending === 'function') v.flushPending();
    });
  }

  let renderAC = null;
  let lastHash = null;

  function render() {
    flushAllPending();
    // снимаем обработчики предыдущего экрана, чтобы они не накапливались
    if (renderAC) renderAC.abort();
    renderAC = new AbortController();
    const signal = renderAC.signal;

    const r = parseRoute();
    const name = r.name;

    // старые адреса «Навыков и опор» и прежние маршруты дневника
    if (name === 'diary') {
      const d = r.params[0];
      location.replace(d ? '#/entry/' + d : '#/today');
      return;
    }
    if (name === 'chain' && !r.params.length) {
      location.replace('#/chains');
      return;
    }

    // «сырые» и несуществующие даты (2026-02-31, 0000-00-00…) не открываем
    if (name === 'entry' && !U.isISODate(r.params[0] || '')) {
      location.replace('#/today');
      return;
    }
    // будущие дни заполнять не нужно: анализ их всё равно не учитывает
    if (name === 'entry' && r.params[0] > U.todayISO()) {
      D.toast('Будущие дни заполнять не нужно — открыт сегодняшний');
      location.replace('#/today');
      return;
    }
    if (name === 'triad' && r.params[0] && !U.isISODate(r.params[0])) {
      location.replace('#/triad');
      return;
    }

    const map = {
      today: () => D.views.entry.render(view, U.todayISO(), signal),
      entry: () => D.views.entry.render(view, r.params[0], signal),
      history: () => D.views.history.render(view, signal),
      triad: () => D.views.triad.render(view, signal, r.params[0] || U.todayISO()),
      analysis: () => D.views.analysis.render(view, signal),
      report: () => D.views.report.render(view, signal),
      visits: () => D.views.visits.render(view, signal),
      chains: () => D.views.chains.render(view, signal, r.params[0] || ''),
      chain: () => D.views.chains.render(view, signal, r.params[0] || 'new'),
      ground: () => D.views.ground.render(view, signal),
      beliefs: () => D.views.beliefs.render(view, signal),
      people: () => D.views.people.render(view, signal),
      mine: () => D.views.mine.render(view, signal),
      help: () => D.views.help.render(view, signal, r.params[0] || ''),
      skills: () => D.views.skills.render(view, signal),
      plan: () => D.views.plan.render(view, signal),
      close: () => D.views.close.render(view, signal),
      doctor: () => D.views.doctor.render(view, signal),
      settings: () => D.views.settings.render(view, signal)
    };

    if (!map[name]) {
      location.replace('#/today');
      return;
    }

    setActiveTab(name);
    try {
      map[name]();
    } catch (err) {
      // любой сбой экрана не должен оставлять пустой белый экран
      console.error('Ошибка экрана «' + name + '»', err);
      view.innerHTML = '<div class="empty"><div class="empty-ico">⚠️</div>' +
        '<h2>Что-то пошло не так</h2>' +
        '<p>Экран не смог открыться. Записи на телефоне целы — попробуй вернуться на «Сегодня» или загрузить бэкап в настройках.</p>' +
        '<button type="button" class="btn primary" data-goto="#/today">На Сегодня</button> ' +
        '<button type="button" class="btn" data-goto="#/settings">Настройки</button></div>';
    }
    if (lastHash !== location.hash) {
      window.scrollTo(0, 0);
      lastHash = location.hash;
    }
    document.title = (TITLES[name] || '') + ' · Дневник и опоры';
  }

  D.rerender = render;

  D.navigate = function (hash) {
    if (location.hash === hash) render();
    else location.hash = hash;
  };

  /* ---------- глобальные события ---------- */

  document.addEventListener('click', ev => {
    const goto = ev.target.closest('[data-goto]');
    if (goto) {
      let h = goto.getAttribute('data-goto');
      // на всякий случай: «сырая» дата без маршрута — открываем запись этого дня
      if (h && /^\d{4}-\d{2}-\d{2}$/.test(h)) h = '#/entry/' + h;
      if (h) D.navigate(h);
      return;
    }
    if (ev.target.closest('#btnSettings')) D.navigate('#/settings');
  });

  document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', () => {
      const r = tab.getAttribute('data-route');
      D.navigate(r === 'today' ? '#/today' : '#/' + r);
    });
  });

  window.addEventListener('hashchange', render);

  /* ---------- запуск ---------- */

  D.store.load();
  D.applyTheme();

  // если системная тема меняется, а выбрано «как в системе» — ничего делать не надо,
  // CSS сам переключится через prefers-color-scheme.

  if (!location.hash) {
    history.replaceState(null, '', '#/today');
  }
  render();

  // офлайн-режим
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    });
  }
})();
