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

  function hiddenTagsHtml(learn) {
    const ht = U.hiddenTagsOf(learn);
    const rows = [];
    for (const group of ['moodTags', 'complaints']) {
      const hidden = Array.isArray(ht[group]) ? ht[group] : [];
      hidden.forEach((tag, i) => {
        rows.push('<div class="learn-row"><span class="learn-text">' + U.esc(tag) +
          ' <span class="learn-meta">' + U.esc(TAG_GROUP_LABELS[group]) + ' · скрыт</span></span>' +
          '<button type="button" class="mini-btn" data-unhide-tag="' + group + ':' + i + '">вернуть</button></div>');
      });
    }
    if (!rows.length) {
      return '<p class="hint" data-taglearn-empty>Скрытых заголовков нет. Убрать или вернуть заголовки можно в записи дня кнопкой «Настроить» в блоках «Настроение и что повлияло» и «Жалобы».</p>';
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
    const simple = !!s.simpleView;

    let html = '<div class="view-head"><h1>Настройки</h1></div>';

    /* --- Лечение: лекарства, приёмы, план, разбор --- */
    html += '<details class="card"><summary><span class="card-title">Лечение</span>' +
      '<span class="card-preview">' + (meds.length ? 'лекарств: ' + meds.length : 'лекарства и приёмы') + '</span></summary>' +
      '<div class="card-body">' +
      '<div class="learn-section"><div class="q-sub">Мои лекарства</div>' +
      '<p class="hint">Список для быстрого выбора в записи дня.</p>' +
      '<div id="medListEdit">' + meds.map(m =>
        '<div class="row-line" data-med-id="' + U.esc(m.id) + '">' +
        '<input class="inp" data-med-name value="' + U.esc(m.name) + '" placeholder="Название">' +
        '<input class="inp w-dose" data-med-dose value="' + U.esc(m.dose || '') + '" placeholder="Доза">' +
        '<button type="button" class="row-del" data-del-med aria-label="Удалить">' +
        '<svg viewBox="0 0 24 24" width="18" height="18"><path fill="currentColor" d="M6 6h12v2H6V6Zm2 4h2v8H8v-8Zm6 0h2v8h-2v-8Z"/></svg></button>' +
        '</div>').join('') + '</div>' +
      '<button type="button" class="add-btn" id="addMed">+ Добавить лекарство</button></div>' +

      '<div class="learn-section"><div class="q-sub">Приёмы у врача</div>' +
      '<p class="hint">Записей: ' + D.store.visits().length + '. Что изменили в лечении и что сказал врач.</p>' +
      '<button type="button" class="btn" data-goto="#/visits">Открыть приёмы</button></div>' +

      '<div class="learn-section"><div class="q-sub">План на трудный момент</div>' +
      '<p class="hint">' + (D.data && D.data.planHasContent && D.data.planHasContent(D.store.plan()) ? 'Заполнен.' : 'Пока пусто.') +
      ' Признаки кризиса, шаги, люди и контакты. Виден на «Стало тяжело» и в отчёте врачу.</p>' +
      '<button type="button" class="btn" data-goto="#/plan">Открыть план</button></div>' +

      (simple ? '' :
        '<div class="learn-section"><div class="q-sub">Разбор ситуации</div>' +
        '<p class="hint">Разборов: ' + D.store.chains().length + '. Событие → мысли → эмоции → порыв → навык.</p>' +
        '<button type="button" class="btn" data-goto="#/chains">Открыть разборы</button></div>') +
      '<div class="learn-section"><div class="q-sub">Опоры и навыки</div>' +
      '<p class="hint">Ядро, убеждения, люди, этапы и 5 типов стресса; справочник навыков, лист для близкого и вопросы врачу.</p>' +
      '<div class="btn-col">' +
      '<button type="button" class="btn" data-goto="#/ground">Опоры</button>' +
      '<button type="button" class="btn" data-goto="#/skills">Навыки</button>' +
      '<button type="button" class="btn" data-goto="#/close">Близкому</button>' +
      '<button type="button" class="btn" data-goto="#/doctor">Врачу: вопросы</button>' +
      '</div></div>' +
      '</div></details>';

    /* --- Данные --- */
    html += '<details class="card"><summary><span class="card-title">Данные и бэкап</span>' +
      '<span class="card-preview">записей: ' + D.store.count() + '</span></summary>' +
      '<div class="card-body">' +
      '<div class="learn-section"><div class="q-sub">Как к тебе обращаться</div>' +
      '<input class="inp" id="setName" placeholder="Имя (для отчёта)" value="' + U.esc(s.name) + '">' +
      '<p class="hint">Появится в шапке отчёта врачу.</p></div>' +
      '<div class="learn-section"><div class="q-sub">Резервная копия</div>' +
      '<p class="hint">Всё хранится только на этом телефоне. Перед сменой устройства или очисткой Safari сделай бэкап. Подходит и старый бэкап «Навыков и опор».</p>' +
      '<div class="btn-col">' +
      '<button type="button" class="btn" id="btnBackup">Скачать бэкап (.json)</button>' +
      '<button type="button" class="btn" id="btnCsv">Скачать таблицу (.csv)</button>' +
      '<label class="btn file-btn">Загрузить бэкап<input type="file" id="fileImport" accept="application/json,.json" hidden></label>' +
      '<button type="button" class="btn danger" id="btnClear">Удалить все данные</button>' +
      '</div></div></div></details>';

    /* --- Вид --- */
    const themeName = ({ auto: 'как в системе', light: 'светлая', dark: 'тёмная', black: 'чёрная' })[s.theme || 'auto'];
    html += '<details class="card"><summary><span class="card-title">Вид</span>' +
      '<span class="card-preview">' + themeName + (s.largeFont ? ' · крупный шрифт' : '') + (simple ? ' · простой' : '') + '</span></summary>' +
      '<div class="card-body">' +
      '<div class="chips" data-theme-group>' +
      ['auto', 'light', 'dark', 'black'].map(t => '<button type="button" class="chip' + (s.theme === t ? ' is-on' : '') +
        '" data-theme="' + t + '">' + ({ auto: 'Как в системе', light: 'Светлая', dark: 'Тёмная', black: 'Чёрная' })[t] + '</button>').join('') +
      '</div><div class="q">Размер текста</div><div class="chips" data-font-group>' +
      [[false, 'Обычный'], [true, 'Крупный']].map(([val, label]) =>
        '<button type="button" class="chip' + (!!s.largeFont === val ? ' is-on' : '') +
        '" data-large-font="' + (val ? '1' : '0') + '">' + label + '</button>').join('') +
      '</div><div class="q">Сколько показывать</div><div class="chips" data-simple-group>' +
      [[false, 'Полный'], [true, 'Простой']].map(([val, label]) =>
        '<button type="button" class="chip' + (simple === val ? ' is-on' : '') +
        '" data-simple-view="' + (val ? '1' : '0') + '">' + label + '</button>').join('') +
      '</div><p class="hint">Простой вид убирает разбор, эмоции и психоз — остаются день, история, итоги и помощь.</p>' +
      '</div></details>';

    /* --- Алгоритм --- */
    const learn = D.store.learning();
    const ht = U.hiddenTagsOf(learn);
    const hiddenTagCount = ['moodTags', 'complaints']
      .reduce((n, g) => n + (Array.isArray(ht[g]) ? ht[g].length : 0), 0);
    const learnCount = learn.customAliases.length + learn.customTerms.length + learn.mutedTerms.length +
      learn.hiddenQuestions.length + hiddenTagCount;
    html += '<details class="card"><summary><span class="card-title">Настройка алгоритма</span>' +
      '<span class="card-preview">' + (learnCount ? 'изменено: ' + learnCount : 'авто') + '</span></summary>' +
      '<div class="card-body">' +
      '<p class="hint">Алгоритм подстраивается под тебя локально: свои слова-синонимы, отключённые симптомы, скрытые вопросы. Всё в бэкапе.</p>' +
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
      '<div class="learn-section"><div class="q-sub">Скрытые заголовки в чипах</div>' +
      '<div id="tagLearnList">' + hiddenTagsHtml(learn) + '</div></div>' +
      '<div class="learn-section"><div class="q-sub">Скрытые вопросы</div>' +
      '<div id="hiddenList">' + hiddenListHtml(learn) + '</div></div>' +
      '</div></details>';

    /* --- Установка и о приложении --- */
    html += '<details class="card"><summary><span class="card-title">Установка и о приложении</span></summary>' +
      '<div class="card-body">' +
      '<div class="learn-section"><div class="q-sub">Установка на iPhone</div>' +
      '<ol class="steps">' +
      '<li>Открой приложение в <b>Safari</b>.</li>' +
      '<li>Нажми «Поделиться» <span class="kbd">⬆︎</span> внизу.</li>' +
      '<li>Выбери «На экран „Домой“».</li>' +
      '<li>Готово — иконка появится среди приложений, работает без интернета.</li>' +
      '</ol></div>' +
      '<p class="hint">«Дневник и опоры» помогает подготовиться к приёму у психиатра или психотерапевта: настроение, тревога, сон, лекарства, хорошие моменты и вопросы врачу. Плюс навыки и опоры из книг по ДБТ и ПРЛ.</p>' +
      '<p class="hint">Данные не отправляются в интернет. Анализ — простые подсчёты и поиск слов в записях, а не медицинское заключение.</p>' +
      '</div></details>';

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

      const simpleBtn = ev.target.closest('[data-simple-group] [data-simple-view]');
      if (simpleBtn) {
        s.simpleView = simpleBtn.getAttribute('data-simple-view') === '1';
        D.store.save();
        D.applyTheme();
        D.rerender();
        D.toast(s.simpleView ? 'Простой вид включён' : 'Полный вид');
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

      const unhideTag = ev.target.closest('[data-unhide-tag]');
      if (unhideTag) {
        const parts = (unhideTag.getAttribute('data-unhide-tag') || '').split(':');
        const group = parts[0], idx = parseInt(parts[1], 10);
        if (learn.hiddenTags && Array.isArray(learn.hiddenTags[group]) && idx >= 0) {
          learn.hiddenTags[group].splice(idx, 1);
          D.store.save();
          container.querySelector('#tagLearnList').innerHTML = hiddenTagsHtml(learn);
          D.toast('Заголовок возвращён');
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
