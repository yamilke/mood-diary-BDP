/* Вкладка «Осознание»: разбор дня по триаде КПТ или АСТ. Данные хранятся в записи дня. */
(function () {
  'use strict';
  const D = (window.D = window.D || {});
  const U = D.util;
  const S = () => D.store;

  const FIELDS = {
    cbt: [
      { key: 'thought', title: 'Мысли', q: 'Что промелькнуло в голове?',
        ph: 'Например: «Я не справлюсь», «Все заметят, что я волнуюсь»…' },
      { key: 'emotion', title: 'Эмоции', q: 'Что ты почувствовал(а)?',
        ph: 'Тревога, стыд, злость, грусть, пустота…' },
      { key: 'behavior', title: 'Поведение', q: 'Что сделал(а) или хотелось сделать?',
        ph: 'Отложил(а) дела, ушёл(ла) в телефон, замолчал(а), погулял(а)…' }
    ],
    act: [
      { key: 'openness', title: 'Открытость', q: 'Какие мысли и чувства ты замечаешь и готов(а) принять, не борясь с ними?',
        ph: 'Например: «Опять тревога — я замечаю её и не спорю с ней»…' },
      { key: 'awareness', title: 'Осознанность', q: 'Что ты замечаешь прямо сейчас — в теле и вокруг?',
        ph: 'Дыхание, опора под ногами, звуки, напряжение в плечах…' },
      { key: 'action', title: 'Вовлечённость', q: 'Что для тебя важно и какой маленький шаг можно сделать?',
        ph: 'Позвонить близкому, выйти на 5 минут, лечь спать вовремя…' }
    ]
  };

  const MODE_TITLES = { cbt: 'КПТ-триада', act: 'Триада АСТ' };
  const MODE_HINTS = {
    cbt: 'Мысль → эмоция → поведение. Это не диагноз, а способ увидеть, как одно звено поддерживает другое.',
    act: 'Открытость → осознанность → вовлечённость. Не про «правильные» мысли, а про то, как замечать и действовать по ценностям.'
  };

  const CHOICE_FIELDS = [
    ['thoughts', 'Мысли', 'Что промелькнуло в голове?', 'Например: «Я не справлюсь», «Опять всё сломается»…'],
    ['feelings', 'Чувства и ощущения', 'Что ты почувствовал(а) — в душе и в теле?', 'Тревога, стыд, пустота; напряжение в плечах, ком в горле…'],
    ['strategies', 'Стратегии', 'Что ты делаешь, чтобы избежать этого опыта?', 'Откладываю, ухожу в телефон, молчу, спорю, пью…'],
    ['values', 'Ценности', 'Каким человеком ты хочешь быть?', 'Например: честным, заботливым, смелым, спокойным…'],
    ['actions', 'Ценностные действия', 'Что можно делать по этим ценностям — даже когда тяжело?', 'Позвонить близкому, выйти на прогулку, сказать «мне нужна помощь»…'],
    ['goals', 'Цели', 'Куда ты хочешь прийти?', 'Маленькие и большие цели — как угодно…'],
    ['skills', 'Навыки / сильные стороны', 'На что ты можешь опереться?', 'Что уже получается, чему научился(ась), кто поддерживает…'],
    ['problem', 'Вызов / проблема', 'Что сейчас мешает двигаться к жизни, которой хочется?', 'Например: тревога перед людьми, нехватка денег, усталость…'],
    ['context', 'Ситуация / контекст', 'Где, когда и с кем это происходит?', 'Например: на работе, вечером, когда остаюсь один(одна)…']
  ];

  const CHOICE_TEXT_KEYS = CHOICE_FIELDS.map(x => x[0]);

  function currentMode() {
    return S().settings().triadMode === 'act' ? 'act' : 'cbt';
  }

  function fieldId(mode, key) { return 'triad.' + mode + '.' + key; }

  function choiceChips(selected) {
    const sel = new Set(selected || []);
    return '<div class="chips" data-choice-hooks>' + (D.data.choiceHooks || []).map(h =>
      '<button type="button" class="chip' + (sel.has(h) ? ' is-on' : '') + '" data-choice-hook="' + U.esc(h) +
      '" aria-pressed="' + sel.has(h) + '">' + U.esc(h) + '</button>'
    ).join('') + '</div>';
  }

  function yesNoChips(name, value) {
    return '<div class="chips choice-yn" data-choice-yn="' + name + '">' + ['да', 'нет'].map(v =>
      '<button type="button" class="chip' + (value === v ? ' is-on' : '') + '" data-choice-yn-val="' + v + '">' +
      (v === 'да' ? 'Да' : 'Нет') + '</button>'
    ).join('') + '</div>';
  }

  function choiceStep(key, title, q, ph, value) {
    return '<div class="triad-step">' +
      '<div class="triad-step-head"><h3>' + U.esc(title) + '</h3></div>' +
      (q ? '<div class="q">' + U.esc(q) + '</div>' : '') +
      '<textarea class="inp ta" rows="2" data-choice-field="' + key + '" placeholder="' + U.esc(ph) + '">' +
      U.esc(value || '') + '</textarea></div>';
  }

  function choiceFilled(cp) {
    if (!cp) return 0;
    let n = (cp.hooks || []).length;
    for (const key of CHOICE_TEXT_KEYS.concat(['works', 'fearPast'])) if (String(cp[key] || '').trim()) n++;
    return n;
  }

  function choicePointHtml(e) {
    const cp = e.choicePoint || {};
    const filled = choiceFilled(cp);
    return '<details class="card choice-card"' + (filled ? ' open' : '') + '>' +
      '<summary><span class="card-title">Точка выбора</span>' +
      '<span class="card-preview">' + (filled ? 'заполнено: ' + filled : 'по желанию') + '</span></summary>' +
      '<div class="card-body">' +
      '<p class="hint">Куда я двигаюсь: <b>ОТ</b> — от жизни, которой хочу жить (избегание), или <b>К</b> — к ней (по ценностям). ' +
      'Заполняй, что получается, — это не тест и не оценка.</p>' +

      '<div class="choice-map" aria-hidden="true">' +
      '<div class="choice-map-side"><span class="choice-map-arrow">←</span>' +
      '<span class="choice-map-label">Сливаюсь</span></div>' +
      '<div class="choice-map-center">Точка<br>выбора</div>' +
      '<div class="choice-map-side is-right"><span class="choice-map-label">Расцепляюсь</span>' +
      '<span class="choice-map-arrow">→</span></div>' +
      '</div>' +

      '<div class="choice-block"><div class="choice-block-head">ОТ · что уводит в сторону</div>' +
      '<div class="triad-step"><div class="triad-step-head"><h3>Что сажает меня на крючок</h3></div>' +
      '<div class="q">Что держит в ловушке?</div>' + choiceChips(cp.hooks) + '</div>' +
      choiceStep('thoughts', 'Мысли', 'Что промелькнуло в голове?', 'Например: «Я не справлюсь»…', cp.thoughts) +
      choiceStep('feelings', 'Чувства и ощущения', 'Что ты почувствовал(а) — в душе и в теле?', 'Тревога, стыд, напряжение в плечах…', cp.feelings) +
      choiceStep('strategies', 'Стратегии', 'Что ты делаешь, чтобы избежать этого опыта?', 'Откладываю, ухожу в телефон, молчу…', cp.strategies) +
      '<div class="triad-step"><div class="triad-step-head"><h3>Работает ли это в долгосрочной перспективе?</h3></div>' +
      yesNoChips('works', cp.works) + '</div>' +
      '<div class="triad-step"><div class="triad-step-head"><h3>Есть страх перед прошлым неприятным опытом?</h3></div>' +
      yesNoChips('fearPast', cp.fearPast) + '</div>' +
      '</div>' +

      '<div class="choice-block"><div class="choice-block-head">К · к жизни, которой хочу жить</div>' +
      choiceStep('values', 'Ценности', 'Каким человеком ты хочешь быть?', 'Честным, заботливым, смелым…', cp.values) +
      choiceStep('actions', 'Ценностные действия', 'Что можно делать по этим ценностям — даже когда тяжело?', 'Позвонить близкому, выйти на прогулку…', cp.actions) +
      choiceStep('goals', 'Цели', 'Куда ты хочешь прийти?', 'Маленькие и большие цели…', cp.goals) +
      choiceStep('skills', 'Навыки / сильные стороны', 'На что ты можешь опереться?', 'Что уже получается, кто поддерживает…', cp.skills) +
      choiceStep('problem', 'Вызов / проблема', 'Что сейчас мешает двигаться к жизни, которой хочется?', 'Тревога перед людьми, усталость…', cp.problem) +
      choiceStep('context', 'Ситуация / контекст', 'Где, когда и с кем это происходит?', 'На работе, вечером, когда остаюсь один(одна)…', cp.context) +
      '</div>' +

      '<p class="hint">Сохраняется в записи дня и попадает в отчёт для врача.</p>' +
      '</div></details>';
  }

  function daySummaryHtml(e, date) {
    const bits = [];
    if (e.mood != null) bits.push('настроение ' + U.num(e.mood, 0) + '/10');
    if (e.anxiety != null) bits.push('тревога ' + U.num(e.anxiety, 0) + '/10');
    if (e.energy != null) bits.push('энергия ' + U.num(e.energy, 0) + '/10');
    if (e.complaints.length) bits.push('жалобы: ' + e.complaints.join(', '));
    const notes = [];
    if ((e.moodWhy || '').trim()) notes.push('настроение: ' + e.moodWhy.trim());
    if ((e.anxietyWhy || '').trim()) notes.push('тревога: ' + e.anxietyWhy.trim());
    if ((e.anxietyThoughts || '').trim()) notes.push('мысли при тревоге: ' + e.anxietyThoughts.trim());
    if ((e.anxietyHelp || '').trim()) notes.push('что помогает: ' + e.anxietyHelp.trim());
    for (const label of e.complaints) {
      const note = e.complaintDetails && e.complaintDetails[label];
      if ((note || '').trim()) notes.push(label + ': ' + note.trim());
    }
    if ((e.diary || '').trim()) notes.push('дневник: ' + (e.diary.trim().length > 160 ? e.diary.trim().slice(0, 160) + '…' : e.diary.trim()));
    if (e.good.length) notes.push('хорошие моменты: ' + e.good.slice(0, 4).join(', '));

    let html = '<div class="triad-day">';
    if (!bits.length && !notes.length) {
      html += '<p class="hint">За этот день запись пока пустая. Триаду можно заполнить с нуля — или сначала отметить день.</p>';
    } else {
      if (bits.length) html += '<div class="triad-day-bits">' + bits.map(b => '<span class="pill">' + U.esc(b) + '</span>').join('') + '</div>';
      if (notes.length) html += '<ul class="triad-day-notes">' + notes.map(n => '<li>' + U.esc(n) + '</li>').join('') + '</ul>';
    }
    html += '<div class="triad-day-actions">' +
      '<button type="button" class="btn" data-triad-fill>Подставить из записи дня</button>' +
      '<button type="button" class="btn" data-goto="#/entry/' + date + '">Открыть запись дня</button>' +
      '</div></div>';
    return html;
  }

  function complaintBits(e) {
    const notes = [];
    for (const label of e.complaints || []) {
      const note = e.complaintDetails && e.complaintDetails[label];
      if ((note || '').trim()) notes.push(label + ': ' + note.trim());
    }
    return { notes };
  }

  function suggestionsFromEntry(e, mode) {
    const { notes } = complaintBits(e);
    if (mode === 'act') {
      return {
        openness: notes.join('; ') || (e.anxietyWhy || '').trim() || (e.moodWhy || '').trim(),
        awareness: e.complaints.join(', '),
        action: e.good.length ? e.good.join(', ') : (e.questions.length ? e.questions[0] : (e.diary || '').trim())
      };
    }
    const emot = [];
    if (e.mood != null) emot.push('настроение ' + U.num(e.mood, 0) + '/10');
    if (e.anxiety != null) emot.push('тревога ' + U.num(e.anxiety, 0) + '/10');
    if (e.complaints.length) emot.push(e.complaints.join(', '));
    if (e.energy != null) emot.push('энергия ' + U.num(e.energy, 0) + '/10');
    const thought = [e.moodWhy, e.anxietyWhy, (e.anxietyThoughts || '').trim()].map(s => (s || '').trim()).filter(Boolean).join('; ');
    const behavior = (e.diary || '').trim() || (e.panicNote || '').trim() ||
      (e.good.length ? 'Хорошие моменты: ' + e.good.join(', ') : '');
    return {
      thought: thought || notes.join('; '),
      emotion: emot.join(', '),
      behavior
    };
  }

  function render(container, signal, date) {
    date = date || U.todayISO();
    const e = S().entry(date);
    const mode = currentMode();
    const isToday = date === U.todayISO();
    const prev = U.addDays(date, -1);
    const next = U.addDays(date, 1);
    const canNext = next <= U.todayISO();

    const triad = e.triad || {};
    const fields = FIELDS[mode].map((f, i) => {
      const val = (triad[mode] && triad[mode][f.key]) || '';
      return '<div class="triad-step">' +
        '<div class="triad-step-head"><span class="triad-num">' + (i + 1) + '</span><h3>' + U.esc(f.title) + '</h3></div>' +
        '<div class="q">' + U.esc(f.q) + '</div>' +
        '<textarea class="inp ta" rows="3" data-triad-field="' + fieldId(mode, f.key) + '" placeholder="' + U.esc(f.ph) + '">' + U.esc(val) + '</textarea>' +
        '</div>';
    }).join('');

    const html = '' +
      '<div class="view-head"><h1>Осознание</h1>' +
      '<p class="sub">Триада КПТ или АСТ: заметить, что было в мыслях и чувствах, какой был поступок и что можно изменить. Это не диагноз и не медицинский совет.</p></div>' +

      '<div class="daynav">' +
      '<button type="button" class="nav-btn" data-goto="#/triad/' + prev + '" aria-label="Предыдущий день">‹</button>' +
      '<div class="daynav-center">' +
      '<div class="daynav-date">' + U.fmtDate(date) + '</div>' +
      '<div class="daynav-sub">' + U.weekdayName(date) + (isToday ? ' · сегодня' : ' · ' + U.humanDay(date)) + '</div>' +
      '</div>' +
      '<button type="button" class="nav-btn"' + (canNext ? ' data-goto="#/triad/' + next + '"' : ' disabled') + ' aria-label="Следующий день">›</button>' +
      '</div>' +

      '<div class="card"><div class="card-head"><span class="card-title">Что разбираем</span>' +
      '<span class="card-preview savestate" data-triad-save>автосохранение</span></div>' +
      '<div class="card-body"><div class="chips triad-mode-chips">' +
      '<button type="button" class="chip' + (mode === 'cbt' ? ' is-on' : '') + '" data-triad-mode="cbt">КПТ</button>' +
      '<button type="button" class="chip' + (mode === 'act' ? ' is-on' : '') + '" data-triad-mode="act">АСТ</button>' +
      '</div><p class="hint triad-mode-hint">' + U.esc(MODE_HINTS[mode]) + '</p></div></div>' +

      '<div class="card"><div class="card-head"><span class="card-title">Опора на запись дня</span></div>' +
      '<div class="card-body">' + daySummaryHtml(e, date) + '</div></div>' +

      '<div class="card"><div class="card-head"><span class="card-title">' + MODE_TITLES[mode] + '</span></div>' +
      '<div class="card-body triad-steps" data-triad-form>' + fields +
      '<p class="hint">Заполняй своими словами. Достаточно одного-двух пунктов — и уже видно, где можно что-то изменить. Триада сохраняется в записи дня и попадает в отчёт для врача.</p>' +
      '</div></div>' +

      choicePointHtml(e);

    container.innerHTML = html;
    bind(container, date, signal);
  }

  function saveTriad(container, date) {
    const e = S().entry(date);
    const t = e.triad;
    container.querySelectorAll('[data-triad-field]').forEach(el => {
      const parts = (el.getAttribute('data-triad-field') || '').split('.');
      const m = parts[1], key = parts[2];
      if (m && key && t[m] && Object.prototype.hasOwnProperty.call(t[m], key)) t[m][key] = el.value;
    });
    e.triad = t;
    if (D.analyze.hasContent(e)) S().setEntry(e);
    else S().deleteEntry(date);
    const st = container.querySelector('[data-triad-save]');
    if (st) st.textContent = S().lastSaveOk === false ? 'Не сохранено' : 'Сохранено ✓';
  }

  function saveChoice(container, date) {
    const e = S().entry(date);
    const cp = e.choicePoint || {};
    container.querySelectorAll('[data-choice-field]').forEach(el => {
      const key = el.getAttribute('data-choice-field');
      if (key && CHOICE_TEXT_KEYS.includes(key)) cp[key] = el.value;
    });
    cp.hooks = Array.from(container.querySelectorAll('[data-choice-hook].is-on'))
      .map(b => b.getAttribute('data-choice-hook')).filter(Boolean);
    for (const name of ['works', 'fearPast']) {
      const on = container.querySelector('[data-choice-yn="' + name + '"] .chip.is-on');
      cp[name] = on ? on.getAttribute('data-choice-yn-val') : '';
    }
    e.choicePoint = cp;
    if (D.analyze.hasContent(e)) S().setEntry(e);
    else S().deleteEntry(date);
    const n = choiceFilled(cp);
    const card = container.querySelector('details.choice-card');
    if (card) {
      const pv = card.querySelector('.card-preview');
      if (pv) pv.textContent = n ? 'заполнено: ' + n : 'по желанию';
      if (n) card.setAttribute('open', '');
    }
    const st = container.querySelector('[data-triad-save]');
    if (st) st.textContent = S().lastSaveOk === false ? 'Не сохранено' : 'Сохранено ✓';
  }

  function bind(container, date, signal) {
    container.addEventListener('click', ev => {
      const modeBtn = ev.target.closest('[data-triad-mode]');
      if (modeBtn) {
        saveTriad(container, date);
        const mode = modeBtn.getAttribute('data-triad-mode') === 'act' ? 'act' : 'cbt';
        S().settings().triadMode = mode;
        S().save();
        D.rerender();
        return;
      }

      const hook = ev.target.closest('[data-choice-hook]');
      if (hook) {
        const on = !hook.classList.contains('is-on');
        hook.classList.toggle('is-on', on);
        hook.setAttribute('aria-pressed', on ? 'true' : 'false');
        saveChoice(container, date);
        return;
      }

      const yn = ev.target.closest('[data-choice-yn-val]');
      if (yn) {
        const group = yn.closest('[data-choice-yn]');
        if (!group) return;
        group.querySelectorAll('.chip').forEach(b => {
          const on = b === yn;
          b.classList.toggle('is-on', on);
          b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        saveChoice(container, date);
        return;
      }

      const fill = ev.target.closest('[data-triad-fill]');
      if (fill) {
        const mode = currentMode();
        const e = S().entry(date);
        const sug = suggestionsFromEntry(e, mode);
        let filled = 0;
        container.querySelectorAll('[data-triad-field]').forEach(el => {
          const parts = (el.getAttribute('data-triad-field') || '').split('.');
          if (parts[1] !== mode) return;
          const val = String(sug[parts[2]] || '').trim();
          if (!el.value.trim() && val) { el.value = val; filled++; }
        });
        saveTriad(container, date);
        D.toast(filled ? 'Пустые поля заполнены из записи дня' : 'В записи дня пока мало данных или поля уже заполнены');
        return;
      }
    }, { signal });

    const onEdit = ev => {
      if (!ev.target || !ev.target.matches) return;
      if (ev.target.matches('[data-triad-field]')) saveTriad(container, date);
      else if (ev.target.matches('[data-choice-field]')) saveChoice(container, date);
    };
    container.addEventListener('input', onEdit, { signal });
    container.addEventListener('change', onEdit, { signal });
  }

  D.views = D.views || {};
  D.views.triad = { render };
})();
