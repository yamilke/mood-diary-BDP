/* Экран «Разбор ситуации»: список разборов (быстрая карточка) и редактор одного разбора
 * (#/chain/new, #/chain/<id>) с триггерами, уязвимостью, защитами и «что дало / чего стоило». */
(function () {
  'use strict';
  const D = (window.D = window.D || {});
  const U = D.util;
  const S = () => D.store;
  const C = () => D.content || {};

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
    const text = String(c.title || c.event || c.action || c.urge || '').trim().replace(/\s+/g, ' ');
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
      U.trashIcon() +
      '</button></div>' +
      '<p class="hint chain-hint">Пиши только то, что готов(а) показать врачу. Разбор — не самокритика: ищем звенья, на которые можно повлиять, и один навык.</p>' +
      fields +
      '</div></details>';
  }

  function renderList(container, signal) {
    const chains = S().chains ? S().chains() : [];

    let html = '<div class="view-head"><h1>Разбор ситуации</h1>' +
      '<p class="sub">Что привело к этому и что можно изменить в следующий раз.</p></div>';
    html += U.segSwitch('razbor', '#/chains');

    html += '<div class="card chain-intro"><div class="card-body">' +
      '<p class="hint">Это не самокритика и не «доказательство, что со мной что-то не так». У любой ситуации есть цепочка: уязвимость → событие → мысли → эмоции → тело → порыв → действие → последствия. Мы ищем звенья, на которые можно повлиять, и один навык, который стоит попробовать.</p>' +
      '<div class="row"><button type="button" class="btn primary grow" data-chain-add>+ Новый разбор</button>' +
      '<button type="button" class="btn grow" data-goto="#/chain/new">По шагам</button></div>' +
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
    bindList(container, signal);
  }

  function readChains(container) {
    return Array.from(container.querySelectorAll('[data-chain-id]')).map(card => {
      const id = card.getAttribute('data-chain-id') || '';
      const prev = id ? S().chain(id) : null;
      const c = prev || D.data.blankChain();
      if (!c.id) c.id = id || U.uid();
      if (!prev) c.id = id || c.id;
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
      el.textContent = U.saveStateText(S().lastSaveOk);
    });
  }

  let listPending = null;
  function scheduleListSave(container) {
    if (listPending) clearTimeout(listPending.timer);
    listPending = {
      container,
      timer: setTimeout(() => {
        const c = listPending && listPending.container;
        listPending = null;
        saveNow(c);
      }, 400)
    };
    container.querySelectorAll('[data-chain-state]').forEach(el => {
      if (el.textContent !== 'Сохранение…') el.textContent = 'Сохранение…';
    });
  }

  function flushListPending() {
    if (!listPending) return;
    const container = listPending.container;
    clearTimeout(listPending.timer);
    listPending = null;
    saveNow(container);
  }

  function addChain(container) {
    flushListPending();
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

  function bindList(container, signal) {
    signal.addEventListener('abort', flushListPending, { once: true });

    container.addEventListener('input', ev => {
      if (ev.target.matches('[data-cfield]')) scheduleListSave(container);
    }, { signal });

    container.addEventListener('change', ev => {
      if (ev.target.matches('[data-cfield]')) {
        if (ev.target.matches('[data-cfield="date"]') &&
            (!U.isISODate(ev.target.value) || ev.target.value > U.todayISO())) {
          ev.target.value = U.todayISO();
          D.toast('Дата разбора — не позже сегодня');
        }
        scheduleListSave(container);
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

  /* ---------- редактор одного разбора ---------- */

  let editPending = null;
  let editStateEl = null;

  function editState(text, err) {
    const el = editStateEl;
    if (el) {
      el.classList.toggle('err', !!err);
      el.textContent = text;
    }
  }

  function flushEditPending() {
    if (!editPending) return;
    clearTimeout(editPending.timer);
    const c = editPending.chain;
    editPending = null;
    if (S().saveChain(c)) editState('Сохранено ✓');
    else editState('Не сохранено — нет места', true);
  }

  function saveEditNow(c) {
    if (editPending) { clearTimeout(editPending.timer); editPending = null; }
    if (S().saveChain(c)) editState('Сохранено ✓');
    else editState('Не сохранено — нет места', true);
  }

  function scheduleEditSave(c) {
    if (editPending) clearTimeout(editPending.timer);
    editPending = { chain: c, timer: setTimeout(flushEditPending, 400) };
    editState('Сохранение…');
  }

  function chipGroupHtml(list, values, path) {
    return '<div class="chips dense">' + list.map(v => {
      const on = values.indexOf(v) >= 0;
      return '<button type="button" class="chip' + (on ? ' is-on' : '') + '" data-cchip="' + U.esc(path) +
        '" data-cval="' + U.esc(v) + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + U.esc(v) + '</button>';
    }).join('') + '</div>';
  }

  function renderEditor(view, signal, id) {
    let chainId = id;
    let chain;
    if (id === 'new') {
      chain = D.data.blankChain(U.todayISO());
      chain.id = U.uid();
      chain.createdAt = Date.now();
    } else {
      chain = S().chain(id);
      if (!chain) {
        location.replace('#/chains');
        return;
      }
    }
    const Cc = C();

    let html = '<div class="view-head"><h1>Разбор ситуации</h1>' +
      '<p class="sub">Один разбор по шагам: что было фоном, что запустило и что помогло.</p></div>';
    html += U.segSwitch('razbor', '#/chains');

    html += '<div class="row between" style="margin-bottom:10px">' +
      '<button type="button" class="btn small ghost" data-goto="#/chains">‹ Все разборы</button>' +
      '<span class="save-state" data-savestate></span>' +
      '</div>';

    html += '<div class="card pad" data-chain-id="' + U.esc(chain.id) + '">' +
      '<div class="field"><label class="field-label" for="cTitle">Короткое название</label>' +
      '<input class="inp" id="cTitle" type="text" data-cfield="title" value="' + U.esc(chain.title || '') + '" placeholder="Например: ссора из-за опоздания"></div>' +
      '<div class="field"><label class="field-label" for="cDate">Дата события</label>' +
      '<input class="inp" id="cDate" type="date" data-cfield="date" value="' + U.esc(chain.date) + '" max="' + U.todayISO() + '"></div>' +
      '</div>';

    html += '<div class="card pad">' +
      '<h3>1. Что было фоном</h3>' +
      '<p class="hint">Уязвимость: сон, здоровье, голод, стресс, лекарства. Не оправдание — просто честная картина.</p>' +
      chipGroupHtml(Cc.VULNERABILITY || [], chain.vuln || [], 'vuln') +
      '<div class="field" style="margin-top:12px"><label class="field-label" for="cVulnText">Своими словами</label>' +
      '<textarea class="area" id="cVulnText" data-cfield="vulnerability" rows="2" placeholder="Например: мало спал(а), накопилась усталость…">' + U.esc(chain.vulnerability || '') + '</textarea></div>' +
      '</div>';

    html += '<div class="card pad">' +
      '<h3>2. Что запустило</h3>' +
      '<p class="hint">Отметь категории триггера — так видно, что повторяется.</p>' +
      '<div class="chips">' + (Cc.TRIGGER_CATEGORIES || []).map((t, i) => {
        const v = String(i);
        const on = (chain.triggers || []).indexOf(v) >= 0;
        return '<button type="button" class="chip' + (on ? ' is-on' : '') + '" data-cchip="triggers" data-cval="' + v + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + U.esc(t.title) + '</button>';
      }).join('') + '</div>' +
      '<div class="field" style="margin-top:12px"><label class="field-label" for="cEvent">Что произошло</label>' +
      '<textarea class="area" id="cEvent" data-cfield="event" rows="3" placeholder="Только факты, как камера: кто что сказал, что случилось">' + U.esc(chain.event) + '</textarea></div>' +
      '</div>';

    html += '<div class="card pad">' +
      '<h3>3. Мысли</h3>' +
      '<p class="hint">Что пронеслось в голове. Дословно, даже если стыдно.</p>' +
      '<textarea class="area" data-cfield="thoughts" rows="3" placeholder="«Я никому не нужна», «он сейчас уйдёт»">' + U.esc(chain.thoughts) + '</textarea>' +
      '<details class="sub" style="margin-top:8px"><summary>Частые искажения — что из этого похоже на правду?</summary>' +
      '<div class="details-body"><div class="kv">' + (Cc.DISTORTIONS || []).map(d => '<div class="kv-row"><span class="kv-key">' + U.esc(d.title) + '</span><span class="kv-val" style="font-weight:500">' + U.esc(d.hint) + '</span></div>').join('') + '</div></div></details>' +
      '</div>';

    html += '<div class="card pad">' +
      '<h3>4. Эмоция</h3>' +
      '<p class="hint">Сначала та, что была в первую секунду, — она первичная. Вторичная — то, что пришло потом: стыд за слёзы, злость на себя.</p>' +
      '<div class="chips" style="margin-bottom:10px">' +
      '<button type="button" class="chip' + (chain.emotionKind === 'primary' ? ' is-on' : '') + '" data-ckind="primary">первичная</button>' +
      '<button type="button" class="chip' + (chain.emotionKind === 'secondary' ? ' is-on' : '') + '" data-ckind="secondary">вторичная</button>' +
      '</div>' +
      '<textarea class="area" data-cfield="emotion" rows="3" placeholder="Что именно я чувствовал(а) и насколько сильно">' + U.esc(chain.emotions || chain.emotion || '') + '</textarea>' +
      '</div>';

    html += '<div class="card pad">' +
      '<h3>5. Тело</h3>' +
      '<textarea class="area" data-cfield="body" rows="2" placeholder="Сжатие в груди, жар в лице, ком в горле, трясутся руки">' + U.esc(chain.body) + '</textarea>' +
      '</div>';

    html += '<div class="card pad">' +
      '<h3>6. Порыв</h3>' +
      '<p class="hint">Что хотелось сделать — до того, как сделал(а).</p>' +
      '<textarea class="area" data-cfield="urge" rows="2" placeholder="Закричать, уйти, написать десять сообщений, порезать себя">' + U.esc(chain.urge) + '</textarea>' +
      '</div>';

    html += '<div class="card pad">' +
      '<h3>7. Действие</h3>' +
      '<textarea class="area" data-cfield="action" rows="2" placeholder="Что я сделал(а) на самом деле">' + U.esc(chain.action) + '</textarea>' +
      '</div>';

    html += '<div class="card pad">' +
      '<h3>8. Что это дало и чего стоило</h3>' +
      '<p class="hint">Главный вопрос разбора: что стало легче сразу и чем это обернулось потом.</p>' +
      '<div class="field"><label class="field-label" for="cGain">Сразу стало легче, потому что…</label>' +
      '<textarea class="area" id="cGain" data-cfield="shortGain" rows="2" placeholder="отпустило, он остался, я почувствовал(а) контроль">' + U.esc(chain.shortGain || '') + '</textarea></div>' +
      '<div class="field"><label class="field-label" for="cCost">А потом это стоило…</label>' +
      '<textarea class="area" id="cCost" data-cfield="longCost" rows="2" placeholder="стыда, ссоры, шрамов, доверия">' + U.esc(chain.longCost || '') + '</textarea></div>' +
      '</div>';

    html += '<div class="card pad">' +
      '<h3>9. Что защищало</h3>' +
      '<p class="hint">Защитные механизмы включаются, чтобы не чувствовать слишком много. Здесь нет «плохих» — есть те, что дорого стоят.</p>' +
      '<div class="section-title" style="margin:2px 0 6px">Дорого обходятся</div>' +
      chipGroupHtml((Cc.DEFENSE_BAD || []).map(d => d.title), chain.defenses || [], 'defenses') +
      '<details class="sub" style="margin-top:10px"><summary>Что они значат</summary>' +
      '<div class="details-body"><div class="kv">' + (Cc.DEFENSE_BAD || []).map(d => '<div class="kv-row"><span class="kv-key">' + U.esc(d.title) + '</span><span class="kv-val" style="font-weight:500;max-width:60%">' + U.esc(d.hint) + '</span></div>').join('') + '</div></div></details>' +
      '<details class="sub"><summary>Здоровые замены</summary>' +
      '<div class="details-body"><div class="kv">' + (Cc.DEFENSE_GOOD || []).map(d => '<div class="kv-row"><span class="kv-key">' + U.esc(d.title) + '</span><span class="kv-val" style="font-weight:500;max-width:60%">' + U.esc(d.hint) + '</span></div>').join('') + '</div></div></details>' +
      '</div>';

    html += '<div class="card pad">' +
      '<h3>10. Навык и следующий шаг</h3>' +
      '<div class="field"><label class="field-label" for="cSkill">Что помогло или могло бы помочь</label>' +
      '<textarea class="area" id="cSkill" data-cfield="skill" rows="2" placeholder="Подышать, выйти на улицу, позвонить, проверить факты">' + U.esc(chain.skill) + '</textarea></div>' +
      '<div class="field"><label class="field-label" for="cNext">В следующий раз попробую</label>' +
      '<textarea class="area" id="cNext" data-cfield="next" rows="2" placeholder="Один конкретный шаг, а не «быть спокойнее»">' + U.esc(chain.next) + '</textarea></div>' +
      '<div class="field"><label class="field-label" for="cOutcome">Итог</label>' +
      '<input class="inp" id="cOutcome" type="text" data-cfield="outcome" value="' + U.esc(chain.outcome || '') + '" placeholder="Например: справился(ась) без самоповреждения"></div>' +
      '</div>';

    html += '<div class="row" style="margin-bottom:16px">' +
      '<button type="button" class="btn danger small" data-cdelete>Удалить разбор</button>' +
      '</div>';

    html += '<p class="disclaimer">Разбор — это способ увидеть, а не приговор. Если после него становится только хуже, отложи его и вернись, когда будет ресурс.</p>';

    view.innerHTML = html;
    editStateEl = view.querySelector('[data-savestate]');

    function setField(name, value) {
      if (name === 'emotion') {
        chain.emotion = value;
        chain.emotions = value;
      } else {
        chain[name] = value;
      }
      if (chainId === 'new') {
        // первый сохранённый разбор получает свой адрес, чтобы не создавать копии
        chainId = chain.id;
        if (S().saveChain(chain)) {
          editState('Сохранено ✓');
          history.replaceState(null, '', '#/chain/' + chain.id);
        } else editState('Не сохранено — нет места', true);
      } else {
        scheduleEditSave(chain);
      }
    }

    view.addEventListener('input', ev => {
      const f = ev.target.closest('[data-cfield]');
      if (f) {
        const name = f.getAttribute('data-cfield');
        if (name === 'date') return;
        setField(name, f.value);
      }
    }, { signal });

    view.addEventListener('change', ev => {
      const f = ev.target.closest('[data-cfield]');
      if (f && f.getAttribute('data-cfield') === 'date') {
        const v = ev.target.value;
        if (U.isISODate(v) && v <= U.todayISO()) {
          chain.date = v;
          if (chainId === 'new') chainId = chain.id;
          saveEditNow(chain);
        } else {
          D.toast('Дата некорректна');
          D.rerender();
        }
      }
    }, { signal });

    view.addEventListener('click', ev => {
      const chip = ev.target.closest('[data-cchip]');
      if (chip) {
        const path = chip.getAttribute('data-cchip');
        const val = chip.getAttribute('data-cval');
        if (!Array.isArray(chain[path])) chain[path] = [];
        const list = chain[path];
        const i = list.indexOf(val);
        if (i >= 0) list.splice(i, 1);
        else list.push(val);
        saveEditNow(chain);
        D.rerender();
        return;
      }
      const kind = ev.target.closest('[data-ckind]');
      if (kind) {
        const v = kind.getAttribute('data-ckind');
        chain.emotionKind = chain.emotionKind === v ? '' : v;
        saveEditNow(chain);
        D.rerender();
        return;
      }
      if (ev.target.closest('[data-cdelete]')) {
        if (confirm('Удалить этот разбор?')) {
          S().deleteChain(chain.id);
          D.toast('Разбор удалён');
          D.navigate('#/chains');
        }
      }
    }, { signal });
  }

  function render(container, signal, param) {
    if (param === 'new') {
      renderEditor(container, signal, 'new');
      return;
    }
    if (param) {
      const id = Array.isArray(param) ? param[0] : param;
      if (!S().chain(id)) {
        location.replace('#/chains');
        return;
      }
      renderEditor(container, signal, id);
      return;
    }
    renderList(container, signal);
  }

  function flushPending() {
    flushListPending();
    flushEditPending();
  }

  window.addEventListener('pagehide', flushPending);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushPending();
  });

  D.views = D.views || {};
  D.views.chains = { render, flushPending };
})();
