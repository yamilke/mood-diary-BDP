/* Экран «Разбор ситуации»: анализ поведенческой цепочки без самокритики. */
(function () {
  'use strict';
  const D = (window.D = window.D || {});
  const U = D.util;
  const S = () => D.store;

  const FIELDS = [
    { key: 'vulnerability', label: 'Что сделало меня уязвимым', rows: 2,
      ph: 'Например: мало спал(а), не ел(а), накопилась усталость, конфликт утром…' },
    { key: 'event', label: 'Что произошло', rows: 2,
      ph: 'Только факты, как камера: кто что сказал, что сделал(а)…' },
    { key: 'thoughts', label: 'Мысли в этот момент', rows: 2,
      ph: 'Например: «меня бросят», «я никому не нужен(на)», «всё бессмысленно»…' },
    { key: 'emotions', label: 'Эмоции и насколько сильные', rows: 2,
      ph: 'Например: стыд 4/5, страх 5/5, пустота 4/5…' },
    { key: 'body', label: 'Что было в теле', rows: 2,
      ph: 'Напряжение, тяжесть, дрожь, ком в горле, пустота в груди…' },
    { key: 'urge', label: 'Порыв / что хотелось сделать', rows: 2,
      ph: 'Например: исчезнуть, написать ему, навредить себе, выпить…' },
    { key: 'action', label: 'Что я сделал(а)', rows: 2,
      ph: 'Что было дальше — действие или бездействие…' },
    { key: 'consequences', label: 'Последствия — сразу и потом', rows: 2,
      ph: 'Что случилось сразу и что через час / на следующий день…' },
    { key: 'skill', label: 'Навык, который помог или мог бы помочь', rows: 1, input: true,
      ph: 'Например: TIPP, проверка фактов, противоположное действие…' },
    { key: 'next', label: 'Что попробую в следующий раз', rows: 2,
      ph: 'Один маленький шаг, который реально сделать…' }
  ];

  function chainPreview(c) {
    const text = String(c.event || c.action || c.urge || '').trim().replace(/\s+/g, ' ');
    return text.length > 38 ? text.slice(0, 38) + '…' : text;
  }

  function chainCardHtml(c, open) {
    const date = c.date || U.todayISO();
    const fields = FIELDS.map(f => {
      const val = c[f.key] || '';
      if (f.input) {
        return '<label class="field chain-field"><span>' + f.label + '</span>' +
          '<input class="inp" data-cfield="' + f.key + '" list="chainSkillList" placeholder="' +
          U.esc(f.ph) + '" value="' + U.esc(val) + '"></label>';
      }
      return '<label class="field chain-field"><span>' + f.label + '</span>' +
        '<textarea class="inp ta" rows="' + f.rows + '" data-cfield="' + f.key + '" placeholder="' +
        U.esc(f.ph) + '">' + U.esc(val) + '</textarea></label>';
    }).join('');
    return '<details class="card chain-card"' + (open ? ' open' : '') +
      ' data-chain-id="' + U.esc(c.id || '') + '">' +
      '<summary><span class="card-title">Разбор · ' + U.esc(U.fmtDateShort(date)) + '</span>' +
      '<span class="card-preview">' + U.esc(chainPreview(c)) + '</span></summary>' +
      '<div class="card-body">' +
      '<div class="chain-head">' +
      '<label class="field chain-date"><span>Дата</span>' +
      '<input type="date" class="inp" data-cfield="date" max="' + U.todayISO() + '" value="' + U.esc(date) + '"></label>' +
      '<span class="savestate" data-chain-state></span>' +
      '<button type="button" class="row-del" data-chain-del aria-label="Удалить разбор">' +
      '<svg viewBox="0 0 24 24" width="18" height="18"><path fill="currentColor" d="M6 6h12v2H6V6Zm2 4h2v8H8v-8Zm6 0h2v8h-2v-8Z"/></svg>' +
      '</button></div>' +
      '<p class="hint chain-hint">Пиши только то, что готов(а) показать врачу. Разбор — не самокритика: ищем звенья, на которые можно повлиять, и один навык.</p>' +
      fields +
      '</div></details>';
  }

  function render(container, signal) {
    const chains = S().chains ? S().chains() : [];

    let html = '<div class="view-head"><h1>Разбор ситуации</h1>' +
      '<p class="sub">Когда что-то сильно накрыло — разбери по шагам, что привело к этому и что можно изменить в следующий раз.</p></div>';

    html += '<div class="card chain-intro"><div class="card-body">' +
      '<p class="hint">Это не самокритика и не «доказательство, что со мной что-то не так». У любой ситуации есть цепочка: уязвимость → событие → мысли → эмоции → тело → порыв → действие → последствия. Мы ищем звенья, на которые можно повлиять, и один навык, который стоит попробовать.</p>' +
      '<button type="button" class="btn primary" data-chain-add>+ Новый разбор</button>' +
      '</div></div>';

    html += '<datalist id="chainSkillList">' +
      (D.data.dbtSkills || []).map(s => '<option value="' + U.esc(s) + '">').join('') +
      '</datalist>';

    html += '<div class="chain-list" data-chain-list>' +
      (chains.length
        ? chains.map(c => chainCardHtml(c, false)).join('')
        : '<div class="empty chain-empty"><div class="empty-ico">🧩</div>' +
          '<p>Пока нет разборов. Начни с одной ситуации, которая до сих пор задевает, — даже если она была давно.</p>' +
          '<button type="button" class="btn primary" data-chain-add>+ Новый разбор</button></div>') +
      '</div>';

    html += '<div class="btn-col chain-bottom">' +
      '<button type="button" class="btn" data-goto="#/help">Стало тяжело</button>' +
      '<button type="button" class="btn" data-goto="#/today">Вернуться к дню</button>' +
      '</div>';

    html += '<p class="hint chain-note">Разборы хранятся только на телефоне и попадают в отчёт врачу за выбранный период.</p>';

    container.innerHTML = html;
    bind(container, signal);
  }

  function readChains(container) {
    return Array.from(container.querySelectorAll('[data-chain-id]')).map(card => {
      const c = D.data.blankChain();
      c.id = card.getAttribute('data-chain-id') || U.uid();
      card.querySelectorAll('[data-cfield]').forEach(el => {
        c[el.getAttribute('data-cfield')] = el.value;
      });
      if (!U.isISODate(c.date) || c.date > U.todayISO()) {
        c.date = U.todayISO();
        const dateEl = card.querySelector('[data-cfield="date"]');
        if (dateEl) dateEl.value = c.date;
      }
      return c;
    });
  }

  function saveNow(container) {
    if (!container || !document.body.contains(container)) return;
    S().setChains(readChains(container));
    container.querySelectorAll('[data-chain-state]').forEach(el => {
      el.textContent = S().lastSaveOk === false ? 'Не сохранено' : 'Сохранено ✓';
    });
  }

  let pending = null;
  function scheduleSave(container) {
    if (pending) clearTimeout(pending.timer);
    pending = {
      container,
      timer: setTimeout(() => {
        const c = pending && pending.container;
        pending = null;
        saveNow(c);
      }, 400)
    };
    container.querySelectorAll('[data-chain-state]').forEach(el => {
      if (el.textContent !== 'Сохранение…') el.textContent = 'Сохранение…';
    });
  }

  function flushPending() {
    if (!pending) return;
    const container = pending.container;
    clearTimeout(pending.timer);
    pending = null;
    saveNow(container);
  }

  function addChain(container) {
    flushPending();
    const c = D.data.blankChain(U.todayISO());
    c.id = U.uid();
    c.createdAt = Date.now();
    const host = container.querySelector('[data-chain-list]');
    if (!host) return;
    const empty = host.querySelector('.chain-empty');
    if (empty) empty.remove();
    host.insertAdjacentHTML('afterbegin', chainCardHtml(c, true));
    const card = host.querySelector('[data-chain-id="' + c.id + '"]');
    if (card) {
      const first = card.querySelector('[data-cfield]');
      if (first) first.focus();
    }
    D.toast('Новый разбор — заполняй по шагам');
  }

  function bind(container, signal) {
    signal.addEventListener('abort', flushPending, { once: true });

    container.addEventListener('input', ev => {
      if (ev.target.matches('[data-cfield]')) scheduleSave(container);
    }, { signal });

    container.addEventListener('change', ev => {
      if (ev.target.matches('[data-cfield]')) {
        if (ev.target.matches('[data-cfield="date"]') &&
            (!U.isISODate(ev.target.value) || ev.target.value > U.todayISO())) {
          ev.target.value = U.todayISO();
          D.toast('Дата разбора — не позже сегодня');
        }
        scheduleSave(container);
      }
    }, { signal });

    container.addEventListener('click', ev => {
      if (ev.target.closest('[data-chain-add]')) {
        addChain(container);
        return;
      }
      const del = ev.target.closest('[data-chain-del]');
      if (del) {
        const card = del.closest('[data-chain-id]');
        if (!card) return;
        const id = card.getAttribute('data-chain-id');
        if (id) S().deleteChain(id);
        card.remove();
        D.toast('Разбор удалён');
        const host = container.querySelector('[data-chain-list]');
        if (host && !host.querySelector('[data-chain-id]')) {
          host.innerHTML = '<div class="empty chain-empty"><div class="empty-ico">🧩</div>' +
            '<p>Пока нет разборов. Начни с одной ситуации, которая до сих пор задевает, — даже если она была давно.</p>' +
            '<button type="button" class="btn primary" data-chain-add>+ Новый разбор</button></div>';
        }
      }
    }, { signal });
  }

  window.addEventListener('pagehide', flushPending);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushPending();
  });

  D.views = D.views || {};
  D.views.chains = { render };
})();
