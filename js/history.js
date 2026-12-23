/* Экран истории: поиск по записям, список и переход к любому дню. */
(function () {
  'use strict';
  const D = (window.D = window.D || {});
  const U = D.util;

  let query = ''; // сохраняется, пока экран открыт
  let medFilter = '';

  function norm(s) {
    return String(s == null ? '' : s).toLowerCase().replace(/ё/g, 'е');
  }

  /** Названия лекарств из настроек и записей — для фильтра истории. */
  function medNames(dates) {
    const map = new Map();
    const add = name => {
      const raw = String(name || '').trim();
      if (!raw) return;
      const key = norm(raw);
      if (!map.has(key)) map.set(key, raw);
    };
    (D.store.settings().meds || []).forEach(m => add(m && m.name));
    (dates || []).forEach(d => {
      const e = D.store.entry(d);
      (e.meds || []).forEach(m => add(m && m.name));
    });
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b, 'ru'));
  }

  function medPass(e) {
    if (!medFilter) return true;
    const key = norm(medFilter).trim();
    return (e.meds || []).some(m => norm(m && m.name).trim() === key);
  }

  function moodClass(v) {
    if (v == null) return '';
    return v >= 7 ? 'tone-good' : v >= 4 ? 'tone-mid' : 'tone-bad';
  }

  function preview(e) {
    const bits = [];
    if (e.mood != null) bits.push('<span class="pill ' + moodClass(e.mood) + '">настр. ' + e.mood + '/10</span>');
    if (e.anxiety != null) bits.push('<span class="pill ' + (e.anxiety >= 6 ? 'tone-bad' : e.anxiety >= 3 ? 'tone-mid' : 'tone-good') + '">тревога ' + e.anxiety + '/10</span>');
    if (e.sleep && e.sleep.hours != null) bits.push('<span class="pill">сон ' + U.num(e.sleep.hours) + ' ч</span>');
    else if (e.sleep) {
      const dur = U.sleepDuration(e.sleep.bed, e.sleep.wake);
      if (dur) bits.push('<span class="pill">сон ' + U.num(dur.hours) + ' ч</span>');
    }
    if (e.panic) bits.push('<span class="pill tone-bad">паника</span>');
    return bits.join('');
  }

  function joinList(list) {
    return (Array.isArray(list) ? list : []).filter(Boolean).join(', ');
  }

  function triadText(t) {
    if (!t || typeof t !== 'object') return '';
    const out = [];
    for (const mode of ['cbt', 'act']) {
      const cells = t[mode];
      if (!cells || typeof cells !== 'object') continue;
      for (const key of Object.keys(cells)) {
        const v = String(cells[key] || '').trim();
        if (v) out.push(v);
      }
    }
    return out.join(' ');
  }

  /** Поля записи для поиска: темы, жалобы, дневник, лекарства, хорошие моменты и т.д. */
  function searchFields(e) {
    const fields = [];
    const add = (label, text) => {
      const t = String(text == null ? '' : text).trim();
      if (t) fields.push({ label, text: t.replace(/\s+/g, ' ') });
    };
    const details = [];
    if (e.complaintDetails && typeof e.complaintDetails === 'object') {
      for (const k of Object.keys(e.complaintDetails)) {
        const v = String(e.complaintDetails[k] || '').trim();
        if (v) details.push(k + ': ' + v);
      }
    }
    add('Темы жалоб', joinList(e.complaints));
    add('Жалобы', details.join('; ') + (e.anxietyWhy ? (details.length ? '; ' : '') + e.anxietyWhy : ''));
    add('Настроение', [joinList(e.moodTags), e.moodWhy].filter(Boolean).join('. '));
    add('Дневник', [e.diary, e.anxietyThoughts, e.anxietyHelp].filter(Boolean).join(' '));
    add('Хорошие моменты', joinList(e.good));
    add('Вопросы врачу', joinList(e.questions));
    add('Лекарства', (e.meds || []).map(m => [m.name, m.dose, m.time].filter(Boolean).join(' ')).filter(Boolean).join('; '));
    add('Сон', [e.sleep && e.sleep.dream, e.sleep && e.sleep.remember].filter(Boolean).join('. '));
    add('Дополнительно', [e.panicNote, e.psychoticNote, e.psychoticDuration, e.appetite].filter(Boolean).join('; '));
    add('Осознание', triadText(e.triad));
    return fields;
  }

  function tokensOf(q) {
    return norm(q).split(/\s+/).filter(Boolean);
  }

  function highlight(text, tokens) {
    const raw = String(text || '');
    const low = norm(raw);
    const ranges = [];
    for (const tok of tokens) {
      if (!tok) continue;
      let from = 0;
      while (from < low.length) {
        const idx = low.indexOf(tok, from);
        if (idx < 0) break;
        ranges.push([idx, idx + tok.length]);
        from = idx + tok.length;
      }
    }
    if (!ranges.length) return U.esc(raw);
    ranges.sort((a, b) => a[0] - b[0]);
    const merged = [];
    for (const r of ranges) {
      const last = merged[merged.length - 1];
      if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
      else merged.push(r);
    }
    let out = '';
    let pos = 0;
    for (const [a, b] of merged) {
      out += U.esc(raw.slice(pos, a)) + '<mark class="hist-mark">' + U.esc(raw.slice(a, b)) + '</mark>';
      pos = b;
    }
    out += U.esc(raw.slice(pos));
    return out;
  }

  /** Возвращает сниппет с найденным фрагментом или null, если запись не подходит. */
  function matchEntry(e, tokens) {
    if (!tokens.length) return { match: true, snippet: null };
    const fields = searchFields(e);
    const hay = norm(fields.map(f => f.label + ' ' + f.text).join(' '));
    if (!tokens.every(t => hay.includes(t))) return { match: false, snippet: null };

    // выбираем поле, где нашлось больше всего слов запроса
    let best = null, bestScore = -1;
    for (const f of fields) {
      const low = norm(f.text);
      const score = tokens.filter(t => low.includes(t)).length;
      if (score > bestScore && score > 0) { best = f; bestScore = score; }
    }
    if (!best) return { match: true, snippet: null };
    const low = norm(best.text);
    let idx = -1;
    for (const t of tokens) {
      const i = low.indexOf(t);
      if (i >= 0 && (idx < 0 || i < idx)) idx = i;
    }
    let text = best.text;
    if (text.length > 140 && idx >= 0) {
      const start = Math.max(0, idx - 48);
      const end = Math.min(text.length, idx + 92);
      text = (start > 0 ? '…' : '') + text.slice(start, end) + (end < text.length ? '…' : '');
    } else if (text.length > 140) {
      text = text.slice(0, 139) + '…';
    }
    const html = '<span class="hist-snip-label">' + U.esc(best.label) + ':</span> ' + highlight(text, tokens);
    return { match: true, snippet: html };
  }

  function defaultSnippet(e) {
    const snip = ((e.diary || e.moodWhy || e.anxietyWhy || '') + '').trim().replace(/\s+/g, ' ');
    if (!snip) return '';
    return U.esc(snip.slice(0, 90)) + (snip.length > 90 ? '…' : '');
  }

  function listHtml(dates, tokens, today) {
    if (!dates.length) {
      return '<div class="empty hist-empty"><div class="empty-ico">🔍</div><h2>Ничего не найдено</h2>' +
        '<p>Попробуй другое слово или тему — например, «тревога», «деньги» или название лекарства.</p>' +
        '<button type="button" class="btn" data-hist-clear>Сбросить поиск</button></div>';
    }
    let lastMonth = '';
    let html = '<div class="hist-list">';
    for (const d of dates) {
      const e = D.store.entry(d);
      const dt = U.parseISO(d);
      const monthKey = dt.getFullYear() + '-' + dt.getMonth();
      if (monthKey !== lastMonth) {
        lastMonth = monthKey;
        html += '<div class="month-sep">' + U.monthTitle(dt.getFullYear(), dt.getMonth()) + '</div>';
      }
      const m = matchEntry(e, tokens);
      const snipHtml = m.snippet != null ? m.snippet : defaultSnippet(e);
      html += '<button type="button" class="hist-item" data-goto="#/entry/' + d + '">' +
        '<div class="hist-date"><b>' + dt.getDate() + '</b><span>' +
        U.WEEKDAYS_SHORT[dt.getDay()] + (d === today ? ' · сегодня' : '') + '</span></div>' +
        '<div class="hist-main"><div class="hist-pills">' + (preview(e) || '<span class="pill">есть запись</span>') + '</div>' +
        (snipHtml ? '<div class="hist-snip">' + snipHtml + '</div>' : '') +
        '</div></button>';
    }
    html += '</div>';
    return html;
  }

  function filtered(dates, tokens) {
    const needMed = !!medFilter;
    if (!tokens.length && !needMed) return dates;
    return dates.filter(d => {
      const e = D.store.entry(d);
      if (needMed && !medPass(e)) return false;
      return tokens.length ? matchEntry(e, tokens).match : true;
    });
  }

  function isFiltering(tokens) {
    return !!(tokens.length || medFilter);
  }

  function foundText(count, total, searching) {
    if (!searching) return '';
    return count ? 'Найдено: ' + count + ' из ' + total : 'Ничего не найдено';
  }

  function render(container, signal) {
    const dates = D.store.dates().filter(d => D.store.hasEntry(d));
    const today = U.todayISO();

    let html = '<div class="view-head"><h1>История</h1>' +
      '<p class="sub">' + (dates.length ? 'Записей: ' + dates.length : 'Пока пусто') + '</p></div>';

    html += '<div class="quick-links">' +
      '<button type="button" class="quick-link" data-goto="#/visits">Приёмы у врача</button>' +
      '</div>';

    // переход к произвольной дате
    html += '<div class="card jump-card"><label class="field"><span>Открыть день</span>' +
      '<input type="date" class="inp" id="jumpDate" value="' + today + '" max="' + today + '"></label>' +
      '<button type="button" class="btn" id="jumpBtn">Открыть</button></div>';

    if (!dates.length) {
      html += '<div class="empty"><div class="empty-ico">📝</div>' +
        '<h2>Здесь появятся твои записи</h2>' +
        '<p>Заполняй дневник каждый день — даже по 1 минуте. Потом всё это превратится в отчёт для врача.</p>' +
        '<button type="button" class="btn primary" data-goto="#/today">Заполнить сегодня</button></div>';
      container.innerHTML = html;
      bind(container, signal);
      return;
    }

    const tokens = tokensOf(query);
    const list = filtered(dates, tokens);
    const meds = medNames(dates);
    if (medFilter && !meds.some(m => norm(m) === norm(medFilter))) medFilter = '';
    html += '<div class="card hist-search-card"><label class="field"><span>Поиск по записям</span>' +
      '<div class="hist-search-line"><input type="search" class="inp" id="histSearch" autocomplete="off" ' +
      'placeholder="Слово, тема или фраза — например: тревога, деньги" value="' + U.esc(query) + '">' +
      (query ? '<button type="button" class="btn hist-search-clear" data-hist-clear aria-label="Очистить поиск">×</button>' : '') +
      '</div></label>' +
      '<p class="hint">Ищет по темам жалоб, пояснениям, дневнику, лекарствам, хорошим моментам и вопросам врачу.</p>' +
      (meds.length
        ? '<label class="field hist-med-field"><span>Дни с лекарством</span>' +
          '<select class="inp" id="histMed"><option value="">Все лекарства</option>' +
          meds.map(m => '<option value="' + U.esc(m) + '"' +
            (norm(m) === norm(medFilter) ? ' selected' : '') + '>' + U.esc(m) + '</option>').join('') +
          '</select></label>'
        : '') +
      '<div class="hist-found" id="histFound">' + foundText(list.length, dates.length, isFiltering(tokens)) + '</div></div>';

    html += '<div id="histResults">' + listHtml(list, tokens, today) + '</div>';

    container.innerHTML = html;
    bind(container, signal);
  }

  function refresh(container, dates) {
    const tokens = tokensOf(query);
    const list = filtered(dates, tokens);
    const host = container.querySelector('#histResults');
    if (host) host.innerHTML = listHtml(list, tokens, U.todayISO());
    const found = container.querySelector('#histFound');
    if (found) found.textContent = foundText(list.length, dates.length, isFiltering(tokens));
    const clear = container.querySelector('.hist-search-clear');
    const line = container.querySelector('.hist-search-line');
    if (clear && !query && line) clear.remove();
    if (clear && query) clear.hidden = false;
    if (line && query && !clear) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn hist-search-clear';
      btn.setAttribute('data-hist-clear', '');
      btn.setAttribute('aria-label', 'Очистить поиск');
      btn.textContent = '×';
      line.appendChild(btn);
    }
  }

  function resetFilters(container, focus) {
    query = '';
    medFilter = '';
    const inp = container.querySelector('#histSearch');
    if (inp) { inp.value = ''; if (focus) inp.focus(); }
    const sel = container.querySelector('#histMed');
    if (sel) sel.value = '';
    refresh(container, D.store.dates().filter(d => D.store.hasEntry(d)));
  }

  function bind(container, signal) {
    container.addEventListener('input', ev => {
      if (ev.target.id !== 'histSearch') return;
      query = ev.target.value;
      const dates = D.store.dates().filter(d => D.store.hasEntry(d));
      refresh(container, dates);
    }, { signal });

    container.addEventListener('change', ev => {
      if (ev.target.id !== 'histMed') return;
      medFilter = ev.target.value;
      refresh(container, D.store.dates().filter(d => D.store.hasEntry(d)));
    }, { signal });

    container.addEventListener('click', ev => {
      const clear = ev.target.closest('[data-hist-clear]');
      if (clear) {
        resetFilters(container, true);
        return;
      }
      const btn = ev.target.closest('#jumpBtn');
      if (btn) {
        const inp = container.querySelector('#jumpDate');
        const val = inp && inp.value;
        if (!U.isISODate(val || '')) { D.toast('Выбери корректную дату'); return; }
        D.navigate('#/entry/' + val);
      }
    }, { signal });
  }

  D.views = D.views || {};
  D.views.history = { render };
})();
