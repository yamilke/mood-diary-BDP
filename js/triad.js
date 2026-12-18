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

  function currentMode() {
    return S().settings().triadMode === 'act' ? 'act' : 'cbt';
  }

  function fieldId(mode, key) { return 'triad.' + mode + '.' + key; }

  function daySummaryHtml(e, date) {
    const bits = [];
    if (e.mood != null) bits.push('настроение ' + U.num(e.mood, 0) + '/10');
    if (e.anxiety != null) bits.push('тревога ' + U.num(e.anxiety, 0) + '/10');
    if (e.energy != null) bits.push('энергия ' + U.num(e.energy, 0) + '/10');
    if (e.symptoms.length) bits.push('проявления: ' + e.symptoms.join(', '));
    const notes = [];
    if ((e.moodWhy || '').trim()) notes.push('настроение: ' + e.moodWhy.trim());
    if ((e.anxietyWhy || '').trim()) notes.push('тревога: ' + e.anxietyWhy.trim());
    if ((e.anxietyThoughts || '').trim()) notes.push('мысли при тревоге: ' + e.anxietyThoughts.trim());
    if ((e.anxietyHelp || '').trim()) notes.push('что помогает: ' + e.anxietyHelp.trim());
    for (const label of e.symptoms) {
      const d = e.symptomDetails[label];
      if (!d) continue;
      const parts = [];
      if ((d.why || '').trim()) parts.push('почему — ' + d.why.trim());
      if ((d.how || '').trim()) parts.push('как — ' + d.how.trim());
      if (parts.length) notes.push(label + ': ' + parts.join('; '));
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

  function suggestionsFromEntry(e, mode) {
    const symWhy = [];
    const symHow = [];
    for (const label of e.symptoms || []) {
      const d = e.symptomDetails && e.symptomDetails[label];
      if (!d) continue;
      if ((d.why || '').trim()) symWhy.push(label + ': ' + d.why.trim());
      if ((d.how || '').trim()) symHow.push(label + ': ' + d.how.trim());
    }
    if (mode === 'act') {
      return {
        openness: symWhy.join('; ') || (e.anxietyWhy || '').trim() || (e.anxietyThoughts || '').trim() || (e.moodWhy || '').trim(),
        awareness: [e.symptoms.join(', '), symHow.join('; ')].filter(Boolean).join(' — '),
        action: e.good.length ? e.good.join(', ') : (e.anxietyHelp || '').trim() || (e.questions.length ? e.questions[0] : (e.diary || '').trim())
      };
    }
    const emot = [];
    if (e.mood != null) emot.push('настроение ' + U.num(e.mood, 0) + '/10');
    if (e.anxiety != null) emot.push('тревога ' + U.num(e.anxiety, 0) + '/10');
    if (e.symptoms.length) emot.push(e.symptoms.join(', '));
    if (e.energy != null) emot.push('энергия ' + U.num(e.energy, 0) + '/10');
    const thought = [e.moodWhy, e.anxietyWhy, e.anxietyThoughts].map(s => (s || '').trim()).filter(Boolean).join('; ');
    const behavior = (e.diary || '').trim() || (e.panicNote || '').trim() ||
      (e.good.length ? 'Хорошие моменты: ' + e.good.join(', ') : '');
    return {
      thought: thought || symWhy.join('; '),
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
      '</div></div>';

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
      if (ev.target && ev.target.matches && ev.target.matches('[data-triad-field]')) saveTriad(container, date);
    };
    container.addEventListener('input', onEdit, { signal });
    container.addEventListener('change', onEdit, { signal });
  }

  D.views = D.views || {};
  D.views.triad = { render };
})();
