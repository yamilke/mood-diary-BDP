/* Настройки: имя, список лекарств, тема, бэкап, сброс. */
(function () {
  'use strict';
  const D = (window.D = window.D || {});
  const U = D.util;

  /* ---------- блок «Настройка алгоритма» ---------- */

  function allTerms(learn) {
    const list = [];
    (D.data.sideEffectTerms || []).concat(learn.customTerms || []).forEach(t => {
      if (t && !list.includes(t)) list.push(t);
    });
    learn.customAliases.forEach(c => { if (!list.includes(c.term)) list.push(c.term); });
    return list;
  }

  function aliasListHtml(learn) {
    if (!learn.customAliases.length) return '<p class="hint" data-alias-empty>Своих слов пока нет.</p>';
    return learn.customAliases.map((c, i) =>
      '<div class="learn-row"><span class="learn-text">«' + U.esc(c.alias) + '» → <b>' + U.esc(c.term) + '</b></span>' +
      '<button type="button" class="mini-btn" data-del-alias="' + i + '">удалить</button></div>').join('');
  }

  function mutedListHtml(learn) {
    if (!learn.mutedTerms.length) {
      return '<p class="hint" data-muted-empty>Отключённых симптомов нет. Их можно отключить на экране «Анализ» — нажми на слово с «×».</p>';
    }
    return learn.mutedTerms.map((t, i) =>
      '<div class="learn-row"><span class="learn-text">' + U.esc(t) + '</span>' +
      '<button type="button" class="mini-btn" data-unmute="' + i + '">вернуть</button></div>').join('');
  }

  function hiddenListHtml(learn) {
    if (!learn.hiddenQuestions.length) {
      return '<p class="hint" data-hidden-empty>Скрытых вопросов нет. Их можно скрывать крестиком «×» на экране «Анализ».</p>';
    }
    return learn.hiddenQuestions.map((h, i) =>
      '<div class="learn-row"><span class="learn-text">' + U.esc(h.text) + '</span>' +
      '<button type="button" class="mini-btn" data-unhide="' + i + '">вернуть</button></div>').join('');
  }

  const TAG_GROUP_LABELS = {
    moodTags: 'Настроение и что повлияло',
    complaints: 'Жалобы'
  };

  function customTagsHtml(learn) {
    const ct = learn.customTags && typeof learn.customTags === 'object' ? learn.customTags : {};
    const ht = learn.hiddenTags && typeof learn.hiddenTags === 'object' ? learn.hiddenTags : {};
    const rows = [];
    for (const group of ['moodTags', 'complaints']) {
      const list = Array.isArray(ct[group]) ? ct[group] : [];
      list.forEach((tag, i) => {
        rows.push('<div class="learn-row"><span class="learn-text">' + U.esc(tag) +
          ' <span class="learn-meta">' + U.esc(TAG_GROUP_LABELS[group]) + '</span></span>' +
          '<button type="button" class="mini-btn" data-del-custom-tag="' + group + ':' + i + '">удалить</button></div>');
      });
      const hidden = Array.isArray(ht[group]) ? ht[group] : [];
      hidden.forEach((tag, i) => {
        rows.push('<div class="learn-row"><span class="learn-text">' + U.esc(tag) +
          ' <span class="learn-meta">' + U.esc(TAG_GROUP_LABELS[group]) + ' · скрыт</span></span>' +
          '<button type="button" class="mini-btn" data-unhide-tag="' + group + ':' + i + '">вернуть</button></div>');
      });
    }
    if (!rows.length) {
      return '<p class="hint" data-taglearn-empty>Своих и скрытых вариантов пока нет. Их можно менять в записи дня — кнопками «+ Свой вариант» и «Настроить» в блоках «Настроение и что повлияло» и «Жалобы».</p>';
    }
    return rows.join('');
  }

  function suggestionsHtml() {
    if (!D.analyze || !D.analyze.suggestWords) return '';
    const list = D.analyze.suggestWords(D.store.range(180));
    if (!list.length) {
      return '<p class="hint" data-sugg-empty>Повторяющихся новых слов пока нет — они появятся, когда накопится несколько записей.</p>';
    }
    return list.map(s =>
      '<div class="learn-row"><span class="learn-text"><b>' + U.esc(s.word) + '</b> ' +
      '<span class="learn-meta">' + s.days + ' ' + U.plural(s.days, 'день', 'дня', 'дней') + '</span></span>' +
      '<span class="learn-actions">' +
      '<button type="button" class="mini-btn accent" data-watch-word="' + U.esc(s.word) + '">следить</button>' +
      '<button type="button" class="mini-btn" data-dismiss-word="' + U.esc(s.word) + '">скрыть</button>' +
      '</span></div>').join('');
  }

  function dismissedRowHtml(learn) {
    if (!learn.dismissedWords.length) return '';
    return '<span class="learn-text"><span class="learn-meta">Скрытых слов: ' + learn.dismissedWords.length + '</span></span>' +
      '<button type="button" class="mini-btn" id="clearDismissed">показать снова</button>';
  }

  function render(container, signal) {
    const s = D.store.settings();
    const meds = s.meds || [];

    let html = '<div class="view-head"><h1>Настройки</h1></div>';

    html += '<div class="card"><div class="card-head"><span class="card-title">Как к тебе обращаться</span></div>' +
      '<div class="card-body"><input class="inp" id="setName" placeholder="Имя (для отчёта)" value="' + U.esc(s.name) + '">' +
      '<p class="hint">Появится в шапке отчёта для врача.</p></div></div>';

    html += '<div class="card"><div class="card-head"><span class="card-title">Мои лекарства</span>' +
      '<span class="card-preview">' + meds.length + '</span></div><div class="card-body">' +
      '<p class="hint">Список для быстрого выбора при заполнении дня.</p>' +
      '<div id="medListEdit">' + meds.map(m =>
        '<div class="row-line" data-med-id="' + U.esc(m.id) + '">' +
        '<input class="inp" data-med-name value="' + U.esc(m.name) + '" placeholder="Название">' +
        '<input class="inp w-dose" data-med-dose value="' + U.esc(m.dose || '') + '" placeholder="Доза">' +
        '<button type="button" class="row-del" data-del-med aria-label="Удалить">' +
        '<svg viewBox="0 0 24 24" width="18" height="18"><path fill="currentColor" d="M6 6h12v2H6V6Zm2 4h2v8H8v-8Zm6 0h2v8h-2v-8Z"/></svg></button>' +
        '</div>').join('') + '</div>' +
      '<button type="button" class="add-btn" id="addMed">+ Добавить лекарство</button></div></div>';

    html += '<div class="card"><div class="card-head"><span class="card-title">Приёмы у врача</span>' +
      '<span class="card-preview">' + D.store.visits().length + '</span></div><div class="card-body">' +
      '<p class="hint">Что изменили в лечении и что сказал врач — чтобы не забыть к следующему приёму.</p>' +
      '<button type="button" class="btn" data-goto="#/visits">Открыть приёмы у врача</button></div></div>';

    html += '<div class="card"><div class="card-head"><span class="card-title">План на трудный момент</span>' +
      '<span class="card-preview">' + (D.data && D.data.planHasContent && D.data.planHasContent(D.store.plan()) ? 'заполнен' : 'пока пусто') +
      '</span></div><div class="card-body">' +
      '<p class="hint">Ранние признаки, что помогает, что убрать подальше и кому позвонить. Показывается на экране «Стало тяжело» и попадает в отчёт врачу.</p>' +
      '<button type="button" class="btn" data-goto="#/plan">Открыть план</button></div></div>';

    html += '<div class="card"><div class="card-head"><span class="card-title">Оформление</span></div>' +
      '<div class="card-body"><div class="chips" data-theme-group>' +
      ['auto', 'light', 'dark'].map(t => '<button type="button" class="chip' + (s.theme === t ? ' is-on' : '') +
        '" data-theme="' + t + '">' + ({ auto: 'Как в системе', light: 'Светлая', dark: 'Тёмная' })[t] + '</button>').join('') +
      '</div><div class="q">Размер текста</div><div class="chips" data-font-group>' +
      [[false, 'Обычный'], [true, 'Крупный']].map(([val, label]) =>
        '<button type="button" class="chip' + (!!s.largeFont === val ? ' is-on' : '') +
        '" data-large-font="' + (val ? '1' : '0') + '">' + label + '</button>').join('') +
      '</div></div></div>';

    const learn = D.store.learning();
    const ct = learn.customTags && typeof learn.customTags === 'object' ? learn.customTags : {};
    const ht = learn.hiddenTags && typeof learn.hiddenTags === 'object' ? learn.hiddenTags : {};
    const customTagCount = ['moodTags', 'complaints']
      .reduce((n, g) => n + (Array.isArray(ct[g]) ? ct[g].length : 0) + (Array.isArray(ht[g]) ? ht[g].length : 0), 0);
    const learnCount = learn.customAliases.length + learn.customTerms.length + learn.mutedTerms.length +
      learn.hiddenQuestions.length + customTagCount;
    html += '<details class="card"><summary><span class="card-title">Настройка алгоритма</span>' +
      '<span class="card-preview">' + (learnCount ? 'изменено: ' + learnCount : 'авто') + '</span></summary>' +
      '<div class="card-body">' +
      '<p class="hint">Алгоритм подстраивается под тебя локально: можно добавить свои слова-синонимы, отключить лишние симптомы и скрыть ненужные вопросы. Всё хранится только на телефоне и попадает в бэкап.</p>' +
      '<div class="learn-section"><div class="q-sub">Мои слова → симптом</div>' +
      '<div class="row-line"><input class="inp" id="aliasPhrase" placeholder="Например: мутит, ком в горле">' +
      '<select class="inp w-term" id="aliasTerm">' + allTerms(learn).map(t =>
        '<option value="' + U.esc(t) + '">' + U.esc(t) + '</option>').join('') + '</select></div>' +
      '<button type="button" class="add-btn" id="addAlias">+ Добавить слово</button>' +
      '<div id="aliasList">' + aliasListHtml(learn) + '</div></div>' +
      '<div class="learn-section"><div class="q-sub">Новые слова из дневника</div>' +
      '<div id="suggList">' + suggestionsHtml() + '</div>' +
      '<div class="learn-row" id="dismissedRow">' + dismissedRowHtml(learn) + '</div></div>' +
      '<div class="learn-section"><div class="q-sub">Отключённые симптомы</div>' +
      '<div id="mutedList">' + mutedListHtml(learn) + '</div></div>' +
      '<div class="learn-section"><div class="q-sub">Свои варианты в чипах</div>' +
      '<div id="tagLearnList">' + customTagsHtml(learn) + '</div></div>' +
      '<div class="learn-section"><div class="q-sub">Скрытые вопросы</div>' +
      '<div id="hiddenList">' + hiddenListHtml(learn) + '</div></div>' +
      '</div></details>';

    html += '<div class="card"><div class="card-head"><span class="card-title">Данные</span></div><div class="card-body">' +
      '<p class="hint">Всё хранится только на этом устройстве. Чтобы не потерять записи при смене телефона или очистке Safari — делай бэкап.</p>' +
      '<div class="btn-col">' +
      '<button type="button" class="btn" id="btnBackup">Скачать бэкап (.json)</button>' +
      '<button type="button" class="btn" id="btnCsv">Скачать таблицу (.csv)</button>' +
      '<label class="btn file-btn">Загрузить бэкап<input type="file" id="fileImport" accept="application/json,.json" hidden></label>' +
      '<button type="button" class="btn danger" id="btnClear">Удалить все данные</button>' +
      '</div></div></div>';

    html += '<div class="card"><div class="card-head"><span class="card-title">Установка на iPhone</span></div><div class="card-body">' +
      '<ol class="steps">' +
      '<li>Открой приложение в <b>Safari</b>.</li>' +
      '<li>Нажми кнопку «Поделиться» <span class="kbd">⬆︎</span> внизу.</li>' +
      '<li>Выбери «На экран „Домой“».</li>' +
      '<li>Готово — иконка появится среди приложений, работает без интернета.</li>' +
      '</ol></div></div>';

    html += '<div class="card"><div class="card-head"><span class="card-title">О приложении</span></div><div class="card-body">' +
      '<p class="hint">«Дневник состояния» помогает подготовиться к приёму у психиатра или психотерапевта: настроение, тревога, сон, лекарства, хорошие моменты и вопросы врачу.</p>' +
      '<p class="hint">Данные не отправляются в интернет. Анализ — это простые подсчёты и поиск слов в твоих записях, а не медицинское заключение.</p>' +
      '<p class="hint">Записей в дневнике: ' + D.store.count() + '</p>' +
      '</div></div>';

    container.innerHTML = html;
    bind(container, signal);
  }

  function bind(container, signal) {
    const s = D.store.settings();
    const learn = D.store.learning();

    const nameEl = container.querySelector('#setName');
    const saveName = val => { s.name = String(val || '').trim(); D.store.save(); };
    nameEl.addEventListener('input', () => saveName(nameEl.value), { signal });
    nameEl.addEventListener('change', () => saveName(nameEl.value), { signal });

    // лекарства: читаем строки из DOM в момент сохранения,
    // чтобы быстрый уход с экрана или удаление другой строки не теряли ввод
    const saveMeds = () => {
      s.meds = Array.from(container.querySelectorAll('[data-med-id]')).map(r => ({
        id: r.getAttribute('data-med-id'),
        name: r.querySelector('[data-med-name]').value.trim(),
        dose: r.querySelector('[data-med-dose]').value.trim()
      })).filter(m => m.name);
      D.store.save();
    };

    container.addEventListener('click', ev => {
      const del = ev.target.closest('[data-del-med]');
      if (del) {
        const row = del.closest('[data-med-id]');
        row.remove();
        saveMeds();
        return;
      }

      if (ev.target.closest('#addMed')) {
        const host = container.querySelector('#medListEdit');
        const id = U.uid();
        host.insertAdjacentHTML('beforeend',
          '<div class="row-line" data-med-id="' + id + '">' +
          '<input class="inp" data-med-name placeholder="Название">' +
          '<input class="inp w-dose" data-med-dose placeholder="Доза">' +
          '<button type="button" class="row-del" data-del-med aria-label="Удалить">' +
          '<svg viewBox="0 0 24 24" width="18" height="18"><path fill="currentColor" d="M6 6h12v2H6V6Zm2 4h2v8H8v-8Zm6 0h2v8h-2v-8Z"/></svg></button>' +
          '</div>');
        host.lastElementChild.querySelector('[data-med-name]').focus();
        return;
      }

      const theme = ev.target.closest('[data-theme-group] [data-theme]');
      if (theme) {
        const t = theme.getAttribute('data-theme');
        s.theme = t;
        D.store.save();
        D.applyTheme();
        container.querySelectorAll('[data-theme-group] [data-theme]').forEach(c => c.classList.toggle('is-on', c === theme));
        return;
      }

      const fontBtn = ev.target.closest('[data-font-group] [data-large-font]');
      if (fontBtn) {
        s.largeFont = fontBtn.getAttribute('data-large-font') === '1';
        D.store.save();
        D.applyTheme();
        container.querySelectorAll('[data-font-group] [data-large-font]').forEach(c => c.classList.toggle('is-on', c === fontBtn));
        D.toast(s.largeFont ? 'Крупный шрифт включён' : 'Обычный шрифт');
        return;
      }

      const delAlias = ev.target.closest('[data-del-alias]');
      if (delAlias) {
        const i = parseInt(delAlias.getAttribute('data-del-alias'), 10);
        learn.customAliases.splice(i, 1);
        D.store.save();
        container.querySelector('#aliasList').innerHTML = aliasListHtml(learn);
        return;
      }

      if (ev.target.closest('#addAlias')) {
        const phraseEl = container.querySelector('#aliasPhrase');
        const termEl = container.querySelector('#aliasTerm');
        const alias = phraseEl.value.trim().toLowerCase();
        const term = termEl.value;
        if (!alias) { D.toast('Напиши слово или фразу'); phraseEl.focus(); return; }
        if (learn.customAliases.some(c => c.alias.toLowerCase() === alias && c.term === term)) {
          D.toast('Такое слово уже есть');
          return;
        }
        const existed = learn.customAliases.some(c => c.alias.toLowerCase() === alias);
        if (existed) learn.customAliases = learn.customAliases.filter(c => c.alias.toLowerCase() !== alias);
        learn.customAliases.push({ alias, term });
        learn.mutedTerms = learn.mutedTerms.filter(t => t !== term);
        D.store.save();
        phraseEl.value = '';
        container.querySelector('#aliasList').innerHTML = aliasListHtml(learn);
        container.querySelector('#mutedList').innerHTML = mutedListHtml(learn);
        D.toast('Слово добавлено в алгоритм');
        return;
      }

      const unmute = ev.target.closest('[data-unmute]');
      if (unmute) {
        const i = parseInt(unmute.getAttribute('data-unmute'), 10);
        learn.mutedTerms.splice(i, 1);
        D.store.save();
        container.querySelector('#mutedList').innerHTML = mutedListHtml(learn);
        D.toast('Симптом снова включён');
        return;
      }

      const unhide = ev.target.closest('[data-unhide]');
      if (unhide) {
        const i = parseInt(unhide.getAttribute('data-unhide'), 10);
        learn.hiddenQuestions.splice(i, 1);
        D.store.save();
        container.querySelector('#hiddenList').innerHTML = hiddenListHtml(learn);
        D.toast('Вопрос снова показывается');
        return;
      }

      const delCustomTag = ev.target.closest('[data-del-custom-tag]');
      if (delCustomTag) {
        const parts = (delCustomTag.getAttribute('data-del-custom-tag') || '').split(':');
        const group = parts[0], idx = parseInt(parts[1], 10);
        if (learn.customTags && Array.isArray(learn.customTags[group]) && idx >= 0) {
          learn.customTags[group].splice(idx, 1);
          D.store.save();
          container.querySelector('#tagLearnList').innerHTML = customTagsHtml(learn);
          D.toast('Вариант убран');
        }
        return;
      }

      const unhideTag = ev.target.closest('[data-unhide-tag]');
      if (unhideTag) {
        const parts = (unhideTag.getAttribute('data-unhide-tag') || '').split(':');
        const group = parts[0], idx = parseInt(parts[1], 10);
        if (learn.hiddenTags && Array.isArray(learn.hiddenTags[group]) && idx >= 0) {
          learn.hiddenTags[group].splice(idx, 1);
          D.store.save();
          container.querySelector('#tagLearnList').innerHTML = customTagsHtml(learn);
          D.toast('Стандартный заголовок возвращён');
        }
        return;
      }

      const watchWord = ev.target.closest('[data-watch-word]');
      if (watchWord) {
        const word = watchWord.getAttribute('data-watch-word');
        if (!learn.customTerms.includes(word)) learn.customTerms.push(word);
        learn.mutedTerms = learn.mutedTerms.filter(t => t !== word);
        learn.dismissedWords = learn.dismissedWords.filter(w => w !== word);
        D.store.save();
        const row = watchWord.closest('.learn-row');
        const host = container.querySelector('#suggList');
        if (row) row.remove();
        if (host && !host.querySelector('.learn-row')) host.innerHTML = suggestionsHtml();
        const sel = container.querySelector('#aliasTerm');
        if (sel && !Array.from(sel.options).some(o => o.value === word)) {
          const o = document.createElement('option');
          o.value = word; o.textContent = word;
          sel.appendChild(o);
        }
        container.querySelector('#dismissedRow').innerHTML = dismissedRowHtml(learn);
        D.toast('Теперь алгоритм следит за словом «' + word + '»');
        return;
      }

      const dismissWord = ev.target.closest('[data-dismiss-word]');
      if (dismissWord) {
        const word = dismissWord.getAttribute('data-dismiss-word');
        if (word && !learn.dismissedWords.includes(word)) learn.dismissedWords.push(word);
        D.store.save();
        const row = dismissWord.closest('.learn-row');
        const host = container.querySelector('#suggList');
        if (row) row.remove();
        if (host && !host.querySelector('.learn-row')) host.innerHTML = suggestionsHtml();
        container.querySelector('#dismissedRow').innerHTML = dismissedRowHtml(learn);
        return;
      }

      if (ev.target.closest('#clearDismissed')) {
        learn.dismissedWords = [];
        D.store.save();
        container.querySelector('#suggList').innerHTML = suggestionsHtml();
        container.querySelector('#dismissedRow').innerHTML = dismissedRowHtml(learn);
        return;
      }

      if (ev.target.closest('#btnBackup')) {
        const blob = new Blob([D.store.exportJSON()], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'dnevnik-' + U.todayISO() + '.json';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
        D.toast('Бэкап сохранён');
        return;
      }

      if (ev.target.closest('#btnCsv')) {
        if (!D.store.count()) { D.toast('Записей пока нет'); return; }
        const blob = new Blob([D.store.exportCSV()], { type: 'text/csv;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'dnevnik-' + U.todayISO() + '.csv';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
        D.toast('Таблица сохранена');
        return;
      }

      if (ev.target.closest('#btnClear')) {
        if (confirm('Удалить все записи? Это нельзя отменить. Сначала лучше скачать бэкап.')) {
          D.store.clearAll();
          D.applyTheme();
          D.toast('Все данные удалены');
          D.navigate('#/today');
        }
        return;
      }
    }, { signal });

    // обновление названий лекарств
    container.addEventListener('input', ev => {
      if (ev.target.matches('[data-med-name],[data-med-dose]')) saveMeds();
    }, { signal });
    container.addEventListener('change', ev => {
      if (ev.target.matches('[data-med-name],[data-med-dose]')) saveMeds();
    }, { signal });

    container.querySelector('#fileImport').addEventListener('change', function () {
      const file = this.files && this.files[0];
      if (!file) return;
      this.value = '';
      if (D.store.count() > 0 &&
          !confirm('Загрузить бэкап? Текущие записи на этом устройстве будут заменены данными из файла.')) {
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const n = D.store.importJSON(String(reader.result));
          D.applyTheme();
          D.toast('Загружено записей: ' + n);
          D.navigate('#/history');
        } catch (err) {
          alert('Не получилось загрузить файл: ' + err.message);
        }
      };
      reader.readAsText(file);
    }, { signal });
  }

  D.views = D.views || {};
  D.views.settings = { render };
})();
