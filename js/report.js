/* Экраны «Анализ» и «Отчёт»: графики, сводка, экспорт для врача. */
(function () {
  'use strict';
  const D = (window.D = window.D || {});
  const U = D.util;

  function currentPeriod() {
    const n = Number(D.store.settings().reportDays);
    return [7, 14, 30, 90].includes(n) ? n : 14;
  }
  function setPeriod(n) {
    D.store.settings().reportDays = n;
    D.store.save();
  }

  /* ---------- графики ---------- */

  function daySeries(a, getter) {
    const map = new Map(a.entries.map(e => [e.date, e]));
    const out = [];
    let d = a.from;
    while (d <= a.to) {
      const e = map.get(d);
      const v = e ? getter(e) : null;
      out.push({ date: d, value: typeof v === 'number' && isFinite(v) ? v : null });
      d = U.addDays(d, 1);
    }
    return out;
  }

  function chart(series, opts) {
    const min = opts.min == null ? 0 : opts.min;
    const max = opts.max == null ? 10 : opts.max;
    const tone = opts.tone || (v => '');
    const cols = series.map(p => {
      if (p.value == null) {
        return '<div class="chart-col"><div class="chart-bar is-empty"></div></div>';
      }
      const pct = U.clamp((p.value - min) / (max - min), 0.04, 1) * 100;
      return '<div class="chart-col" title="' + U.fmtDateShort(p.date) + ': ' + U.num(p.value, 1) + '">' +
        '<div class="chart-bar ' + tone(p.value) + '" style="height:' + pct.toFixed(1) + '%"></div></div>';
    }).join('');

    let target = '';
    if (opts.target != null) {
      const tp = U.clamp((opts.target - min) / (max - min), 0, 1) * 100;
      target = '<div class="chart-target" style="bottom:' + tp.toFixed(1) + '%"><span>' + opts.targetLabel + '</span></div>';
    }

    const first = series[0], mid = series[Math.floor(series.length / 2)], last = series[series.length - 1];
    return '<div class="chart-wrap">' +
      '<div class="chart">' + target + '<div class="chart-cols">' + cols + '</div></div>' +
      '<div class="chart-axis"><span>' + U.esc(first ? U.fmtDateShort(first.date) : '') + '</span>' +
      '<span>' + U.esc(mid ? U.fmtDateShort(mid.date) : '') + '</span>' +
      '<span>' + U.esc(last ? U.fmtDateShort(last.date) : '') + '</span></div>' +
      '</div>';
  }

  function moodTone(v) { return v >= 7 ? 'tone-good' : v >= 4 ? 'tone-mid' : 'tone-bad'; }
  function anxTone(v) { return v >= 7 ? 'tone-bad' : v >= 4 ? 'tone-mid' : 'tone-good'; }

  function periodChips() {
    const cur = currentPeriod();
    return '<div class="chips period-chips">' + [7, 14, 30, 90].map(n =>
      '<button type="button" class="chip' + (n === cur ? ' is-on' : '') + '" data-period="' + n + '">' + n + ' дн.</button>'
    ).join('') + '</div>';
  }

  function sortedGoodMoments(list) {
    return list.slice().sort((x, y) =>
      (Number(!!y.starred) - Number(!!x.starred)) || String(y.date).localeCompare(String(x.date)));
  }

  function goodMomentsHtml(list, limit) {
    return '<ul class="good-list">' + list.slice(0, limit || 30).map(g =>
      '<li' + (g.starred ? ' class="is-starred"' : '') + '>' +
      (g.starred ? '<span class="good-star-mark" aria-label="Выделено">★</span>' : '') +
      '<span class="good-date">' + U.fmtDateShort(g.date) + '</span> ' + U.esc(g.text) + '</li>'
    ).join('') + '</ul>';
  }

  function tagSummaryText(list) {
    return (list || []).slice(0, 8).map(t => t.label + ' (' + t.days + ')').join(', ');
  }

  function tagsSummaryHtml(tags) {
    const groups = [
      ['Настроение и что повлияло', tags && tags.mood],
      ['Тревога: причины', tags && tags.anxiety],
      ['Тревога: как проявляется в теле', tags && tags.body]
    ].filter(([, list]) => list && list.length);
    return groups.map(([label, list]) =>
      '<div class="tag-sum-group"><div class="q-sub">' + label + '</div><div class="term-cloud">' +
      list.slice(0, 12).map(t => '<span class="term">' + U.esc(t.label) + ' <b>' + t.days + '</b></span>').join('') +
      '</div></div>').join('');
  }

  function symptomsHtml(list) {
    return '<div class="sym-report-list">' + list.map(s => {
      const parts = [];
      if (s.why && s.why.length) parts.push('<div class="sym-report-line"><b>Почему:</b> ' + U.esc(s.why.join('; ')) + '</div>');
      if (s.how && s.how.length) parts.push('<div class="sym-report-line"><b>Как проявляется:</b> ' + U.esc(s.how.join('; ')) + '</div>');
      return '<div class="sym-report-item"><div class="sym-report-head"><span>' + U.esc(s.label) + '</span>' +
        '<span class="learn-meta">' + s.days + ' ' + U.plural(s.days, 'день', 'дня', 'дней') + '</span></div>' +
        (parts.length ? parts.join('') : '') + '</div>';
    }).join('') + '</div>';
  }

  const TRIAD_LABELS = {
    cbt: [['thought', 'Мысли'], ['emotion', 'Эмоции'], ['behavior', 'Поведение']],
    act: [['openness', 'Открытость'], ['awareness', 'Осознанность'], ['action', 'Вовлечённость']]
  };

  function triadsHtml(list) {
    return list.map(t => {
      const rows = [];
      for (const mode of ['cbt', 'act']) {
        for (const [key, label] of TRIAD_LABELS[mode]) {
          const val = t[mode] && t[mode][key];
          if (val) rows.push('<div class="triad-rep-row"><span class="triad-rep-label">' +
            (mode === 'cbt' ? 'КПТ' : 'АСТ') + ' · ' + label + ':</span> ' + U.esc(val) + '</div>');
        }
      }
      if (!rows.length) return '';
      return '<div class="triad-rep"><div class="triad-rep-date">' + U.fmtDate(t.date) + '</div>' + rows.join('') + '</div>';
    }).filter(Boolean).join('');
  }

  /* ---------- анализ ---------- */

  function renderAnalysis(container, signal) {
    const a = D.analyze.period(currentPeriod());

    let html = '<div class="view-head"><h1>Анализ</h1>' +
      '<p class="sub">Всё считается на телефоне. Это не диагноз и не медицинский совет.</p></div>';
    html += periodChips();

    if (a.n === 0) {
      html += '<div class="empty"><div class="empty-ico">📊</div><h2>Нет данных за период</h2>' +
        '<p>Заполни пару дней — и здесь появятся наблюдения и вопросы для врача.</p>' +
        '<button type="button" class="btn primary" data-goto="#/today">Заполнить сегодня</button></div>';
      container.innerHTML = html;
      bind(container, signal);
      return;
    }

    if (a.warnings && a.warnings.length) {
      html += '<div class="card alert-card"><div class="card-head"><span class="card-title">Важно</span></div>' +
        '<div class="card-body">' + a.warnings.map(w => '<p>' + U.esc(w) + '</p>').join('') + '</div></div>';
    }

    html += '<div class="stat-grid">' +
      stat('Настроение', a.mood.avg, '/10', moodTone(a.mood.avg)) +
      stat('Тревога', a.anxiety.avg, '/10', anxTone(a.anxiety.avg)) +
      stat('Сон', a.sleep.avg, ' ч', '') +
      stat('Записей', a.n, ' ' + U.plural(a.n, 'день', 'дня', 'дней'), '') +
      '</div>';

    html += '<div class="card"><div class="card-head"><span class="card-title">Возможные связи</span></div>' +
      '<div class="card-body"><ul class="insight-list">' + a.links.map(l => '<li>' + U.esc(l) + '</li>').join('') + '</ul></div></div>';

    html += '<div class="card"><div class="card-head"><span class="card-title">Вопросы к врачу</span>' +
      '<span class="card-preview">' + a.questions.length + '</span></div><div class="card-body">';
    if (!a.questions.length) {
      html += '<p class="hint">Пока нет вопросов. Они появятся из данных, а свои можно добавить в записи дня.</p>';
    } else {
      html += '<ul class="q-list">' + a.questions.map((q, i) =>
        '<li class="q-item' + (q.auto ? ' is-auto' : '') + '">' +
        '<span class="q-text">' + U.esc(q.text) + '</span>' +
        (q.auto ? '<button type="button" class="q-add" data-qadd="' + i + '" title="Добавить в вопросы">+</button>' : '') +
        (q.auto && !q.urgent ? '<button type="button" class="q-hide" data-qhide="' + i + '" title="Больше не показывать">×</button>' : '') +
        '</li>').join('') + '</ul>';
      html += '<p class="hint">«+» добавляет вопрос в список вопросов на сегодня — его будет видно в отчёте. «×» скрывает вопрос, его можно вернуть в настройках.</p>';
    }
    if (a.diaryQuestions && a.diaryQuestions.length) {
      html += '<div class="q-sub">Вопросы из дневника</div><ul class="q-list">' +
        a.diaryQuestions.map((q, i) =>
          '<li class="q-item is-diary"><span class="q-text">' + U.esc(q.text) +
          ' <span class="q-from">' + U.fmtDateShort(q.date) + '</span></span>' +
          '<button type="button" class="q-add" data-qadd-diary="' + i + '" title="Добавить в вопросы">+</button></li>').join('') +
        '</ul>';
    }
    html += '</div></div>';

    // компактные графики в одной карточке
    const mins = [];
    if (a.mood.n) mins.push(mini('Настроение', U.num(a.mood.avg) + '/10',
      chart(daySeries(a, e => e.mood), { min: 0, max: 10, tone: moodTone })));
    if (a.anxiety.n) mins.push(mini('Тревога', U.num(a.anxiety.avg) + '/10',
      chart(daySeries(a, e => e.anxiety), { min: 0, max: 10, tone: anxTone })));
    if (a.sleep.n) mins.push(mini('Сон', U.num(a.sleep.avg) + ' ч',
      chart(daySeries(a, e => e.sleep && e.sleep.hours), { min: 0, max: 12, target: 7, targetLabel: '7 ч' })));
    if (mins.length) {
      html += '<div class="card"><div class="card-head"><span class="card-title">Динамика</span>' +
        '<span class="card-preview">за ' + currentPeriod() + ' дн.</span></div>' +
        '<div class="card-body"><div class="mini-list">' + mins.join('') + '</div></div></div>';
    }

    if (a.sideEffects.length) {
      html += '<details class="card"><summary><span class="card-title">Частые упоминания</span>' +
        '<span class="card-preview">' + a.sideEffects.length + '</span></summary>' +
        '<div class="card-body"><div class="term-cloud">' +
        a.sideEffects.slice(0, 12).map(s => '<button type="button" class="term term-mute" data-mute-term="' +
          U.esc(s.term) + '" title="Не про меня — отключить">' + U.esc(s.term) +
          ' <b>' + s.count + '</b><span class="term-x">×</span></button>').join('') + '</div>' +
        '<p class="hint">Считается, сколько дней в записях встречается слово или его синоним. Это не значит, что это побочка — но стоит обсудить с врачом. Нажми на слово с «×», если оно не про тебя — алгоритм перестанет его учитывать (вернуть можно в настройках).</p></div></details>';
    }

    if (a.symptoms && a.symptoms.length) {
      html += '<details class="card"><summary><span class="card-title">Проявления: почему и как</span>' +
        '<span class="card-preview">' + a.symptoms.length + '</span></summary>' +
        '<div class="card-body">' + symptomsHtml(a.symptoms) +
        '<p class="hint">Это то, что ты сам(а) отметил(а) в записях дня, вместе с пояснениями.</p></div></details>';
    }

    if (a.tags) {
      const tagCount = (a.tags.mood.length + a.tags.anxiety.length + a.tags.body.length);
      if (tagCount) {
        html += '<details class="card"><summary><span class="card-title">Темы и причины</span>' +
          '<span class="card-preview">' + tagCount + '</span></summary>' +
          '<div class="card-body">' + tagsSummaryHtml(a.tags) +
          '<p class="hint">Это заголовки, которые ты отмечал(а) в записях дня; число — сколько дней. Алгоритм учитывает их сразу.</p></div></details>';
      }
    }

    if (a.goodMoments.length) {
      const starred = a.goodMoments.filter(g => g.starred).length;
      html += '<details class="card"><summary><span class="card-title">Хорошие моменты</span>' +
        '<span class="card-preview">' + a.goodMoments.length + (starred ? ' · ★ ' + starred : '') + '</span></summary>' +
        '<div class="card-body">' + goodMomentsHtml(sortedGoodMoments(a.goodMoments), 12) +
        '<p class="hint">★ — моменты, которые ты выделил(а) как особенно важные.</p></div></details>';
    }

    container.innerHTML = html;
    D._lastAnalysis = a;
    bind(container, signal);
  }

  function mini(label, value, chartHtml) {
    return '<div class="mini"><div class="mini-head"><span>' + label + '</span><b>' + value + '</b></div>' + chartHtml + '</div>';
  }

  function stat(label, value, suffix, tone) {
    return '<div class="stat"><div class="stat-val ' + (tone || '') + '">' +
      (value == null ? '—' : U.num(value) + '<small>' + suffix + '</small>') + '</div>' +
      '<div class="stat-label">' + label + '</div></div>';
  }

  /* ---------- отчёт ---------- */

  function renderReport(container, signal) {
    const a = D.analyze.period(currentPeriod());
    const s = D.store.settings();

    let html = '<div class="view-head"><h1>Отчёт для врача</h1>' +
      '<p class="sub">' + U.fmtDate(a.from) + ' — ' + U.fmtDate(a.to) + '</p></div>';
    html += periodChips();

    if (a.n === 0) {
      html += '<div class="empty"><div class="empty-ico">🗒️</div><h2>Пока нечего показать</h2>' +
        '<p>Заполни хотя бы несколько дней, и отчёт соберётся сам.</p></div>';
      container.innerHTML = html;
      bind(container, signal);
      return;
    }

    html += '<div class="report-actions no-print">' +
      '<button type="button" class="btn primary" id="btnPrint">Печать / PDF</button>' +
      '<button type="button" class="btn" id="btnShare">Поделиться</button>' +
      '<button type="button" class="btn" id="btnCopy">Копировать</button>' +
      '</div>';

    html += '<div class="report" id="reportBody">';

    html += '<div class="rep-head">' +
      '<div class="rep-title">Дневник состояния</div>' +
      '<div class="rep-sub">' + U.esc(s.name ? s.name + ' · ' : '') + U.fmtDate(a.from) + ' — ' + U.fmtDate(a.to) + '</div>' +
      '</div>';

    if (a.warnings && a.warnings.length) {
      html += '<div class="card alert-card"><div class="card-head"><span class="card-title">Важно</span></div>' +
        '<div class="card-body">' + a.warnings.map(w => '<p>' + U.esc(w) + '</p>').join('') + '</div></div>';
    }

    html += '<div class="stat-grid">' +
      stat('Настроение', a.mood.avg, '/10', moodTone(a.mood.avg)) +
      stat('Тревога', a.anxiety.avg, '/10', anxTone(a.anxiety.avg)) +
      stat('Сон', a.sleep.avg, ' ч', '') +
      stat('Заполнено', a.n, ' из ' + a.days, '') +
      '</div>';

    // сводка по сну
    const sleepBits = [];
    if (a.sleep.avg != null) sleepBits.push('в среднем ' + U.num(a.sleep.avg) + ' ч');
    if (a.sleep.awakenings != null) sleepBits.push('пробуждений ' + U.num(a.sleep.awakenings));
    if (a.sleep.quality != null) sleepBits.push('качество ' + U.num(a.sleep.quality) + '/5');
    if (a.dreams.remembered) sleepBits.push('сны помнит ' + a.dreams.remembered + ' ' + U.plural(a.dreams.remembered, 'раз', 'раза', 'раз'));
    if (a.dreams.nightmares) sleepBits.push('тревожных снов ' + a.dreams.nightmares);

    if (a.mood.n) {
      html += '<div class="rep-block"><h2>Настроение</h2>' +
        chart(daySeries(a, e => e.mood), { min: 0, max: 10, tone: moodTone }) +
        '<p class="rep-note">Среднее ' + U.num(a.mood.avg) + '/10, минимум ' + U.num(a.mood.min, 0) +
        ', максимум ' + U.num(a.mood.max, 0) + '.' +
        (a.mood.trend != null ? ' Динамика: ' + (a.mood.trend > 0 ? '+' : '') + U.num(a.mood.trend) + ' за период.' : '') + '</p>' +
        (a.tags && a.tags.mood.length ? '<p class="rep-note">Что влияло: ' + U.esc(tagSummaryText(a.tags.mood)) + '.</p>' : '') +
        '</div>';
    }
    if (a.anxiety.n) {
      html += '<div class="rep-block"><h2>Тревога</h2>' +
        chart(daySeries(a, e => e.anxiety), { min: 0, max: 10, tone: anxTone }) +
        '<p class="rep-note">Среднее ' + U.num(a.anxiety.avg) + '/10, максимум ' + U.num(a.anxiety.max, 0) +
        '. Дней с паническими эпизодами: ' + a.panicDays + '.</p>' +
        (a.tags && a.tags.anxiety.length ? '<p class="rep-note">Причины тревоги: ' + U.esc(tagSummaryText(a.tags.anxiety)) + '.</p>' : '') +
        (a.tags && a.tags.body.length ? '<p class="rep-note">Как проявляется в теле: ' + U.esc(tagSummaryText(a.tags.body)) + '.</p>' : '') +
        '</div>';
    }
    if (a.sleep.n) {
      html += '<div class="rep-block"><h2>Сон</h2>' +
        chart(daySeries(a, e => e.sleep && e.sleep.hours), { min: 0, max: 12, target: 7, targetLabel: '7 ч' }) +
        '<p class="rep-note">' + (sleepBits.length ? sleepBits.join(', ') + '.' : '') + '</p></div>';
    }

    if (a.meds.length) {
      html += '<div class="rep-block"><h2>Лекарства</h2><table class="tbl">' +
        '<thead><tr><th>Препарат</th><th>Дней</th><th>Дозы</th></tr></thead><tbody>' +
        a.meds.map(m => '<tr><td>' + U.esc(m.name) + '</td><td>' + m.days + '</td><td>' +
          U.esc(m.doses.join(', ') || '—') + '</td></tr>').join('') +
        '</tbody></table></div>';
    }

    if (a.sideEffects.length) {
      html += '<div class="rep-block"><h2>Что отмечалось</h2><p class="rep-note">' +
        a.sideEffects.slice(0, 10).map(s2 => U.esc(s2.term) + ' (' + s2.count + ')').join(', ') + '.</p></div>';
    }

    if (a.symptoms && a.symptoms.length) {
      html += '<div class="rep-block"><h2>Проявления (почему и как)</h2>' + symptomsHtml(a.symptoms) + '</div>';
    }

    if (a.links.length) {
      html += '<div class="rep-block"><h2>Возможные связи</h2><ul class="insight-list">' +
        a.links.map(l => '<li>' + U.esc(l) + '</li>').join('') + '</ul></div>';
    }

    if (a.goodMoments.length) {
      const starred = a.goodMoments.filter(g => g.starred).length;
      html += '<div class="rep-block"><h2>Хорошие моменты</h2>' +
        (starred ? '<p class="rep-note">★ — особенно важные моменты (' + starred + ').</p>' : '') +
        goodMomentsHtml(sortedGoodMoments(a.goodMoments), 30) + '</div>';
    }

    if (a.triads && a.triads.length) {
      html += '<div class="rep-block"><h2>Триада (КПТ / АСТ)</h2>' + triadsHtml(a.triads) + '</div>';
    }

    if (a.questions.length) {
      html += '<div class="rep-block"><h2>Вопросы к врачу</h2><ol class="q-ol">' +
        a.questions.map(q => '<li>' + U.esc(q.text) + (q.auto ? ' <span class="auto-mark">авто</span>' : '') + '</li>').join('') +
        '</ol></div>';
    }

    html += '<p class="disclaimer">Отчёт собран автоматически из дневника на телефоне. Это не медицинское заключение и не диагноз.</p>';
    html += '</div>'; // report

    container.innerHTML = html;
    D._lastAnalysis = a;
    bind(container, signal);
  }

  /* ---------- текстовый экспорт ---------- */

  function textReport(a) {
    const L = [];
    const s = D.store.settings();
    L.push('ДНЕВНИК СОСТОЯНИЯ' + (s.name ? ' — ' + s.name : ''));
    L.push(U.fmtDate(a.from) + ' — ' + U.fmtDate(a.to) + ' (заполнено ' + a.n + ' из ' + a.days + ' дней)');
    L.push('');
    if (a.warnings && a.warnings.length) {
      L.push('ВАЖНО:');
      for (const w of a.warnings) L.push('— ' + w);
      L.push('');
    }
    L.push('Настроение: ' + (a.mood.avg != null ? U.num(a.mood.avg) + '/10 (мин ' + U.num(a.mood.min, 0) + ', макс ' + U.num(a.mood.max, 0) + ')' : '—'));
    L.push('Тревога: ' + (a.anxiety.avg != null ? U.num(a.anxiety.avg) + '/10 (макс ' + U.num(a.anxiety.max, 0) + ')' : '—') + ', панических эпизодов: ' + a.panicDays);
    if (a.tags && a.tags.mood.length) L.push('Что влияло на настроение: ' + tagSummaryText(a.tags.mood));
    if (a.tags && a.tags.anxiety.length) L.push('Причины тревоги: ' + tagSummaryText(a.tags.anxiety));
    if (a.tags && a.tags.body.length) L.push('Тревога в теле: ' + tagSummaryText(a.tags.body));
    L.push('Сон: ' + (a.sleep.avg != null ? 'в среднем ' + U.num(a.sleep.avg) + ' ч' : '—') +
      (a.sleep.awakenings != null ? ', пробуждений ' + U.num(a.sleep.awakenings) : '') +
      (a.sleep.quality != null ? ', качество ' + U.num(a.sleep.quality) + '/5' : ''));
    L.push('');
    if (a.meds.length) {
      L.push('ЛЕКАРСТВА:');
      for (const m of a.meds) L.push('— ' + m.name + ': ' + m.days + ' дн.' + (m.doses.length ? ', дозы ' + m.doses.join(', ') : ''));
      L.push('');
    }
    if (a.sideEffects.length) {
      L.push('ЧТО ОТМЕЧАЛОСЬ: ' + a.sideEffects.slice(0, 10).map(x => x.term + ' (' + x.count + ')').join(', '));
      L.push('');
    }
    if (a.symptoms && a.symptoms.length) {
      L.push('ПРОЯВЛЕНИЯ (ПОЧЕМУ И КАК):');
      for (const sym of a.symptoms) {
        L.push('— ' + sym.label + ' (' + sym.days + ' дн.)' +
          (sym.why.length ? '; почему: ' + sym.why.join('; ') : '') +
          (sym.how.length ? '; как проявляется: ' + sym.how.join('; ') : ''));
      }
      L.push('');
    }
    if (a.links.length) {
      L.push('ВОЗМОЖНЫЕ СВЯЗИ:');
      for (const l of a.links) L.push('— ' + l);
      L.push('');
    }
    if (a.goodMoments.length) {
      L.push('ХОРОШИЕ МОМЕНТЫ:');
      for (const g of sortedGoodMoments(a.goodMoments).slice(0, 20)) {
        L.push('— ' + (g.starred ? '★ ' : '') + U.fmtDateShort(g.date) + ': ' + g.text);
      }
      L.push('');
    }
    if (a.triads && a.triads.length) {
      L.push('ТРИАДА (КПТ / АСТ):');
      for (const t of a.triads) {
        L.push('— ' + U.fmtDate(t.date));
        for (const mode of ['cbt', 'act']) {
          for (const [key, label] of TRIAD_LABELS[mode]) {
            const val = t[mode] && t[mode][key];
            if (val) L.push('  ' + (mode === 'cbt' ? 'КПТ' : 'АСТ') + ' · ' + label + ': ' + val);
          }
        }
      }
      L.push('');
    }
    if (a.questions.length) {
      L.push('ВОПРОСЫ К ВРАЧУ:');
      a.questions.forEach((q, i) => L.push((i + 1) + '. ' + q.text));
      L.push('');
    }
    L.push('Собрано в приложении «Дневник состояния». Не является медицинским заключением.');
    return L.join('\n');
  }

  /* ---------- события ---------- */

  async function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try { await navigator.clipboard.writeText(text); return true; } catch (err) { /* пробуем запасной способ */ }
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, text.length);
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (err) {
      return false;
    }
  }

  function addQuestion(text, btn) {
    const today = U.todayISO();
    const e = D.store.entry(today);
    if (e.questions.includes(text)) {
      D.toast('Этот вопрос уже есть в списке');
      return;
    }
    e.questions.push(text);
    D.store.setEntry(e);
    if (btn) { btn.textContent = '✓'; btn.classList.add('is-done'); btn.disabled = true; }
    D.toast('Вопрос добавлен в сегодняшнюю запись');
  }

  function bind(container, signal) {
    container.addEventListener('click', async ev => {
      const p = ev.target.closest('[data-period]');
      if (p) {
        setPeriod(parseInt(p.getAttribute('data-period'), 10));
        D.rerender();
        return;
      }

      const qadd = ev.target.closest('[data-qadd]');
      if (qadd) {
        const idx = parseInt(qadd.getAttribute('data-qadd'), 10);
        const a = D._lastAnalysis;
        if (a && a.questions[idx]) addQuestion(a.questions[idx].text, qadd);
        return;
      }

      const qhide = ev.target.closest('[data-qhide]');
      if (qhide) {
        const idx = parseInt(qhide.getAttribute('data-qhide'), 10);
        const a = D._lastAnalysis;
        if (a && a.questions[idx]) {
          const text = a.questions[idx].text;
          const learn = D.store.learning();
          const key = D.analyze.questionKey(text);
          if (!learn.hiddenQuestions.some(h => h.key === key)) learn.hiddenQuestions.push({ key, text });
          D.store.save();
          const li = qhide.closest('.q-item');
          if (li) li.remove();
          D.toast('Вопрос скрыт — вернуть можно в настройках');
        }
        return;
      }

      const muteTerm = ev.target.closest('[data-mute-term]');
      if (muteTerm) {
        const term = muteTerm.getAttribute('data-mute-term');
        const learn = D.store.learning();
        if (term && !learn.mutedTerms.includes(term)) learn.mutedTerms.push(term);
        D.store.save();
        muteTerm.remove();
        D.toast('Симптом отключён — вернуть можно в настройках');
        return;
      }

      const qaddDiary = ev.target.closest('[data-qadd-diary]');
      if (qaddDiary) {
        const idx = parseInt(qaddDiary.getAttribute('data-qadd-diary'), 10);
        const a = D._lastAnalysis;
        if (a && a.diaryQuestions && a.diaryQuestions[idx]) addQuestion(a.diaryQuestions[idx].text, qaddDiary);
        return;
      }

      if (ev.target.closest('#btnPrint')) {
        window.print();
        return;
      }

      if (ev.target.closest('#btnShare') || ev.target.closest('#btnCopy')) {
        const a = D._lastAnalysis;
        if (!a) return;
        const text = textReport(a);
        if (ev.target.closest('#btnShare') && navigator.share) {
          try { await navigator.share({ title: 'Дневник состояния', text }); return; }
          catch (err) {
            // если пользователь просто закрыл окно «Поделиться» — ничего не копируем
            if (err && err.name === 'AbortError') return;
          }
        }
        const ok = await copyText(text);
        D.toast(ok ? 'Текст скопирован' : 'Не получилось скопировать');
      }
    }, { signal });
  }

  D.views = D.views || {};
  D.views.analysis = { render: renderAnalysis };
  D.views.report = { render: renderReport };
  D.textReport = textReport;
})();
