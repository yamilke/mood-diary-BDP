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
  function isCompact() {
    return !!D.store.settings().reportCompact;
  }
  function setCompact(on) {
    D.store.settings().reportCompact = !!on;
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

  /** Переключатель «полный / на одну страницу». */
  function modeChips() {
    const compact = isCompact();
    return '<div class="chips report-mode">' +
      '<button type="button" class="chip' + (compact ? '' : ' is-on') + '" data-compact="0">Полный отчёт</button>' +
      '<button type="button" class="chip' + (compact ? ' is-on' : '') + '" data-compact="1">На одну страницу</button>' +
      '</div>' +
      '<p class="mode-hint">Краткая версия помещается на один лист — её удобно распечатать и взять с собой к врачу.</p>';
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

  /** Темы с пояснениями (жалобы или настроение) + свободные записи без темы. */
  function taggedNotesHtml(list, freeNotes, opts) {
    opts = opts || {};
    const rows = (list || []).map(c => {
      const dirText = opts.dirs ? U.moodDirSummary(c.dirs) : '';
      return '<div class="complaint-item"><div class="complaint-head"><span class="complaint-label">' + U.esc(c.label) +
        (dirText ? ' <span class="mood-dir-badge">' + U.esc(dirText) + '</span>' : '') + '</span>' +
        '<span class="learn-meta">' + c.days + ' ' + U.plural(c.days, 'день', 'дня', 'дней') + '</span></div>' +
        (c.notes && c.notes.length
          ? '<ul class="complaint-notes">' + c.notes.map(n => '<li>' + U.esc(n) + '</li>').join('') + '</ul>'
          : '') +
        '</div>';
    }).join('');
    const free = (freeNotes && freeNotes.length)
      ? '<div class="complaint-item"><div class="complaint-head"><span class="complaint-label">' +
        U.esc(opts.freeTitle || 'Без темы') + '</span></div>' +
        '<ul class="complaint-notes">' + freeNotes.map(n =>
          '<li><span class="good-date">' + U.fmtDateShort(n.date) + '</span> ' + U.esc(n.text) + '</li>').join('') + '</ul></div>'
      : '';
    if (!rows && !free) return '';
    return '<div class="complaint-list">' + rows + free + '</div>';
  }

  function complaintsHtml(list, freeNotes) {
    return taggedNotesHtml(list, freeNotes);
  }

  function moodTagsHtml(list, freeNotes) {
    return taggedNotesHtml(list, freeNotes, { dirs: true, freeTitle: 'Общее за день' });
  }

  function psychoticMeta(p) {
    const bits = [];
    if (p && p.duration) bits.push('длилось: ' + p.duration);
    if (p && p.night) bits.push('ночью / без сна');
    return bits.join(' · ');
  }

  function psychoticHtml(list) {
    return '<div class="complaint-list">' + (list || []).map(p => {
      const meta = psychoticMeta(p);
      return '<div class="complaint-item"><div class="complaint-head"><span class="complaint-label">' + U.fmtDate(p.date) + '</span>' +
        (meta ? '<span class="learn-meta">' + U.esc(meta) + '</span>' : '') + '</div>' +
        (p.note ? '<ul class="complaint-notes"><li>' + U.esc(p.note) + '</li></ul>' : '') +
        '</div>';
    }).join('') + '</div>';
  }

  const TRIAD_LABELS = {
    cbt: [['thought', 'Мысли'], ['emotion', 'Эмоции'], ['behavior', 'Поведение']],
    act: [['openness', 'Открытость'], ['awareness', 'Осознанность'], ['action', 'Вовлечённость']]
  };

  const CHOICE_LABELS = [
    ['hooks', 'Что сажает на крючок'],
    ['thoughts', 'ОТ · Мысли'],
    ['feelings', 'ОТ · Чувства и ощущения'],
    ['strategies', 'ОТ · Стратегии (что делаю, чтобы избежать)'],
    ['works', 'ОТ · Работает в долгосрочной перспективе'],
    ['fearPast', 'ОТ · Страх перед прошлым опытом'],
    ['values', 'К · Ценности'],
    ['actions', 'К · Ценностные действия'],
    ['goals', 'К · Цели'],
    ['skills', 'К · Навыки и сильные стороны'],
    ['problem', 'Вызов / проблема'],
    ['context', 'Ситуация / контекст']
  ];

  function choicePointValue(cp, key) {
    if (key === 'hooks') return (cp.hooks || []).join(', ');
    return cp[key] || '';
  }

  function choiceRows(cp) {
    const rows = [];
    for (const [key, label] of CHOICE_LABELS) {
      const val = choicePointValue(cp, key);
      if (val) rows.push({ label, val });
    }
    return rows;
  }

  function choicePointsHtml(list) {
    return (list || []).map(cp => {
      const rows = choiceRows(cp).map(r =>
        '<div class="triad-rep-row"><span class="triad-rep-label">' + r.label + ':</span> ' + U.esc(r.val) + '</div>');
      if (!rows.length) return '';
      return '<div class="triad-rep"><div class="triad-rep-date">' + U.fmtDate(cp.date) + '</div>' + rows.join('') + '</div>';
    }).filter(Boolean).join('');
  }

  function visitRows(v) {
    const rows = [];
    if (v.doctor) rows.push({ label: 'Врач', val: v.doctor });
    if (v.changes) rows.push({ label: 'Изменили', val: v.changes });
    if (v.said) rows.push({ label: 'Сказал', val: v.said });
    if (v.next) rows.push({ label: 'Дальше', val: v.next });
    return rows;
  }

  function visitsHtml(list) {
    return '<div class="visit-rep-list">' + (list || []).map(v => {
      const rows = visitRows(v);
      if (!rows.length) return '';
      return '<div class="triad-rep"><div class="triad-rep-date">' + U.fmtDate(v.date) + '</div>' +
        rows.map(r => '<div class="triad-rep-row"><span class="triad-rep-label">' +
          r.label + ':</span> ' + U.esc(r.val) + '</div>').join('') + '</div>';
    }).filter(Boolean).join('') + '</div>';
  }

  /** Эмоции 0–5 за период: среднее и максимум. */
  function emotionsHtml(summary) {
    const defs = D.data.emotions || [];
    let maxSeen = 0;
    const cells = defs.map(d => {
      const s = summary && summary[d.key];
      if (!s || !s.n) return '';
      if (s.max != null) maxSeen = Math.max(maxSeen, s.max);
      return '<div class="emo-row"><span class="emo-label">' + U.esc(d.label) + '</span>' +
        '<span class="emo-bar"><i style="width:' + Math.round((s.avg || 0) / 5 * 100) + '%"></i></span>' +
        '<span class="emo-val">' + U.num(s.avg) + ' / макс ' + s.max + '</span></div>';
    }).filter(Boolean).join('');
    return cells ? '<div class="emo-list">' + cells + '</div>' : '';
  }

  /** Порывы 0–5: сколько дней были и когда было действие. */
  function urgesHtml(summary) {
    const rows = [];
    for (const u of Object.values(summary || {})) {
      if (!u.days.length && !u.actDates.length) continue;
      let line = '<span class="urge-label">' + U.esc(u.label) + '</span>' +
        '<span class="urge-days">' + u.days.length + ' ' + U.plural(u.days.length, 'день', 'дня', 'дней') +
        (u.max != null ? ', макс ' + u.max + '/5' : '') + '</span>';
      if (u.actDates.length) {
        line += '<span class="urge-act">было действие: ' + u.actDates.length + ' ' +
          U.plural(u.actDates.length, 'день', 'дня', 'дней') + '</span>';
      }
      rows.push('<div class="urge-row">' + line + '</div>');
    }
    return rows.length ? '<div class="urge-list">' + rows.join('') + '</div>' : '';
  }

  function skillsUsedHtml(list) {
    if (!list || !list.length) return '';
    return '<ul class="skill-used-list">' + list.map(s =>
      '<li>' + U.esc(s.label) + ' <span class="good-date">' + s.days + ' ' +
      U.plural(s.days, 'день', 'дня', 'дней') + '</span></li>').join('') + '</ul>';
  }

  const CHAIN_LABELS = [
    ['vulnerability', 'Уязвимость'],
    ['event', 'Событие'],
    ['thoughts', 'Мысли'],
    ['emotions', 'Эмоции'],
    ['body', 'Тело'],
    ['urge', 'Порыв'],
    ['action', 'Действие'],
    ['consequences', 'Последствия'],
    ['skill', 'Навык'],
    ['next', 'Что попробую']
  ];

  function chainRows(c) {
    const rows = [];
    for (const [key, label] of CHAIN_LABELS) {
      const val = String(c[key] || '').trim();
      if (val) rows.push({ label, val });
    }
    return rows;
  }

  function chainsHtml(list) {
    return '<div class="chain-rep-list">' + (list || []).map(c => {
      const rows = chainRows(c);
      if (!rows.length) return '';
      return '<div class="chain-rep"><div class="triad-rep-date">' + U.fmtDate(c.date) + '</div>' +
        rows.map(r => '<div class="triad-rep-row"><span class="triad-rep-label">' + r.label + ':</span> ' +
          U.esc(r.val) + '</div>').join('') + '</div>';
    }).filter(Boolean).join('') + '</div>';
  }

  /** Даты-якоря: нажатие открывает запись за этот день. */
  function linkDatesHtml(dates, limit) {
    const list = (dates || []).filter(d => U.isISODate(d));
    if (!list.length) return '';
    const lim = limit || 4;
    const shown = list.slice(0, lim);
    const rest = list.length - shown.length;
    return ' <span class="link-dates">' + shown.map(d =>
      '<button type="button" class="link-date" data-goto="#/entry/' + d + '" title="Открыть запись за ' +
      U.esc(U.fmtDate(d)) + '">' + U.esc(U.fmtDateShort(d)) + '</button>').join('') +
      (rest > 0 ? '<span class="link-more">+' + rest + '</span>' : '') + '</span>';
  }

  function linkItemsHtml(a, limit) {
    const items = a && a.linkItems && a.linkItems.length
      ? a.linkItems
      : ((a && a.links) || []).map(text => ({ text, dates: [] }));
    const lim = limit == null ? items.length : limit;
    return '<ul class="insight-list">' + items.map((it, i) =>
      '<li' + (i >= lim ? ' data-more-item hidden' : '') + '>' +
      U.esc(it.text || String(it)) + linkDatesHtml(it.dates || [], 4) + '</li>').join('') + '</ul>';
  }

  /** Кнопка «Показать ещё» для свёрнутых длинных списков в «Анализе». */
  function moreBtn(label) {
    return '<button type="button" class="more-btn" data-more-toggle data-more-label="' + U.esc(label) +
      '" aria-expanded="false">' + U.esc(label) + '</button>';
  }

  /** «Что помогало»: хорошие моменты и старые ответы «что могло бы помочь». */
  function helpsHtml(list) {
    return '<ul class="good-list helps-list">' + (list || []).map(h =>
      '<li>' + (h.starred ? '<span class="good-star-mark" aria-label="Выделено">★</span>' : '') +
      U.esc(h.text) +
      (h.days > 1 ? ' <span class="help-days">· ' + h.days + ' ' + U.plural(h.days, 'день', 'дня', 'дней') + '</span>' : '') +
      linkDatesHtml(h.dates, 3) + '</li>').join('') + '</ul>';
  }

  function helpsReportHtml(list) {
    return '<ul class="good-list">' + (list || []).map(h =>
      '<li>' + (h.starred ? '<span class="good-star-mark" aria-label="Выделено">★</span>' : '') +
      U.esc(h.text) +
      (h.dates && h.dates.length
        ? ' <span class="good-date">' + h.dates.map(d => U.fmtDateShort(d)).join(', ') +
          (h.days > 1 ? ' · ' + h.days + ' ' + U.plural(h.days, 'день', 'дня', 'дней') : '') + '</span>'
        : '') + '</li>').join('') + '</ul>';
  }

  function getPlan() {
    try {
      return D.store && D.store.plan ? D.store.plan() : null;
    } catch (e) {
      return null;
    }
  }

  /** План на трудный момент: одни и те же строки для HTML-отчёта и текста. */
  function planRows(plan) {
    if (!plan || !(D.data && D.data.planHasContent && D.data.planHasContent(plan))) return [];
    const rows = [];
    const add = (label, val) => {
      const s = (Array.isArray(val) ? val.join(', ') : String(val == null ? '' : val)).trim();
      if (s) rows.push({ label, val: s });
    };
    add('Ранние признаки', plan.signs);
    add('Что делать по шагам', plan.steps);
    add('Что помогает', plan.helps);
    add('Что не помогает', plan.notHelps);
    add('Люди и места', plan.people);
    add('Профессионалы и службы', plan.pros);
    add('Ограничить доступ к средствам', plan.remove);
    add('Ради чего остаться', plan.reasons);
    if (plan.places && plan.places.length) add('Безопасные места', plan.places.join(', '));
    if (plan.phrases && plan.phrases.length) add('Мои фразы', plan.phrases.join(' · '));
    if (plan.contacts && plan.contacts.length) {
      const list = plan.contacts.map(c => [c.name, c.phone].filter(Boolean).join(' — ')).filter(Boolean);
      if (list.length) add('Кому позвонить', list.join('; '));
    }
    return rows;
  }

  /** План на трудный момент для полного отчёта. */
  function planReportHtml(plan) {
    return planRows(plan).map(r =>
      '<div class="triad-rep-row"><span class="triad-rep-label">' + r.label + ':</span> ' + U.esc(r.val) + '</div>').join('');
  }

  function triadRows(t) {
    const rows = [];
    for (const mode of ['cbt', 'act']) {
      for (const [key, label] of TRIAD_LABELS[mode]) {
        const val = t[mode] && t[mode][key];
        if (val) rows.push({ prefix: mode === 'cbt' ? 'КПТ' : 'АСТ', label, val });
      }
    }
    return rows;
  }

  function triadsHtml(list) {
    return list.map(t => {
      const rows = triadRows(t).map(r =>
        '<div class="triad-rep-row"><span class="triad-rep-label">' +
        r.prefix + ' · ' + r.label + ':</span> ' + U.esc(r.val) + '</div>');
      if (!rows.length) return '';
      return '<div class="triad-rep"><div class="triad-rep-date">' + U.fmtDate(t.date) + '</div>' + rows.join('') + '</div>';
    }).filter(Boolean).join('');
  }

  /* ---------- анализ ---------- */

  function renderAnalysis(container, signal) {
    const a = D.analyze.period(currentPeriod());
    const simple = !!(D.isSimple && D.isSimple());

    let html = '<div class="view-head"><h1>Итоги</h1>' +
      '<p class="sub">Наблюдения из записей на телефоне. Это не диагноз и не медицинский совет.</p></div>';
    html += U.segSwitch('istoriya', '#/analysis');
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

    html += '<div class="stat-grid analysis-stats">' +
      stat('Настроение', a.mood.avg, '/10', moodTone(a.mood.avg)) +
      stat('Тревога', a.anxiety.avg, '/10', anxTone(a.anxiety.avg)) +
      stat('Сон', a.sleep.avg, ' ч', '') +
      stat('Записей', a.n, ' ' + U.plural(a.n, 'день', 'дня', 'дней'), '') +
      '</div>';

    if (a.psychoticDays && !simple) {
      html += '<div class="card"><div class="card-head"><span class="card-title">Психотические симптомы</span>' +
        '<span class="card-preview">' + a.psychoticDays + ' ' + U.plural(a.psychoticDays, 'день', 'дня', 'дней') + '</span></div>' +
        '<div class="card-body">' + psychoticHtml(a.psychotic) +
        '<p class="hint">Отмечено тобой в разделе «Состояние» — обязательно расскажи врачу.</p></div></div>';
    }

    const emoHtml = emotionsHtml(a.emotions);
    const urgeHtml = urgesHtml(a.urges);
    if (!simple && (emoHtml || urgeHtml)) {
      html += '<details class="card"><summary><span class="card-title">Состояние: эмоции и порывы</span>' +
        '<span class="card-preview">' + (a.urgeDays ? a.urgeDays + ' дн. с порывами' : '0–5') + '</span></summary>' +
        '<div class="card-body">' +
        (emoHtml ? '<div class="q">Эмоции в среднем</div>' + emoHtml : '') +
        (urgeHtml ? '<div class="q">Порывы</div>' + urgeHtml : '') +
        '<p class="hint">Твои оценки от 0 до 5, не диагноз. О сильных порывах и действиях стоит сказать врачу прямо.</p>' +
        '</div></details>';
    }

    if (!simple && a.skillsUsed && a.skillsUsed.length) {
      html += '<details class="card"><summary><span class="card-title">Навыки, которые помогали</span>' +
        '<span class="card-preview">' + a.skillsUsed.length + '</span></summary>' +
        '<div class="card-body">' + skillsUsedHtml(a.skillsUsed) +
        '<p class="hint">Отмечено тобой в разделе «Состояние».</p></div></details>';
    }

    if (!simple && a.chains && a.chains.length) {
      html += '<details class="card"><summary><span class="card-title">Разборы ситуаций</span>' +
        '<span class="card-preview">' + a.chains.length + '</span></summary>' +
        '<div class="card-body">' + chainsHtml(a.chains) +
        '<button type="button" class="btn" data-goto="#/chains">Открыть разборы</button>' +
        '<p class="hint">Что было, что думал(а), что сделал(а) и что попробовать дальше.</p></div></details>';
    }

    const linksAll = (a.linkItems && a.linkItems.length) ? a.linkItems : ((a.links || []).map(text => ({ text, dates: [] })));
    const linkHidden = Math.max(0, linksAll.length - 2);
    html += '<div class="card" data-more-group="links"><div class="card-head"><span class="card-title">Возможные связи</span></div>' +
      '<div class="card-body">' + linkItemsHtml(a, 2) +
      (linkHidden ? moreBtn('Показать ещё ' + linkHidden) : '') +
      '<p class="hint">Нажми на дату — откроется запись дня.</p></div></div>';

    const doseChangesAll = [];
    for (const m of a.meds) {
      for (const ch of m.changes || []) doseChangesAll.push({ med: m.name, ...ch });
    }
    if (doseChangesAll.length) {
      html += '<div class="card"><div class="card-head"><span class="card-title">Лекарства: изменения доз</span>' +
        '<span class="card-preview">' + doseChangesAll.length + '</span></div><div class="card-body">' +
        '<ul class="insight-list">' + doseChangesAll.map(ch => {
          let line = U.esc(ch.med) + ': ' + U.esc(ch.from) + ' → ' + U.esc(ch.to) + ' (по записям, с ' + U.fmtDate(ch.date) + ')';
          if (ch.moodBefore != null && ch.moodAfter != null) {
            line += ' — настроение до ' + U.num(ch.moodBefore) + '/10 (' + ch.beforeN + ' дн.), после ' +
              U.num(ch.moodAfter) + '/10 (' + ch.afterN + ' дн.)';
          }
          return '<li>' + line + '</li>';
        }).join('') + '</ul>' +
        '<p class="hint">Дозы взяты из записей дня. Изменение настроения рядом со сменой дозы — не доказательство причины: так бывает и само по себе. Обсуди это с врачом.</p>' +
        '</div></div>';
    }

    if (a.visits && a.visits.length) {
      html += '<details class="card"><summary><span class="card-title">Приёмы у врача</span>' +
        '<span class="card-preview">' + a.visits.length + '</span></summary><div class="card-body">' +
        visitsHtml(a.visits) +
        '<button type="button" class="btn" data-goto="#/visits">Открыть приёмы у врача</button></div></details>';
    }

    const Q_LIMIT = 2;
    let qHidden = 0;
    html += '<div class="card" data-more-group="questions"><div class="card-head"><span class="card-title">Вопросы к врачу</span>' +
      '<span class="card-preview">' + (a.questions.length + (a.diaryQuestions ? a.diaryQuestions.length : 0)) + '</span></div><div class="card-body">';
    if (!a.questions.length && !(a.diaryQuestions && a.diaryQuestions.length)) {
      html += '<p class="hint">Пока нет вопросов. Свои можно добавить на «Сегодня» — под дневником.</p>';
    } else {
      if (a.questions.length) {
        html += '<ul class="q-list">' + a.questions.map((q, i) => {
          const extra = i >= Q_LIMIT;
          if (extra) qHidden++;
          return '<li class="q-item' + (q.auto ? ' is-auto' : '') + '"' + (extra ? ' data-more-item hidden' : '') + '>' +
            '<span class="q-text">' + U.esc(q.text) + '</span>' +
            (q.auto ? '<button type="button" class="q-add" data-qadd="' + i + '" title="Добавить в вопросы">+</button>' : '') +
            (q.auto && !q.urgent ? '<button type="button" class="q-hide" data-qhide="' + i + '" title="Больше не показывать">×</button>' : '') +
            '</li>';
        }).join('') + '</ul>';
      }
      const diaryOffset = a.questions.length;
      if (a.diaryQuestions && a.diaryQuestions.length) {
        html += '<div class="q-sub">Вопросы из дневника</div><ul class="q-list">' +
          a.diaryQuestions.map((q, i) => {
            const extra = diaryOffset + i >= Q_LIMIT;
            if (extra) qHidden++;
            return '<li class="q-item is-diary"' + (extra ? ' data-more-item hidden' : '') + '>' +
              '<span class="q-text">' + U.esc(q.text) +
              ' <span class="q-from">' + U.fmtDateShort(q.date) + '</span></span>' +
              '<button type="button" class="q-add" data-qadd-diary="' + i + '" title="Добавить в вопросы">+</button></li>';
          }).join('') + '</ul>';
      }
      if (qHidden) {
        html += moreBtn('Показать ещё ' + qHidden + ' ' + U.plural(qHidden, 'вопрос', 'вопроса', 'вопросов'));
      }
      html += '<p class="hint">«+» — добавить вопрос в отчёт, «×» — скрыть.</p>';
    }
    html += '</div></div>';

    // компактные графики в свёрнутой карточке
    const mins = [];
    if (a.mood.n) mins.push(mini('Настроение', U.num(a.mood.avg) + '/10',
      chart(daySeries(a, e => e.mood), { min: 0, max: 10, tone: moodTone })));
    if (a.anxiety.n) mins.push(mini('Тревога', U.num(a.anxiety.avg) + '/10',
      chart(daySeries(a, e => e.anxiety), { min: 0, max: 10, tone: anxTone })));
    if (a.sleep.n) mins.push(mini('Сон', U.num(a.sleep.avg) + ' ч',
      chart(daySeries(a, e => D.analyze.sleepHoursOf(e)), { min: 0, max: 12, target: 7, targetLabel: '7 ч' })));
    if (mins.length) {
      html += '<details class="card"><summary><span class="card-title">Динамика</span>' +
        '<span class="card-preview">' + mins.length + ' ' + U.plural(mins.length, 'график', 'графика', 'графиков') +
        ' · за ' + currentPeriod() + ' дн.</span></summary>' +
        '<div class="card-body"><div class="mini-list">' + mins.join('') + '</div></div></details>';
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

    const complaintsCount = (a.complaints ? a.complaints.length : 0) + (a.complaintNotes ? a.complaintNotes.length : 0);
    if (complaintsCount) {
      html += '<details class="card"><summary><span class="card-title">Жалобы: темы и пояснения</span>' +
        '<span class="card-preview">' + complaintsCount + '</span></summary>' +
        '<div class="card-body">' + complaintsHtml(a.complaints, a.complaintNotes) +
        '<p class="hint">Это твои темы и пояснения из записей дня; число — сколько дней встречалась тема.</p></div></details>';
    }

    const moodTagsList = (a.tags && a.tags.mood) || [];
    const moodNotesList = a.moodNotes || [];
    if (moodTagsList.length || moodNotesList.length) {
      html += '<details class="card"><summary><span class="card-title">Настроение: что влияло</span>' +
        '<span class="card-preview">' + (moodTagsList.length + moodNotesList.length) + '</span></summary>' +
        '<div class="card-body">' + moodTagsHtml(moodTagsList, moodNotesList) +
        '<p class="hint">Темы и твои пояснения из записей дня; число — сколько дней встречалась тема. «Чаще ухудшало» — как ты сам(а) отмечал(а) влияние темы на настроение.</p></div></details>';
    }

    if (a.goodMoments.length) {
      const starred = a.goodMoments.filter(g => g.starred).length;
      html += '<details class="card"><summary><span class="card-title">Хорошие моменты</span>' +
        '<span class="card-preview">' + a.goodMoments.length + (starred ? ' · ★ ' + starred : '') + '</span></summary>' +
        '<div class="card-body">' + goodMomentsHtml(sortedGoodMoments(a.goodMoments), 12) +
        '<p class="hint">★ — моменты, которые ты выделил(а) как особенно важные.</p></div></details>';
    }

    if (a.helps && a.helps.length) {
      html += '<details class="card"><summary><span class="card-title">Что помогало</span>' +
        '<span class="card-preview">' + a.helps.length + '</span></summary>' +
        '<div class="card-body">' + helpsHtml(a.helps) +
        '<p class="hint">Твои хорошие моменты и ответы «что могло бы помочь» за период, без повторов. Это не лечение и не доказательство — просто то, что стоит помнить и обсудить с врачом.</p></div></details>';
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

  function shorten(text, n) {
    const s = String(text || '').trim().replace(/\s+/g, ' ');
    return s.length > n ? s.slice(0, n - 1) + '…' : s;
  }

  /** Короткая сводка на первую страницу отчёта / PDF. */
  function summaryHtml(a, opts) {
    const qLimit = (opts && opts.qLimit) || 3;
    const rows = [];
    const add = (label, value) => {
      if (!value) return;
      rows.push('<div class="rep-summary-row"><span class="rep-summary-label">' + U.esc(label) + '</span>' +
        '<span class="rep-summary-val">' + value + '</span></div>');
    };

    const state = [];
    if (a.mood.n) state.push('настроение ' + U.num(a.mood.avg) + '/10 (от ' + U.num(a.mood.min, 0) + ' до ' + U.num(a.mood.max, 0) + ')');
    if (a.anxiety.n) state.push('тревога ' + U.num(a.anxiety.avg) + '/10 (макс. ' + U.num(a.anxiety.max, 0) + ')');
    if (a.panicDays) state.push('панические эпизоды: ' + a.panicDays + ' ' + U.plural(a.panicDays, 'день', 'дня', 'дней'));
    add('Состояние', state.join('; '));

    const sleep = [];
    if (a.sleep.avg != null) sleep.push('в среднем ' + U.num(a.sleep.avg) + ' ч');
    if (a.sleep.awakenings != null) sleep.push('пробуждений ' + U.num(a.sleep.awakenings));
    if (a.sleep.quality != null) sleep.push('качество ' + U.num(a.sleep.quality) + '/5');
    if (a.dreams.nightmares) sleep.push('тревожных снов: ' + a.dreams.nightmares);
    add('Сон', sleep.join(', '));

    const meds = a.meds.slice(0, 6).map(m =>
      U.esc(m.name) + (m.doses.length ? ' ' + U.esc(m.doses.join('/')) : '') + ' — ' + m.days + ' дн.');
    if (a.meds.length > 6) meds.push('и ещё ' + (a.meds.length - 6));
    add('Лекарства', meds.join('; ') || 'не отмечены');

    const complaints = [];
    for (const c of (a.complaints || []).slice(0, 4)) {
      const note = c.notes && c.notes.length ? ' — ' + shorten(c.notes[0], 90) : '';
      complaints.push(U.esc(c.label) + ' (' + c.days + ' дн.)' + U.esc(note));
    }
    if ((a.complaints || []).length > 4) {
      const rest = a.complaints.length - 4;
      complaints.push('и ещё ' + rest + ' ' + U.plural(rest, 'тема', 'темы', 'тем'));
    } else if (!complaints.length && a.complaintNotes && a.complaintNotes.length) {
      for (const n of a.complaintNotes.slice(0, 2)) complaints.push(U.fmtDateShort(n.date) + ': ' + U.esc(shorten(n.text, 100)));
    }
    add('Главные жалобы', complaints.join('; ') || 'не отмечены');

    if (a.psychoticDays) {
      const items = a.psychotic.slice(0, 4).map(p => {
        const bits = [];
        if (p.note) bits.push(shorten(p.note, 90));
        if (p.duration) bits.push('длилось: ' + p.duration);
        if (p.night) bits.push('ночью / без сна');
        return U.fmtDateShort(p.date) + (bits.length ? ': ' + U.esc(bits.join(', ')) : '');
      });
      if (a.psychotic.length > 4) items.push('и ещё ' + (a.psychotic.length - 4));
      add('Психотические симптомы', a.psychoticDays + ' ' +
        U.plural(a.psychoticDays, 'день', 'дня', 'дней') + ' — ' + items.join('; '));
    }

    if (a.urgeDays || a.urgeActDays) {
      const bits = [];
      for (const u of Object.values(a.urges || {})) {
        if (!u.days.length && !u.actDates.length) continue;
        bits.push(U.esc(u.label.toLowerCase()) + ' — ' + u.days.length + ' дн.' +
          (u.max != null ? ', макс ' + u.max + '/5' : '') +
          (u.actDates.length ? ', действие ' + u.actDates.length + ' дн.' : ''));
      }
      if (bits.length) add('Порывы', bits.join('; '));
    }

    if (a.skillsUsed && a.skillsUsed.length) {
      add('Навыки, которые помогали', a.skillsUsed.slice(0, 6).map(s => U.esc(s.label) + ' (' + s.days + ' дн.)').join('; '));
    }

    if (a.questions && a.questions.length) {
      const qs = a.questions.slice(0, qLimit).map((q, i) => (i + 1) + '. ' + U.esc(q.text));
      if (a.questions.length > qLimit) qs.push('и ещё ' + (a.questions.length - qLimit));
      add('Вопросы к врачу', qs.join('<br>'));
    }

    if (!rows.length) return '';
    return '<div class="rep-summary"><div class="rep-summary-title">Коротко для врача</div>' +
      '<div class="rep-summary-list">' + rows.join('') + '</div>' +
      (a.warnings && a.warnings.length ? '<div class="rep-summary-warn">Есть предупреждения «Важно» — см. ниже.</div>' : '') +
      '</div>';
  }

  /** Компактная версия отчёта: главное на одном листе. */
  function compactBody(a, s) {
    let html = '<div class="report is-compact" id="reportBody">';

    html += '<div class="rep-head">' +
      '<div class="rep-title">Дневник состояния</div>' +
      '<div class="rep-sub">' + U.esc(s.name ? s.name + ' · ' : '') + U.fmtDate(a.from) + ' — ' + U.fmtDate(a.to) +
      ' · кратко для врача</div>' +
      '</div>';

    html += '<div class="stat-grid compact-stats">' +
      stat('Настроение', a.mood.avg, '/10', moodTone(a.mood.avg)) +
      stat('Тревога', a.anxiety.avg, '/10', anxTone(a.anxiety.avg)) +
      stat('Сон', a.sleep.avg, ' ч', '') +
      stat('Заполнено', a.n, ' из ' + a.days, '') +
      '</div>';

    if (a.warnings && a.warnings.length) {
      html += '<div class="card alert-card"><div class="card-head"><span class="card-title">Важно</span></div>' +
        '<div class="card-body">' + a.warnings.map(w => '<p>' + U.esc(w) + '</p>').join('') + '</div></div>';
    }

    html += summaryHtml(a, { qLimit: 6 });

    if (a.links.length) {
      html += '<div class="rep-block rep-links"><h2>Возможные связи</h2><ul class="insight-list">' +
        a.links.slice(0, 4).map(l => '<li>' + U.esc(shorten(l, 160)) + '</li>').join('') + '</ul></div>';
    }

    html += '<p class="disclaimer">Отчёт собран автоматически из дневника на телефоне. Это не медицинское заключение и не диагноз.</p>';
    html += '</div>';
    return html;
  }

  function renderReport(container, signal) {
    const a = D.analyze.period(currentPeriod());
    const s = D.store.settings();
    const compact = isCompact();

    let html = '<div class="view-head"><h1>Итоги</h1>' +
      '<p class="sub">Отчёт для врача · ' + U.fmtDate(a.from) + ' — ' + U.fmtDate(a.to) + '</p></div>';
    html += U.segSwitch('istoriya', '#/report');
    html += periodChips();

    if (a.n === 0) {
      html += '<div class="empty"><div class="empty-ico">🗒️</div><h2>Пока нечего показать</h2>' +
        '<p>Заполни хотя бы несколько дней, и отчёт соберётся сам.</p></div>';
      if (a.visits && a.visits.length) {
        html += '<div class="card"><div class="card-head"><span class="card-title">Приёмы у врача</span>' +
          '<span class="card-preview">' + a.visits.length + '</span></div><div class="card-body">' +
          visitsHtml(a.visits) +
          '<p class="hint">Записей дней пока нет, поэтому в отчёт попали только приёмы.</p>' +
          '<button type="button" class="btn" data-goto="#/visits">Открыть приёмы у врача</button></div></div>';
      }
      container.innerHTML = html;
      bind(container, signal);
      return;
    }

    html += modeChips();

    html += '<div class="report-actions no-print">' +
      '<button type="button" class="btn primary" id="btnPrint">Печать / PDF</button>' +
      '<button type="button" class="btn" id="btnShare">Поделиться</button>' +
      '<button type="button" class="btn" id="btnCopy">Копировать</button>' +
      '<button type="button" class="btn" id="btnFold">Показать все разделы</button>' +
      '<button type="button" class="btn" data-goto="#/visits">Приёмы у врача</button>' +
      '</div>';

    if (compact) {
      html += compactBody(a, s);
      container.innerHTML = html;
      D._lastAnalysis = a;
      bind(container, signal);
      return;
    }

    html += '<div class="report" id="reportBody">';

    html += '<div class="rep-head">' +
      '<div class="rep-title">Дневник состояния</div>' +
      '<div class="rep-sub">' + U.esc(s.name ? s.name + ' · ' : '') + U.fmtDate(a.from) + ' — ' + U.fmtDate(a.to) + '</div>' +
      '</div>';

    html += summaryHtml(a);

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

    const moodDetails = moodTagsHtml((a.tags && a.tags.mood) || [], a.moodNotes || []);
    if (a.mood.n || moodDetails) {
      html += '<div class="rep-block"><h2>Настроение</h2>' +
        (a.mood.n
          ? chart(daySeries(a, e => e.mood), { min: 0, max: 10, tone: moodTone }) +
            '<p class="rep-note">Среднее ' + U.num(a.mood.avg) + '/10, минимум ' + U.num(a.mood.min, 0) +
            ', максимум ' + U.num(a.mood.max, 0) + '.' +
            (a.mood.trend != null ? ' Динамика: ' + (a.mood.trend > 0 ? '+' : '') + U.num(a.mood.trend) + ' за период.' : '') + '</p>'
          : '') +
        (moodDetails ? (a.mood.n ? '<p class="rep-note">Что влияло на настроение:</p>' : '') + moodDetails : '') +
        '</div>';
    }
    if (a.anxiety.n) {
      html += '<div class="rep-block"><h2>Тревога</h2>' +
        chart(daySeries(a, e => e.anxiety), { min: 0, max: 10, tone: anxTone }) +
        '<p class="rep-note">Среднее ' + U.num(a.anxiety.avg) + '/10, максимум ' + U.num(a.anxiety.max, 0) +
        '. Дней с паническими эпизодами: ' + a.panicDays + '.</p></div>';
    }
    if (a.sleep.n) {
      html += '<div class="rep-block"><h2>Сон</h2>' +
        chart(daySeries(a, e => D.analyze.sleepHoursOf(e)), { min: 0, max: 12, target: 7, targetLabel: '7 ч' }) +
        '<p class="rep-note">' + (sleepBits.length ? sleepBits.join(', ') + '.' : '') + '</p></div>';
    }

    if (a.meds.length) {
      const changes = [];
      for (const m of a.meds) {
        for (const ch of m.changes || []) {
          let line = U.esc(m.name) + ': ' + U.esc(ch.from) + ' → ' + U.esc(ch.to) + ' (по записям, с ' + U.fmtDate(ch.date) + ')';
          if (ch.moodBefore != null && ch.moodAfter != null) {
            line += '. Настроение до смены в среднем ' + U.num(ch.moodBefore) + '/10 (' + ch.beforeN +
              ' ' + U.plural(ch.beforeN, 'день', 'дня', 'дней') + '), после — ' + U.num(ch.moodAfter) + '/10 (' +
              ch.afterN + ' ' + U.plural(ch.afterN, 'день', 'дня', 'дней') + ')';
          }
          changes.push(line);
        }
      }
      html += '<div class="rep-block"><h2>Лекарства</h2><table class="tbl">' +
        '<thead><tr><th>Препарат</th><th>Дней</th><th>Дозы</th></tr></thead><tbody>' +
        a.meds.map(m => '<tr><td>' + U.esc(m.name) + '</td><td>' + m.days + '</td><td>' +
          U.esc(m.doses.join(', ') || '—') + '</td></tr>').join('') +
        '</tbody></table>' +
        (changes.length ? '<p class="rep-note">Изменения доз: ' + changes.join('; ') +
          '. Это наблюдение, а не доказательство причины — обсуди с врачом.</p>' : '') +
        '</div>';
    }

    if (a.visits && a.visits.length) {
      html += '<div class="rep-block"><h2>Приёмы у врача</h2>' + visitsHtml(a.visits) + '</div>';
    }

    if ((a.complaints && a.complaints.length) || (a.complaintNotes && a.complaintNotes.length)) {
      html += '<div class="rep-block"><h2>Жалобы</h2>' + complaintsHtml(a.complaints, a.complaintNotes) + '</div>';
    }

    if (a.psychoticDays) {
      html += '<div class="rep-block"><h2>Психотические симптомы</h2>' + psychoticHtml(a.psychotic) + '</div>';
    }

    const emoBlock = emotionsHtml(a.emotions);
    const urgeBlock = urgesHtml(a.urges);
    if (emoBlock || urgeBlock) {
      html += '<div class="rep-block"><h2>Состояние: эмоции и порывы</h2>' +
        (emoBlock ? '<p class="rep-note">Эмоции в среднем (0–5):</p>' + emoBlock : '') +
        (urgeBlock ? '<p class="rep-note">Порывы 0–5 (сила желания, не действие):</p>' + urgeBlock : '') +
        '</div>';
    }

    if (a.skillsUsed && a.skillsUsed.length) {
      html += '<div class="rep-block"><h2>Навыки, которые помогали</h2>' + skillsUsedHtml(a.skillsUsed) + '</div>';
    }

    if (a.chains && a.chains.length) {
      html += '<div class="rep-block"><h2>Разборы ситуаций</h2>' + chainsHtml(a.chains) + '</div>';
    }

    if (a.sideEffects.length) {
      html += '<div class="rep-block"><h2>Что отмечалось</h2><p class="rep-note">' +
        a.sideEffects.slice(0, 10).map(s2 => U.esc(s2.term) + ' (' + s2.count + ')').join(', ') + '.</p></div>';
    }

    if (a.links.length) {
      const items = a.linkItems && a.linkItems.length ? a.linkItems : a.links.map(text => ({ text }));
      html += '<div class="rep-block"><h2>Возможные связи</h2><ul class="insight-list">' +
        items.map(it => '<li>' + U.esc(it.text) + '</li>').join('') + '</ul></div>';
    }

    if (a.goodMoments.length) {
      const starred = a.goodMoments.filter(g => g.starred).length;
      html += '<div class="rep-block"><h2>Хорошие моменты</h2>' +
        (starred ? '<p class="rep-note">★ — особенно важные моменты (' + starred + ').</p>' : '') +
        goodMomentsHtml(sortedGoodMoments(a.goodMoments), 30) + '</div>';
    }

    if (a.helps && a.helps.length) {
      html += '<div class="rep-block"><h2>Что помогало</h2>' + helpsReportHtml(a.helps) +
        '<p class="rep-note">Из хороших моментов и ответов в записях за период, без повторов.</p></div>';
    }

    if (a.triads && a.triads.length) {
      html += '<div class="rep-block"><h2>Триада (КПТ / АСТ)</h2>' + triadsHtml(a.triads) + '</div>';
    }

    if (a.choicePoints && a.choicePoints.length) {
      html += '<div class="rep-block"><h2>Точка выбора</h2>' +
        '<p class="rep-note">Куда я двигаюсь: ОТ — от жизни, которой хочу жить, или К — к ней.</p>' +
        choicePointsHtml(a.choicePoints) + '</div>';
    }

    const planData = getPlan();
    const planBody = planReportHtml(planData);
    if (planBody) {
      html += '<div class="rep-block"><h2>План на трудный момент</h2>' + planBody +
        '<p class="rep-note">Заполнен самим(ой) участником(цей) заранее — что помогает и кому звонить в трудный момент.</p></div>';
    }

    if (a.questions.length) {
      html += '<div class="rep-block"><h2>Вопросы к врачу</h2><ol class="q-ol">' +
        a.questions.map(q => '<li>' + U.esc(q.text) + (q.auto ? ' <span class="auto-mark">авто</span>' : '') + '</li>').join('') +
        '</ol></div>';
    }

    html += '<p class="disclaimer">Отчёт собран автоматически из дневника на телефоне. Это не медицинское заключение и не диагноз.</p>';
    html += '</div>'; // report

    container.innerHTML = html;
    // на экране показываем главное, остальное — по кнопке (в PDF и на печати попадает всё)
    foldReport(container);
    D._lastAnalysis = a;
    bind(container, signal);
  }

  /** Свернуть длинные разделы отчёта: на экране видно главное, печать не меняется. */
  function foldReport(container) {
    const body = container.querySelector('#reportBody');
    if (!body) return;
    const blocks = Array.from(body.querySelectorAll(':scope > .rep-block'));
    if (blocks.length < 5) return;
    const last = blocks[blocks.length - 1];
    blocks.forEach((b, i) => {
      if (i >= 4 && b !== last) b.classList.add('foldable');
    });
    body.classList.add('is-folded');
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
    if ((a.tags && a.tags.mood.length) || (a.moodNotes && a.moodNotes.length)) {
      L.push('ЧТО ВЛИЯЛО НА НАСТРОЕНИЕ:');
      for (const t of (a.tags ? a.tags.mood : [])) {
        const dir = U.moodDirSummary(t.dirs);
        L.push('— ' + t.label + ' (' + t.days + ' дн.)' + (dir ? ' — ' + dir : '') +
          (t.notes && t.notes.length ? ': ' + t.notes.join('; ') : ''));
      }
      for (const n of (a.moodNotes || [])) L.push('— ' + U.fmtDateShort(n.date) + ' (общее за день): ' + n.text);
      L.push('');
    }
    L.push('Сон: ' + (a.sleep.avg != null ? 'в среднем ' + U.num(a.sleep.avg) + ' ч' : '—') +
      (a.sleep.awakenings != null ? ', пробуждений ' + U.num(a.sleep.awakenings) : '') +
      (a.sleep.quality != null ? ', качество ' + U.num(a.sleep.quality) + '/5' : ''));
    L.push('');
    if (a.psychoticDays) {
      L.push('ПСИХОТИЧЕСКИЕ СИМПТОМЫ: отмечены ' + a.psychoticDays + ' ' +
        U.plural(a.psychoticDays, 'день', 'дня', 'дней'));
      for (const p2 of a.psychotic || []) {
        const meta = psychoticMeta(p2);
        L.push('— ' + U.fmtDateShort(p2.date) + (p2.note ? ': ' + p2.note : '') +
          (meta ? ' (' + meta + ')' : ''));
      }
      L.push('');
    }
    if (a.urgeDays || a.urgeActDays) {
      L.push('ПОРЫВЫ (0–5, оценка силы желания):');
      for (const u of Object.values(a.urges || {})) {
        if (!u.days.length && !u.actDates.length) continue;
        L.push('— ' + u.label + ': ' + u.days.length + ' ' + U.plural(u.days.length, 'день', 'дня', 'дней') +
          (u.max != null ? ', максимум ' + u.max + '/5' : '') +
          (u.actDates.length ? ', было действие в ' + u.actDates.length + ' ' +
            U.plural(u.actDates.length, 'день', 'дня', 'дней') : ''));
      }
      L.push('');
    }
    if (a.emotions) {
      const emoBits = [];
      for (const d of (D.data.emotions || [])) {
        const e2 = a.emotions[d.key];
        if (e2 && e2.n) emoBits.push(d.label.toLowerCase() + ' ' + U.num(e2.avg) + '/5');
      }
      if (emoBits.length) {
        L.push('ЭМОЦИИ В СРЕДНЕМ (0–5): ' + emoBits.join(', '));
        L.push('');
      }
    }
    if (a.skillsUsed && a.skillsUsed.length) {
      L.push('НАВЫКИ, КОТОРЫЕ ПОМОГАЛИ:');
      for (const sk of a.skillsUsed) {
        L.push('— ' + sk.label + ' (' + sk.days + ' ' + U.plural(sk.days, 'день', 'дня', 'дней') + ')');
      }
      L.push('');
    }
    if (a.chains && a.chains.length) {
      L.push('РАЗБОРЫ СИТУАЦИЙ:');
      for (const c of a.chains) {
        L.push('— ' + U.fmtDate(c.date));
        for (const r of chainRows(c)) L.push('  ' + r.label + ': ' + r.val.replace(/\s+/g, ' '));
      }
      L.push('');
    }
    if (a.complaints && a.complaints.length) {
      L.push('ЖАЛОБЫ (ТЕМЫ И ПОЯСНЕНИЯ):');
      for (const c of a.complaints) {
        L.push('— ' + c.label + ' (' + c.days + ' дн.)' + (c.notes && c.notes.length ? ': ' + c.notes.join('; ') : ''));
      }
      for (const n of a.complaintNotes || []) L.push('— ' + U.fmtDateShort(n.date) + ' (без темы): ' + n.text);
      L.push('');
    } else if (a.complaintNotes && a.complaintNotes.length) {
      L.push('ЖАЛОБЫ (БЕЗ ТЕМЫ):');
      for (const n of a.complaintNotes) L.push('— ' + U.fmtDateShort(n.date) + ': ' + n.text);
      L.push('');
    }
    if (a.meds.length) {
      L.push('ЛЕКАРСТВА:');
      for (const m of a.meds) {
        L.push('— ' + m.name + ': ' + m.days + ' дн.' + (m.doses.length ? ', дозы ' + m.doses.join(', ') : ''));
        for (const ch of m.changes || []) {
          let line = '  смена дозы: ' + ch.from + ' → ' + ch.to + ' (по записям, с ' + U.fmtDateShort(ch.date) + ')';
          if (ch.moodBefore != null && ch.moodAfter != null) {
            line += '; настроение до ' + U.num(ch.moodBefore) + '/10 (' + ch.beforeN + ' дн.), после ' +
              U.num(ch.moodAfter) + '/10 (' + ch.afterN + ' дн.)';
          }
          L.push(line);
        }
      }
      L.push('');
    }
    if (a.visits && a.visits.length) {
      L.push('ПРИЁМЫ У ВРАЧА:');
      for (const v of a.visits) {
        const rows = visitRows(v);
        if (!rows.length) continue;
        L.push('— ' + U.fmtDate(v.date) + (v.doctor ? ', врач: ' + v.doctor : ''));
        for (const r of rows) {
          if (r.label === 'Врач') continue;
          L.push('  ' + r.label.toLowerCase() + ': ' + r.val);
        }
      }
      L.push('');
    }
    if (a.sideEffects.length) {
      L.push('ЧТО ОТМЕЧАЛОСЬ: ' + a.sideEffects.slice(0, 10).map(x => x.term + ' (' + x.count + ')').join(', '));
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
    if (a.helps && a.helps.length) {
      L.push('ЧТО ПОМОГАЛО:');
      for (const h of a.helps) {
        L.push('— ' + (h.starred ? '★ ' : '') + h.text +
          (h.dates && h.dates.length ? ' (' + h.dates.map(d => U.fmtDateShort(d)).join(', ') +
            (h.days > 1 ? '; ' + h.days + ' ' + U.plural(h.days, 'день', 'дня', 'дней') : '') + ')' : ''));
      }
      L.push('');
    }
    const pRows = planRows(getPlan());
    if (pRows.length) {
      L.push('ПЛАН НА ТРУДНЫЙ МОМЕНТ:');
      for (const r of pRows) L.push('— ' + r.label + ': ' + r.val);
      L.push('');
    }
    if (a.triads && a.triads.length) {
      L.push('ТРИАДА (КПТ / АСТ):');
      for (const t of a.triads) {
        L.push('— ' + U.fmtDate(t.date));
        for (const r of triadRows(t)) L.push('  ' + r.prefix + ' · ' + r.label + ': ' + r.val);
      }
      L.push('');
    }
    if (a.questions.length) {
      L.push('ВОПРОСЫ К ВРАЧУ:');
      a.questions.forEach((q, i) => L.push((i + 1) + '. ' + q.text));
      L.push('');
    }
    if (a.choicePoints && a.choicePoints.length) {
      L.push('ТОЧКА ВЫБОРА (ОТ / К):');
      for (const cp of a.choicePoints) {
        L.push('— ' + U.fmtDate(cp.date));
        for (const r of choiceRows(cp)) L.push('  ' + r.label + ': ' + r.val);
      }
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
      const moreToggle = ev.target.closest('[data-more-toggle]');
      if (moreToggle) {
        const box = moreToggle.closest('[data-more-group]');
        const items = box ? box.querySelectorAll('[data-more-item]') : [];
        const expand = moreToggle.getAttribute('aria-expanded') !== 'true';
        items.forEach(el => { el.hidden = !expand; });
        moreToggle.setAttribute('aria-expanded', expand ? 'true' : 'false');
        moreToggle.textContent = expand ? 'Свернуть' : moreToggle.getAttribute('data-more-label');
        return;
      }

      const p = ev.target.closest('[data-period]');
      if (p) {
        setPeriod(parseInt(p.getAttribute('data-period'), 10));
        D.rerender();
        return;
      }

      const c = ev.target.closest('[data-compact]');
      if (c) {
        setCompact(c.getAttribute('data-compact') === '1');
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

      if (ev.target.closest('#btnFold')) {
        const body = container.querySelector('#reportBody');
        if (!body) return;
        const folded = body.classList.toggle('is-folded');
        ev.target.closest('#btnFold').textContent = folded ? 'Показать все разделы' : 'Свернуть разделы';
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
