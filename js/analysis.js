/* Локальный анализ записей: тренды, возможные связи, авто-вопросы врачу.
   Это алгоритм-правила: словарь терминов + учёт отрицаний + статистика.
   Никакого ИИ и никакой отправки данных — всё считается на устройстве. */
(function () {
  'use strict';
  const D = (window.D = window.D || {});
  const U = D.util;

  const isNum = v => typeof v === 'number' && isFinite(v);
  const norm = s => String(s || '').toLowerCase().replace(/ё/g, 'е');

  /** Часы сна: из поля hours, а если его нет — считаем по времени засыпания и пробуждения. */
  function sleepHoursOf(e) {
    const sl = e && e.sleep;
    if (!sl) return null;
    if (isNum(sl.hours)) return sl.hours;
    const d = U.sleepDuration ? U.sleepDuration(sl.bed, sl.wake) : null;
    return d ? d.hours : null;
  }

  /* ---------- словарь и правила отрицаний ---------- */

  const NEG_BEFORE = new Set(['не', 'нет', 'без', 'ни', 'никак', 'никакой', 'никакая', 'никаких', 'никакого']);
  const NEG_BRIDGE = new Set(['было', 'бывает', 'бывают', 'был', 'была', 'были',
    'ощущал', 'ощущаю', 'ощущала', 'чувствовал', 'чувствую', 'чувствовала',
    'замечал', 'замечаю', 'замечала', 'беспокоит', 'беспокоило', 'тревожит', 'тревожило', 'мучает', 'мучило']);
  const NEG_AFTER_DIRECT = new Set(['нет']);
  const NEG_AFTER_VERB = new Set(['беспокоит', 'беспокоило', 'беспокоят', 'тревожит', 'тревожило',
    'было', 'были', 'бывает', 'ощущается', 'чувствуется', 'проявляется', 'мешает', 'мучает']);
  const RESOLVED_AFTER = new Set(['прошла', 'прошло', 'прошел', 'прошли', 'исчезла', 'исчезло',
    'ушла', 'ушло', 'отступила', 'отступило', 'проходят', 'проходит']);
  // Смягчители: «не очень тошнит» — это НЕ отрицание, а ослабленное утверждение
  const SOFTENERS = new Set(['очень', 'особо', 'слишком', 'так', 'абсолютно']);

  function tokenize(s) {
    return norm(s).split(/[^a-zа-я0-9]+/).filter(Boolean);
  }

  /** Текущие локальные настройки алгоритма (слова, отключения, скрытые вопросы). */
  function getLearning() {
    const st = D.store && D.store.state;
    const l = st && st.learning;
    return {
      customTerms: (l && Array.isArray(l.customTerms) && l.customTerms) || [],
      customAliases: (l && Array.isArray(l.customAliases) && l.customAliases) || [],
      mutedTerms: (l && Array.isArray(l.mutedTerms) && l.mutedTerms) || [],
      hiddenQuestions: (l && Array.isArray(l.hiddenQuestions) && l.hiddenQuestions) || [],
      dismissedWords: (l && Array.isArray(l.dismissedWords) && l.dismissedWords) || [],
      customTags: (l && l.customTags && typeof l.customTags === 'object') ? l.customTags : {},
      hiddenTags: (l && l.hiddenTags && typeof l.hiddenTags === 'object') ? l.hiddenTags : {}
    };
  }

  /** Сводка по выбранным заголовкам чипов: сколько дней встречался каждый и какие пояснения к нему писали. */
  function summarizeTags(entries, getter, hiddenList, noteGetter) {
    const hidden = new Set(Array.isArray(hiddenList) ? hiddenList.map(x => norm(x).trim()).filter(Boolean) : []);
    const map = new Map();
    for (const e of entries) {
      const seen = new Set();
      for (const raw of (getter(e) || [])) {
        const label = String(raw || '').trim();
        if (!label) continue;
        const key = norm(label).trim();
        if (!key || hidden.has(key)) continue;
        if (!map.has(key)) map.set(key, { label, days: 0, dates: [], notes: [] });
        const rec = map.get(key);
        if (!seen.has(key)) {
          rec.days++;
          rec.dates.push(e.date);
          seen.add(key);
          if (noteGetter) {
            const note = String(noteGetter(e) || '').trim();
            if (note && !rec.notes.some(n => norm(n) === norm(note))) rec.notes.push(note);
          }
        }
      }
    }
    return Array.from(map.values()).sort((x, y) => y.days - x.days || x.label.localeCompare(y.label));
  }

  /** Словарь терминов = встроенный + пользовательские слова и термины, минус отключённые. */
  function buildTermDefs() {
    const l = getLearning();
    const muted = new Set(l.mutedTerms);
    const terms = [];
    const aliasMap = {};
    const addTerm = (term) => {
      term = String(term || '').trim();
      if (!term || muted.has(term) || aliasMap[term]) return;
      terms.push(term);
      aliasMap[term] = [term].concat((D.data.sideEffectAliases && D.data.sideEffectAliases[term]) || []);
    };
    (D.data.sideEffectTerms || []).forEach(addTerm);
    l.customTerms.forEach(addTerm);
    l.customAliases.forEach(c => {
      const alias = String((c && c.alias) || '').trim();
      const term = String((c && c.term) || '').trim();
      if (!alias || !term || muted.has(term)) return;
      if (!aliasMap[term]) { terms.push(term); aliasMap[term] = [term]; }
      if (!aliasMap[term].includes(alias)) aliasMap[term].push(alias);
    });
    return terms.map(term => ({
      term,
      aliases: aliasMap[term].map(tokenize).filter(t => t.length)
    }));
  }

  /** Текст режем на предложения и клаузы, чтобы «не» из соседней части фразы не путало. */
  function clauseTokens(text) {
    return norm(text)
      // «Снилось, будто тошнит» и «боюсь, что бросят» — не разрываем клаузу запятой перед союзом
      .replace(/(снил[а-я]*|снитс[а-я]*|приснил[а-я]*|сон|сны)\s*,\s*(?=(?:будто|что|про|словно)(?:\s|$))/g, '$1 ')
      .replace(/,\s*(?=(?:что|кто|чего|чем|как|где|когда|куда|зачем|почему|будто|словно|если|то)(?:\s|$))/g, ' ')
      .split(/[.!?;:\n\r]+|[,—–]+/)
      .map(c => c.split(/[^a-zа-я0-9]+/).filter(Boolean))
      .filter(t => t.length);
  }

  /** Основа слова: отбрасываем до двух конечных гласных (тошнота → тошнот, головная → головн). */
  function stem(t) {
    if (t.length < 4) return t;
    let s = t;
    const max = s.length >= 6 ? 2 : 1;
    for (let k = 0; k < max; k++) {
      if (s.length > 3 && /[аеёиоуыэюяьй]$/.test(s)) s = s.slice(0, -1);
      else break;
    }
    return s;
  }

  function tokenMatches(textTok, aliasTok, isLast) {
    if (isLast) {
      if (aliasTok.length <= 3) return textTok === aliasTok || textTok.startsWith(aliasTok);
      return textTok.startsWith(stem(aliasTok));
    }
    if (aliasTok.length <= 3) return textTok === aliasTok;
    return textTok.startsWith(stem(aliasTok));
  }

  /** Ищем алиас в токенах клаузы (с учётом основ слов). */
  function findAlias(tokens, alias) {
    const n = tokens.length, m = alias.length;
    if (!m || m > n) return -1;
    for (let i = 0; i <= n - m; i++) {
      let ok = true;
      for (let j = 0; j < m; j++) {
        if (!tokenMatches(tokens[i + j], alias[j], j === m - 1)) { ok = false; break; }
      }
      if (ok) return i;
    }
    return -1;
  }

  /** Проверяем отрицание: «не тошнит», «нет тошноты», «тошноты не было», «тошнота прошла». */
  function negatedAt(tokens, start, end) {
    const b1 = tokens[start - 1], b2 = tokens[start - 2];
    if (b1 && NEG_BEFORE.has(b1)) {
      // «не очень тошнит» — смягчение, не отрицание
      if (b1 === 'не' && b2 && SOFTENERS.has(b2)) return false;
      return true;
    }
    if (b2 && b1 && NEG_BEFORE.has(b2) && NEG_BRIDGE.has(b1)) return true;
    const a1 = tokens[end + 1], a2 = tokens[end + 2];
    if (a1 && (NEG_AFTER_DIRECT.has(a1) || RESOLVED_AFTER.has(a1))) return true;
    if (a1 === 'не' && a2 && NEG_AFTER_VERB.has(a2)) return true;
    return false;
  }

  /** Уникальный список жалоб записи (новое поле + старые группы для совместимости). */
  function entryComplaints(e) {
    const out = [];
    const push = x => {
      const t = typeof x === 'string' ? x.trim() : '';
      const key = norm(t).trim();
      if (!t || !key || out.some(y => norm(y).trim() === key)) return;
      out.push(t);
    };
    [e.complaints, e.anxietyTags, e.anxietyBody, e.symptoms].forEach(list => {
      if (Array.isArray(list)) list.forEach(push);
    });
    return out;
  }

  /** Пояснения к теме жалобы за день: своё пояснение + старое «почему/как» + общий текст. */
  function complaintNotesFor(e, label) {
    const out = [];
    const add = s => {
      const t = String(s || '').trim();
      if (!t) return;
      if (!out.some(x => norm(x) === norm(t))) out.push(t);
    };
    if (e.complaintDetails && typeof e.complaintDetails === 'object' && !Array.isArray(e.complaintDetails)) {
      const key = norm(label).trim();
      for (const k of Object.keys(e.complaintDetails)) {
        if (norm(k).trim() === key) add(e.complaintDetails[k]);
      }
    }
    if (e.symptomDetails && typeof e.symptomDetails === 'object' && !Array.isArray(e.symptomDetails)) {
      const key = norm(label).trim();
      for (const k of Object.keys(e.symptomDetails)) {
        if (norm(k).trim() !== key) continue;
        const d = e.symptomDetails[k] || {};
        add([d.why, d.how].map(x => String(x || '').trim()).filter(Boolean).join('; '));
      }
    }
    add(e.anxietyWhy);
    return out;
  }

  /** Сводка по жалобам: темы, дни и твои пояснения к ним. */
  function summarizeComplaints(entries, hiddenList) {
    const hidden = new Set(Array.isArray(hiddenList) ? hiddenList.map(x => norm(x).trim()).filter(Boolean) : []);
    const map = new Map();
    const freeNotes = [];
    for (const e of entries) {
      const labels = entryComplaints(e);
      for (const label of labels) {
        const key = norm(label).trim();
        if (!key || hidden.has(key)) continue;
        if (!map.has(key)) map.set(key, { label, days: 0, dates: [], notes: [] });
        const rec = map.get(key);
        if (!rec.dates.includes(e.date)) { rec.days++; rec.dates.push(e.date); }
        for (const note of complaintNotesFor(e, label)) {
          if (!rec.notes.some(n => norm(n) === norm(note))) rec.notes.push(note);
        }
      }
      const general = String(e.anxietyWhy || '').trim();
      if (general && !labels.length) freeNotes.push({ date: e.date, text: general });
    }
    const list = Array.from(map.values()).sort((x, y) => y.days - x.days || x.label.localeCompare(y.label));
    return { list, freeNotes };
  }

  /** Скрытые темы жалоб (новое поле + старые группы). */
  function hiddenComplaints(learning) {
    const ht = learning.hiddenTags || {};
    const out = [];
    const push = x => { if (typeof x === 'string' && x.trim() && !out.includes(x)) out.push(x); };
    if (Array.isArray(ht.complaints)) ht.complaints.forEach(push);
    return out;
  }

  /** Текст записи для поиска упоминаний. Текст снов сюда НЕ входит — сон это не симптом. */
  function entryText(e) {
    const symDetails = e.symptomDetails && typeof e.symptomDetails === 'object' && !Array.isArray(e.symptomDetails)
      ? Object.keys(e.symptomDetails).map(k => {
          const d = e.symptomDetails[k] || {};
          return [k, d.why, d.how].filter(Boolean).join(' ');
        }).join('\n')
      : '';
    const compDetails = e.complaintDetails && typeof e.complaintDetails === 'object' && !Array.isArray(e.complaintDetails)
      ? Object.keys(e.complaintDetails).map(k => [k, e.complaintDetails[k]].filter(Boolean).join(' ')).join('\n')
      : '';
    return [e.moodWhy, e.anxietyWhy, e.anxietyThoughts, e.anxietyHelp, e.panicNote, e.psychoticNote, e.diary,
      entryComplaints(e).join(' '), compDetails, symDetails,
      (e.meds || []).map(m => m.effect).join(' ')]
      .filter(Boolean).join('\n');
  }

  function hasContent(e) {
    if (!e) return false;
    if (isNum(e.mood) || isNum(e.anxiety) || isNum(e.energy) || isNum(e.irritability)) return true;
    if ((e.moodTags || []).some(Boolean)) return true;
    if (entryComplaints(e).length) return true;
    const cd = e.complaintDetails;
    if (cd && typeof cd === 'object' && !Array.isArray(cd)) {
      for (const k of Object.keys(cd)) {
        if (String(cd[k] || '').trim()) return true;
      }
    }
    const sd = e.symptomDetails;
    if (sd && typeof sd === 'object' && !Array.isArray(sd)) {
      for (const k of Object.keys(sd)) {
        const d = sd[k] || {};
        if ((d.why || '').trim() || (d.how || '').trim()) return true;
      }
    }
    if ((e.anxietyWhy || '').trim()) return true;
    if ((e.anxietyThoughts || '').trim() || (e.anxietyHelp || '').trim()) return true;
    if ((e.appetite || '').trim() || e.panic) return true;
    if ((e.panicNote || '').trim()) return true;
    if (e.psychotic || (e.psychoticNote || '').trim() || (e.psychoticDuration || '').trim() || e.psychoticNight) return true;
    const sl = e.sleep || {};
    if (isNum(sl.hours) || isNum(sl.quality) || isNum(sl.awakenings)) return true;
    if ((sl.bed || '').trim() || (sl.wake || '').trim()) return true;
    if ((sl.remember || '').trim() || (sl.dream || '').trim()) return true;
    if (e.diary && e.diary.trim()) return true;
    if ((e.meds || []).length) return true;
    if ((e.good || []).some(x => x && (typeof x === 'string' ? x.trim() : x.text && x.text.trim()))) return true;
    if ((e.questions || []).some(x => x && x.trim())) return true;
    const tr = e.triad;
    if (tr && typeof tr === 'object') {
      for (const mode of ['cbt', 'act']) {
        const cells = tr[mode];
        if (cells && typeof cells === 'object' && Object.keys(cells).some(k => String(cells[k] || '').trim())) return true;
      }
    }
    return false;
  }

  /** Клауза про сновидение? Тогда симптомы из неё не считаем («снился сон про тошноту»). */
  function isDreamClause(tokens) {
    for (let i = 0; i < tokens.length; i++) {
      const t = tokens[i], n = tokens[i + 1];
      if (t.startsWith('снил') || t.startsWith('снитс') || t.startsWith('приснил') || t.startsWith('кошмар')) return true;
      if (n && (t === 'во' || t === 'в') && (n === 'сне' || n === 'снах')) return true;
      if (n && (t === 'сон' || t === 'сны') && (n === 'про' || n === 'будто' || n === 'что')) return true;
      if (n && (t === 'снилось' || t === 'снилась') && (n === 'будто' || n === 'что' || n === 'про')) return true;
    }
    return false;
  }

  /** Поиск упоминаний терминов с учётом отрицаний. Считаем дни, а не вхождения. */
  function detectTerms(entries) {
    const found = new Map(); // term -> {term, count, dates, negated}
    const termDefs = buildTermDefs();
    for (const e of entries) {
      const text = entryText(e);
      if (!text) continue;
      // сны не считаем симптомами (и отдельным полем, и если написал «снился сон про…» в дневнике)
      const clauses = clauseTokens(text).filter(tokens => !isDreamClause(tokens));
      if (!clauses.length) continue;
      for (const def of termDefs) {
        let positive = false, negated = false;
        for (const tokens of clauses) {
          for (const alias of def.aliases) {
            const start = findAlias(tokens, alias);
            if (start < 0) continue;
            if (negatedAt(tokens, start, start + alias.length - 1)) negated = true;
            else positive = true;
            break;
          }
          if (positive) break;
        }
        if (positive) {
          if (!found.has(def.term)) found.set(def.term, { term: def.term, count: 0, dates: [], negated: 0 });
          const rec = found.get(def.term);
          rec.count++;
          rec.dates.push(e.date);
        } else if (negated) {
          if (!found.has(def.term)) found.set(def.term, { term: def.term, count: 0, dates: [], negated: 0 });
          found.get(def.term).negated++;
        }
      }
    }
    return Array.from(found.values())
      .filter(r => r.count > 0)
      .sort((a, b) => b.count - a.count);
  }

  function countDreams(entries) {
    let remembered = 0, nightmares = 0, total = 0;
    for (const e of entries) {
      const d = norm(e.sleep && e.sleep.dream);
      if (e.sleep && e.sleep.remember && e.sleep.remember !== 'не помню') remembered++;
      if (d.trim()) {
        total++;
        if (/кошмар|страшн|ужас|паник|погон|преслед|умира|умер/.test(d)) nightmares++;
      }
    }
    return { remembered, nightmares, total };
  }

  function medsSummary(entries) {
    const map = new Map();
    for (const e of entries) {
      const seen = new Set();
      for (const m of e.meds || []) {
        const name = (m.name || '').trim();
        if (!name) continue;
        const key = name.toLowerCase();
        if (!map.has(key)) {
          map.set(key, { name, days: 0, doses: new Set(), effects: {}, dates: [] });
        }
        const rec = map.get(key);
        if (!seen.has(key)) { rec.days++; seen.add(key); }
        rec.dates.push(e.date);
        if (m.dose) rec.doses.add(String(m.dose).trim());
        if (m.effect) rec.effects[m.effect] = (rec.effects[m.effect] || 0) + 1;
      }
    }
    return Array.from(map.values())
      .map(r => ({ name: r.name, days: r.days, doses: Array.from(r.doses), effects: r.effects, dates: r.dates }))
      .sort((a, b) => b.days - a.days);
  }

  /** Для каждого частого термина проверяем, не совпадает ли он с днями приёма конкретного лекарства. */
  function attachMedLinks(filled, sideEffects, meds) {
    const medsOk = meds.filter(m => m.days >= 3 && filled.length - m.days >= 2);
    if (!medsOk.length) return;
    for (const s of sideEffects) {
      if (s.count < 2) continue;
      const dateSet = new Set(s.dates);
      let best = null;
      for (const m of medsOk) {
        const key = m.name.toLowerCase();
        const onDays = filled.filter(e => (e.meds || []).some(x => (x.name || '').trim().toLowerCase() === key));
        const offDays = filled.filter(e => !(e.meds || []).some(x => (x.name || '').trim().toLowerCase() === key));
        if (onDays.length < 3 || offDays.length < 2) continue;
        const onWith = onDays.filter(e => dateSet.has(e.date)).length;
        const offWith = offDays.filter(e => dateSet.has(e.date)).length;
        const rateOn = onWith / onDays.length;
        const rateOff = offWith / offDays.length;
        if (onWith >= 2 && rateOn >= 0.5 && rateOn >= rateOff * 1.8 + 0.05) {
          const cand = { med: m.name, onWith, totalOn: onDays.length, offWith, totalOff: offDays.length, rateOn, rateOff };
          const score = cand.rateOn - cand.rateOff;
          if (!best || score > best.score) { cand.score = score; best = cand; }
        }
      }
      if (best) s.medLink = { med: best.med, onWith: best.onWith, totalOn: best.totalOn, offWith: best.offWith, totalOff: best.totalOff };
    }
  }

  /* ---------- вопросы из текста дневника ---------- */

  const Q_START = /^(?:подскажите|скажите|интересно|вопрос|что\s+делать)/i;

  function extractDiaryQuestions(entries) {
    const out = [];
    const seen = new Set();
    for (const e of entries) {
      const text = e.diary || '';
      if (!text.trim()) continue;
      const sentences = text.match(/[^.!?…\n]+[.!?…]*/g) || [];
      for (const raw of sentences) {
        let s = raw.trim().replace(/^[-–—•*·\s]+/, '').replace(/\s+/g, ' ');
        if (!s || s.length < 8 || s.length > 220) continue;
        const hasLi = /(^|\s)ли($|\s)/i.test(s);
        const isQuestion = s.endsWith('?') || hasLi || Q_START.test(s);
        if (!isQuestion) continue;
        // «как обычно», «как дела» без вопросительного знака не считаем вопросом
        if (!s.endsWith('?') && !hasLi && !Q_START.test(s)) continue;
        const key = norm(s).replace(/[^а-яa-z0-9]/g, '');
        if (!key || seen.has(key)) continue;
        seen.add(key);
        out.push({ text: s.replace(/\?+$/, '') + '?', date: e.date });
      }
    }
    return out;
  }

  /* ---------- основной анализ ---------- */

  // Симптомы, которые важнее статистики: показываем вопрос врачу даже при одном упоминании
  const URGENT_TERMS = new Set(['галлюцинации', 'командные галлюцинации', 'параноидные мысли',
    'самоповреждение', 'суицидальные мысли', 'нейролептический синдром', 'серотониновый синдром',
    'интоксикация литием', 'агранулоцитоз']);

  /**
   * Основной анализ за период.
   * @param {number} days количество дней, включая сегодня
   */
  function period(days) {
    const entries = D.store.range(days);       // по возрастанию даты
    const filled = entries.filter(hasContent);

    const moodVals = entries.map(e => e.mood).filter(isNum);
    const anxVals = entries.map(e => e.anxiety).filter(isNum);
    const sleepVals = entries.map(sleepHoursOf).filter(isNum);
    const qualityVals = entries.map(e => e.sleep && e.sleep.quality).filter(isNum);
    const energyVals = entries.map(e => e.energy).filter(isNum);
    const irritVals = entries.map(e => e.irritability).filter(isNum);
    const awakeVals = entries.map(e => e.sleep && e.sleep.awakenings).filter(isNum);

    const half = Math.floor(filled.length / 2);
    const firstMood = U.avg(filled.slice(0, half).map(e => e.mood).filter(isNum));
    const secondMood = U.avg(filled.slice(half).map(e => e.mood).filter(isNum));
    const firstAnx = U.avg(filled.slice(0, half).map(e => e.anxiety).filter(isNum));
    const secondAnx = U.avg(filled.slice(half).map(e => e.anxiety).filter(isNum));

    const panicDays = entries.filter(e => e.panic).length;

    // самая длинная серия дней подряд с настроением ≤ 4
    let streak = 0, lowMoodStreak = 0;
    for (const e of filled) {
      if (isNum(e.mood) && e.mood <= 4) {
        streak++;
        if (streak > lowMoodStreak) lowMoodStreak = streak;
      } else if (isNum(e.mood) && e.mood > 4) {
        streak = 0;
      }
    }

    const buckets = [
      { label: 'меньше 6 ч', test: h => h < 6 },
      { label: '6–8 ч', test: h => h >= 6 && h <= 8 },
      { label: 'больше 8 ч', test: h => h > 8 }
    ].map(b => {
      const rows = entries.filter(e => {
        const h = sleepHoursOf(e);
        return isNum(h) && b.test(h);
      });
      return {
        label: b.label,
        n: rows.length,
        mood: U.avg(rows.map(e => e.mood).filter(isNum)),
        anxiety: U.avg(rows.map(e => e.anxiety).filter(isNum))
      };
    }).filter(b => b.n > 0);

    const meds = medsSummary(entries);
    const sideEffects = detectTerms(filled);
    attachMedLinks(filled, sideEffects, meds);

    const userQuestions = [];
    for (const e of entries) {
      for (const q of e.questions || []) {
        const t = (q || '').trim();
        if (t) userQuestions.push({ text: t, date: e.date });
      }
    }

    const goodMoments = [];
    const goodDaysSet = new Set();
    for (const e of entries) {
      const starred = new Set((e.goodStarred || []).map(s => String(s || '').trim()).filter(Boolean));
      for (const g of e.good || []) {
        const raw = typeof g === 'string' ? g : (g && g.text);
        const t = (raw || '').trim();
        if (!t) continue;
        goodMoments.push({ text: t, date: e.date, starred: starred.has(t) });
        goodDaysSet.add(e.date);
      }
    }

    const anxiety = {
      avg: U.avg(anxVals), max: anxVals.length ? Math.max(...anxVals) : null, n: anxVals.length,
      trend: (firstAnx != null && secondAnx != null) ? secondAnx - firstAnx : null
    };
    const learning = getLearning();
    const hiddenTags = learning.hiddenTags || {};
    const complaintSummary = summarizeComplaints(entries, hiddenComplaints(learning));
    const complaints = complaintSummary.list;
    const complaintNotes = complaintSummary.freeNotes;
    const tags = {
      mood: summarizeTags(entries, e => e.moodTags, hiddenTags.moodTags, e => e.moodWhy)
    };
    // свободные пояснения о настроении в дни без выбранных тем
    const moodNotes = [];
    for (const e of entries) {
      const hasTags = (e.moodTags || []).some(x => String(x || '').trim());
      const note = String(e.moodWhy || '').trim();
      if (!hasTags && note) moodNotes.push({ date: e.date, text: note });
    }

    const psychoticList = [];
    for (const e of entries) {
      const note = String(e.psychoticNote || '').trim();
      if (e.psychotic || note) {
        psychoticList.push({
          date: e.date,
          note,
          duration: String(e.psychoticDuration || '').trim(),
          night: !!e.psychoticNight
        });
      }
    }
    const psychoticDays = psychoticList.length;

    const triads = [];
    for (const e of entries) {
      const t = e.triad;
      if (!t || typeof t !== 'object') continue;
      const cbt = t.cbt && typeof t.cbt === 'object'
        ? { thought: String(t.cbt.thought || '').trim(), emotion: String(t.cbt.emotion || '').trim(), behavior: String(t.cbt.behavior || '').trim() }
        : { thought: '', emotion: '', behavior: '' };
      const act = t.act && typeof t.act === 'object'
        ? { openness: String(t.act.openness || '').trim(), awareness: String(t.act.awareness || '').trim(), action: String(t.act.action || '').trim() }
        : { openness: '', awareness: '', action: '' };
      if (cbt.thought || cbt.emotion || cbt.behavior || act.openness || act.awareness || act.action) {
        triads.push({ date: e.date, cbt, act });
      }
    }

    const diaryDays = entries.filter(e => e.diary && e.diary.trim()).length;

    // пропущенные дни внутри периода (от первой до последней записи)
    const gaps = [];
    if (filled.length >= 2) {
      const from = filled[0].date, to = filled[filled.length - 1].date;
      let d = from;
      while (d <= to) {
        if (!filled.some(e => e.date === d)) gaps.push(d);
        d = U.addDays(d, 1);
      }
    }

    const res = {
      days,
      from: U.addDays(U.todayISO(), -(days - 1)),
      to: U.todayISO(),
      entries,
      filled,
      n: filled.length,
      mood: {
        avg: U.avg(moodVals), min: moodVals.length ? Math.min(...moodVals) : null,
        max: moodVals.length ? Math.max(...moodVals) : null, n: moodVals.length,
        trend: (firstMood != null && secondMood != null) ? secondMood - firstMood : null,
        first: firstMood, second: secondMood
      },
      anxiety: {
        avg: U.avg(anxVals), max: anxVals.length ? Math.max(...anxVals) : null, n: anxVals.length,
        trend: (firstAnx != null && secondAnx != null) ? secondAnx - firstAnx : null
      },
      sleep: {
        avg: U.avg(sleepVals), median: U.median(sleepVals), n: sleepVals.length,
        quality: U.avg(qualityVals),
        awakenings: U.avg(awakeVals),
        buckets
      },
      energy: U.avg(energyVals),
      irritability: U.avg(irritVals),
      panicDays,
      psychoticDays,
      psychotic: psychoticList,
      lowMoodStreak,
      dreams: countDreams(entries),
      meds,
      sideEffects,
      goodMoments,
      goodDays: goodDaysSet.size,
      complaints,
      complaintNotes,
      tags,
      moodNotes,
      triads,
      userQuestions,
      diaryQuestions: extractDiaryQuestions(entries),
      diaryDays,
      gaps,
      corr: {
        sleepMood: U.pearson(entries.map(sleepHoursOf), entries.map(e => e.mood)),
        sleepAnxiety: U.pearson(entries.map(sleepHoursOf), entries.map(e => e.anxiety)),
        anxietyMood: U.pearson(entries.map(e => e.anxiety), entries.map(e => e.mood)),
        qualityMood: U.pearson(entries.map(e => e.sleep && e.sleep.quality), entries.map(e => e.mood))
      }
    };

    res.links = buildLinks(res);
    res.questions = buildQuestions(res);
    res.warnings = buildWarnings(res);
    return res;
  }

  /** Красные флажки: то, что требует срочного обращения к врачу, а не планового визита. */
  function buildWarnings(a) {
    const out = [];
    const has = term => a.sideEffects.some(s => s.term === term && s.count >= 1);

    if (a.psychoticDays >= 1) {
      const dates = (a.psychotic || []).map(p => U.fmtDateShort(p.date)).join(', ');
      out.push('Отмечались психотические симптомы: ' + a.psychoticDays + ' ' +
        U.plural(a.psychoticDays, 'день', 'дня', 'дней') + (dates ? ' (' + dates + ')' : '') +
        '. Это важно рассказать психиатру, не дожидаясь планового приёма.');
    }
    if (has('командные галлюцинации')) {
      out.push('Голоса отдают команды или приказы — срочно свяжись с психиатром. Если есть угроза жизни себе или другим — звони 112.');
    }
    if (has('нейролептический синдром') || has('серотониновый синдром') || has('интоксикация литием')) {
      out.push('В записях есть признаки опасной реакции на лекарства (жар, скованность, спутанность и т.п.) — нужна срочная медицинская помощь: звони 112 или в скорую.');
    }
    if (has('агранулоцитоз')) {
      out.push('Низкие лейкоциты или нейтрофилы на фоне лекарств — срочно к врачу, нужен контроль анализа крови.');
    }
    if (has('суицидальные мысли') || has('самоповреждение')) {
      out.push('В записях есть мысли о смерти или самоповреждение. Если сейчас тяжело — не оставайся один: скажи близкому или врачу; при непосредственной опасности звони 112.');
    }
    if (has('сыпь')) {
      const lam = a.meds.find(m => /ламотриджин|ламиктал|ламотридж/i.test(m.name));
      if (lam) {
        out.push('Сыпь на фоне «' + lam.name + '» — это может быть опасная кожная реакция. Срочно свяжись с врачом, не жди планового приёма.');
      }
    }
    return out;
  }

  /** «Возможные связи» — формулировки намеренно осторожные. */
  function buildLinks(a) {
    const out = [];
    const N = a.n;

    const urgent = a.sideEffects.filter(s => URGENT_TERMS.has(s.term) && s.count >= 1);
    const urgentLine = urgent.length
      ? 'В записях есть ' + urgent.map(s => '«' + s.term + '» (' + s.count + ' ' +
        U.plural(s.count, 'день', 'дня', 'дней') + ')').join(', ') +
        ' — это стоит обсудить с врачом в первую очередь, не дожидаясь конца периода.'
      : null;
    let psychoticLine = '';
    if (a.psychoticDays >= 1) {
      const dates = (a.psychotic || []).map(p => U.fmtDateShort(p.date)).join(', ');
      psychoticLine = 'Отмечались психотические симптомы: ' + a.psychoticDays + ' ' +
        U.plural(a.psychoticDays, 'день', 'дня', 'дней') + (dates ? ' (' + dates + ')' : '') +
        '. Это важно рассказать врачу.';
    }

    if (N < 3) {
      if (urgentLine) out.push(urgentLine);
      if (psychoticLine) out.push(psychoticLine);
      out.push('Пока слишком мало записей для связей — заполняй дневник хотя бы 3–5 дней, и здесь появятся наблюдения.');
      return out;
    }

    if (urgentLine) out.push(urgentLine);
    if (psychoticLine) out.push(psychoticLine);

    const c = a.corr;
    if (c.sleepMood != null && Math.abs(c.sleepMood) >= 0.35 && a.sleep.n >= 4) {
      out.push('Возможная связь: сон и настроение. ' +
        (c.sleepMood > 0 ? 'В дни с более долгим сном настроение в среднем выше' : 'В дни с более долгим сном настроение в среднем ниже') +
        ' (коэффициент ' + U.num(c.sleepMood, 2) + ').');
    }
    const b6 = a.sleep.buckets.find(b => b.label === 'меньше 6 ч');
    const b68 = a.sleep.buckets.find(b => b.label === '6–8 ч');
    if (b6 && b68 && b6.mood != null && b68.mood != null && Math.abs(b6.mood - b68.mood) >= 0.8) {
      out.push('После сна меньше 6 ч настроение в среднем ' + U.num(b6.mood) +
        '/10, а при 6–8 ч — ' + U.num(b68.mood) + '/10.');
    }

    if (c.anxietyMood != null && c.anxietyMood <= -0.35) {
      out.push('Возможная связь: чем выше тревога, тем ниже настроение (коэффициент ' + U.num(c.anxietyMood, 2) + ').');
    }

    if (a.mood.trend != null && Math.abs(a.mood.trend) >= 1) {
      out.push('Настроение ' + (a.mood.trend > 0 ? 'выросло' : 'снизилось') + ' за период: в начале ~' +
        U.num(a.mood.first) + '/10, в конце ~' + U.num(a.mood.second) + '/10.');
    }
    if (a.anxiety.trend != null && Math.abs(a.anxiety.trend) >= 1.5) {
      out.push('Тревога ' + (a.anxiety.trend > 0 ? 'усилилась' : 'уменьшилась') + ' за период: с ~' +
        U.num(a.anxiety.avg != null ? a.anxiety.avg + a.anxiety.trend / 2 : null) + ' до ~' +
        U.num(a.anxiety.avg != null ? a.anxiety.avg - a.anxiety.trend / 2 : null) + '/10.');
    }

    if (a.lowMoodStreak >= 3) {
      out.push('Было ' + a.lowMoodStreak + ' ' + U.plural(a.lowMoodStreak, 'день', 'дня', 'дней') +
        ' подряд с настроением 4/10 или ниже — это стоит показать врачу.');
    }

    if (a.sleep.avg != null && a.sleep.avg < 6.5) {
      out.push('Сон в среднем ' + U.num(a.sleep.avg) + ' ч — меньше 7. Это часто влияет и на настроение, и на тревогу.');
    }
    if (a.sleep.awakenings != null && a.sleep.awakenings >= 1.5) {
      out.push('В среднем ' + U.num(a.sleep.awakenings) + ' пробуждения за ночь — сон прерывистый.');
    }

    // лекарства: настроение в дни приёма и без
    for (const m of a.meds) {
      if (m.days < 4) continue;
      const key = m.name.toLowerCase();
      const on = a.entries.filter(e => (e.meds || []).some(x => (x.name || '').trim().toLowerCase() === key));
      const off = a.entries.filter(e => !(e.meds || []).some(x => (x.name || '').trim().toLowerCase() === key));
      const onMood = U.avg(on.map(e => e.mood).filter(isNum));
      const offMood = U.avg(off.map(e => e.mood).filter(isNum));
      if (onMood != null && offMood != null && Math.abs(onMood - offMood) >= 1) {
        out.push('В дни приёма «' + m.name + '» настроение в среднем ' + U.num(onMood) + '/10 против ' +
          U.num(offMood) + '/10 в остальные дни. Это не доказывает причину — обсуди с врачом.');
      }
    }

    // побочки и лекарства
    const top = a.sideEffects[0];
    if (top && top.count >= 3) {
      if (top.medLink) {
        const ml = top.medLink;
        out.push('«' + top.term + '» ' + (ml.onWith === ml.totalOn ? 'отмечалось в каждый день приёма' : 'чаще встречается в дни приёма') +
          ' «' + ml.med + '»: ' + ml.onWith + ' из ' + ml.totalOn + ' дней' +
          (ml.offWith === 0 ? ', а без него — ни разу' : ' против ' + ml.offWith + ' из ' + ml.totalOff + ' без него') +
          '. Возможная связь — обсуди с врачом.');
      } else {
        out.push('Чаще всего в записях встречается «' + top.term + '» (' + top.count + ' ' +
          U.plural(top.count, 'день', 'дня', 'дней') + '). Отрицаний в тексте: ' + (top.negated || 0) + '.');
      }
    }
    // остальные термины с предполагаемой связью с лекарством
    for (const s of a.sideEffects.slice(1)) {
      if (!s.medLink || s.count < 2) continue;
      const ml = s.medLink;
      out.push('«' + s.term + '» встречается в дни приёма «' + ml.med + '»: ' + ml.onWith + ' из ' + ml.totalOn +
        ' дней против ' + ml.offWith + ' из ' + ml.totalOff + ' без него.');
    }

    if (a.dreams.nightmares >= 2) {
      out.push('Тревожные сны отмечены ' + a.dreams.nightmares + ' ' +
        U.plural(a.dreams.nightmares, 'раз', 'раза', 'раз') + ' — стоит упомянуть на приёме.');
    }

    if (a.panicDays >= 2) {
      const panicSleep = U.avg(a.entries.filter(e => e.panic).map(sleepHoursOf).filter(isNum));
      if (panicSleep != null && a.sleep.avg != null && panicSleep < a.sleep.avg - 0.5) {
        out.push('В дни с паническими эпизодами сон был короче обычного (' + U.num(panicSleep) + ' ч против ' + U.num(a.sleep.avg) + ' ч).');
      } else {
        out.push('Панические эпизоды отмечены в ' + a.panicDays + ' ' + U.plural(a.panicDays, 'день', 'дня', 'дней') + '.');
      }
    }

    if (a.goodDays >= 1) {
      const goodDates = new Set(a.goodMoments.map(g => g.date));
      const withGood = U.avg(a.filled.filter(e => goodDates.has(e.date)).map(e => e.mood).filter(isNum));
      const withoutGood = U.avg(a.filled.filter(e => !goodDates.has(e.date)).map(e => e.mood).filter(isNum));
      if (withGood != null && withoutGood != null && Math.abs(withGood - withoutGood) >= 0.8) {
        out.push('В дни с хорошими моментами настроение в среднем ' + U.num(withGood) + '/10, а в дни без них — ' +
          U.num(withoutGood) + '/10. Это может быть связано с тем, что в плохие дни труднее замечать хорошее, и наоборот.');
      }
    }

    if (a.diaryDays >= 2 && a.goodMoments.length === 0) {
      out.push('В дневнике есть записи, но ни одного хорошего момента. Даже мелочи («вышел на улицу», «вкусный чай») помогают врачу увидеть динамику.');
    }

    if (a.gaps.length >= 3) {
      out.push('Пропущено ' + a.gaps.length + ' ' + U.plural(a.gaps.length, 'день', 'дня', 'дней') + ' внутри периода — картина может быть неполной.');
    }

    return out;
  }

  /** Вопросы к врачу: твои собственные + сгенерированные из данных. */
  function buildQuestions(a) {
    const out = [];
    const seen = new Set();
    const hidden = new Set(getLearning().hiddenQuestions.map(q => q.key));
    const push = (text, auto, urgent) => {
      const key = text.toLowerCase().replace(/[^а-яёa-z0-9]/gi, '');
      if (seen.has(key)) return;
      if (auto && !urgent && hidden.has(key)) return;
      seen.add(key);
      const q = { text, auto: !!auto };
      if (urgent) q.urgent = true;
      out.push(q);
    };

    // сначала свои вопросы — они важнее
    for (const q of a.userQuestions) push(q.text, false);

    // важные симптомы — даже при одном упоминании
    const urgent = a.sideEffects.filter(s => URGENT_TERMS.has(s.term) && s.count >= 1);
    for (const s of urgent) {
      const days = s.count + ' ' + U.plural(s.count, 'день', 'дня', 'дней');
      if (s.term === 'галлюцинации') {
        push('Появились галлюцинации (' + days + '). Это может быть связано с состоянием, лекарствами или их сочетанием? Что делать, если это повторится?', true, true);
      } else if (s.term === 'параноидные мысли') {
        push('Появляются подозрительность или ощущение слежки (' + days + '). Это часть состояния или побочный эффект лечения?', true, true);
      } else if (s.term === 'самоповреждение') {
        push('Были эпизоды самоповреждения (' + days + '). Как действовать в такие моменты и что помогает снизить риск?', true, true);
      } else if (s.term === 'суицидальные мысли') {
        push('Появлялись мысли о смерти или причинении себе вреда (' + days + '). Обсудить план действий при ухудшении.', true, true);
      } else if (s.term === 'командные галлюцинации') {
        push('Голоса отдают приказы или команды (' + days + '). Это требует срочной консультации психиатра — что делать прямо сейчас?', true, true);
      } else if (s.term === 'нейролептический синдром') {
        push('Есть признаки нейролептического синдрома (мышечная скованность, жар — ' + days + '). Это может быть неотложное состояние — что делать?', true, true);
      } else if (s.term === 'серотониновый синдром') {
        push('Есть признаки серотонинового синдрома (тремор, жар, подёргивания — ' + days + '). Это может быть неотложное состояние — что делать?', true, true);
      } else if (s.term === 'интоксикация литием') {
        push('Есть признаки интоксикации литием (' + days + '). Это требует срочной проверки уровня лития в крови — что делать?', true, true);
      } else if (s.term === 'агранулоцитоз') {
        push('Низкие лейкоциты/нейтрофилы (' + days + '). Нужен срочный контроль анализа крови — что делать?', true, true);
      }
    }

    // сыпь на фоне ламотриджина — потенциально опасная реакция
    if (a.sideEffects.some(s => s.term === 'сыпь' && s.count >= 1)) {
      const lam = a.meds.find(m => /ламотриджин|ламиктал|ламотридж/i.test(m.name));
      if (lam) {
        push('Сыпь на фоне «' + lam.name + '». Это может быть опасная кожная реакция — что делать и нужно ли срочно менять лечение?', true, true);
      }
    }

    // психотические симптомы из «Дополнительно» — важно обсудить с врачом
    if (a.psychoticDays >= 1) {
      const dates = (a.psychotic || []).map(p => U.fmtDateShort(p.date)).join(', ');
      push('Отмечались психотические симптомы: ' + a.psychoticDays + ' ' +
        U.plural(a.psychoticDays, 'день', 'дня', 'дней') + (dates ? ' (' + dates + ')' : '') +
        '. Нужно ли менять лечение и что делать, если это повторится?', true, true);
    }

    if (a.n < 3) {
      push('Заполнено мало дней — для выводов стоит вести дневник регулярнее.', true);
      return out;
    }

    if (a.mood.avg != null && a.mood.avg <= 4.5) {
      push('Настроение в среднем ' + U.num(a.mood.avg) + '/10 за ' + a.n + ' ' +
        U.plural(a.n, 'день', 'дня', 'дней') + '. Это ожидаемо на текущей схеме или стоит что-то менять?', true);
    }
    if (a.lowMoodStreak >= 3) {
      push('Настроение было 4/10 или ниже ' + a.lowMoodStreak + ' ' + U.plural(a.lowMoodStreak, 'день', 'дня', 'дней') +
        ' подряд. Это нормально для текущего лечения или повод для коррекции?', true);
    }
    if (a.mood.trend != null && a.mood.trend <= -1) {
      push('Настроение снижается: в начале периода ~' + U.num(a.mood.first) + '/10, к концу ~' + U.num(a.mood.second) +
        '/10. С чем это может быть связано?', true);
    }
    if (a.anxiety.avg != null && a.anxiety.avg >= 6) {
      push('Тревога в среднем ' + U.num(a.anxiety.avg) + '/10 (максимум ' + U.num(a.anxiety.max, 0) +
        '). Что можно добавить помимо текущей терапии?', true);
    }
    if (a.sleep.avg != null && a.sleep.avg < 6.5) {
      push('Сон в среднем ' + U.num(a.sleep.avg) + ' ч' +
        (a.sleep.awakenings != null ? ', ' + U.num(a.sleep.awakenings) + ' пробуждения за ночь' : '') +
        '. Это часть состояния или побочный эффект?', true);
    }

    const se = a.sideEffects.filter(s => s.count >= 2 && !URGENT_TERMS.has(s.term)).slice(0, 3);
    for (const s of se) {
      if (s.medLink) {
        const ml = s.medLink;
        push('Замечаю «' + s.term + '» в дни приёма «' + ml.med + '» (' + ml.onWith + ' из ' + ml.totalOn +
          ' дней' + (ml.offWith === 0 ? ', без него — ни разу' : ', без него — ' + ml.offWith + ' из ' + ml.totalOff) +
          '). Может ли это быть побочным эффектом?', true);
      } else {
        push('Замечаю «' + s.term + '» (' + s.count + ' ' + U.plural(s.count, 'день', 'дня', 'дней') + ').' +
          ' С чем это может быть связано?', true);
      }
    }

    if (a.meds.length) {
      const m = a.meds[0];
      if (m.days < a.n - 2) {
        push('Принимаю «' + m.name + '» не каждый день (' + m.days + ' из ' + a.n + '). Как правильно поступать при пропуске?', true);
      }
      const eff = m.effects || {};
      if ((eff['побочка'] || 0) >= 2) {
        push('После «' + m.name + '» ' + eff['побочка'] + ' ' + U.plural(eff['побочка'], 'раз', 'раза', 'раз') +
          ' отмечал побочные эффекты. Нужно ли менять дозу или время приёма?', true);
      }
    }

    if (a.panicDays >= 1) {
      push('Панические эпизоды: ' + a.panicDays + ' ' + U.plural(a.panicDays, 'день', 'дня', 'дней') +
        ' за период. Что делать в момент приступа?', true);
    }
    if (a.dreams.nightmares >= 2) {
      push('Часто снятся тревожные сны (' + a.dreams.nightmares + ' ' +
        U.plural(a.dreams.nightmares, 'раз', 'раза', 'раз') + '). Может ли это быть связано с лекарствами?', true);
    }
    if (a.irritability != null && a.irritability >= 6) {
      push('Раздражительность в среднем ' + U.num(a.irritability) + '/10. Это может быть частью состояния или побочкой?', true);
    }
    if (a.sleep.quality != null && a.sleep.quality <= 2.5) {
      push('Качество сна в среднем ' + U.num(a.sleep.quality) + '/5. Что можно сделать, чтобы сон стал глубже?', true);
    }

    return out;
  }

  /* ---------- подсказки: новые повторяющиеся слова из дневника ---------- */

  const STOPWORDS = new Set(('и в во не что он на я с со как а то все она так его но да ты к у же вы за бы по только ее мне было вот от меня еще нет о из ему теперь когда даже ну вдруг ли если уже или ни быть был него до вас нибудь опять уж вам ведь там потом себя ничего ей может они тут где есть надо ней для мы те их чем была сам чтоб без будто чего раз тоже себе под будет ж тогда кто этот того потому этого какой совсем ним здесь эту всех ним про всего них какая много разве сказал три моя впрочем хорошо свою этой перед иногда лучше чуть том нельзя такой им более всегда конечно всю между это очень тоже день дня дней ночь ночью утром вечером днем сегодня вчера завтра сейчас теперь просто вообще немного сильно слегка почти совсем совершенно абсолютно наверное возможно вроде типа кстати например затем сначала наконец снова часто иногда редко никогда много мало хорошо плохо нормально обычно кажется может буду будет будут могу можешь мог могла могли хочу хочет хочется знаю думаю понимаю чувствую себя себе собой работа работу работе дела дело время жизнь люди человек домой дома утро вечер час минута минут который которая которые которого которой которых только даже если чтобы потому поэтому или либо также тоже лишь ведь же бы ли нет да ну вот этот эта эти тот та те то весь вся всего всей всех всем всеми свой своя свои своего своей своих был была были было быть есть').split(/\s+/).filter(Boolean));

  function questionKey(text) {
    return String(text || '').toLowerCase().replace(/[^а-яёa-z0-9]/gi, '');
  }

  /**
   * Ищет в текстах дневника слова, которых ещё нет в словаре, но которые
   * повторяются в разные дни. Пользователь сам решает: следить за словом или скрыть.
   */
  function suggestWords(entries) {
    const l = getLearning();
    const dismissed = new Set(l.dismissedWords.map(w => norm(w).trim()).filter(Boolean));
    const dismissedStems = new Set(Array.from(dismissed).map(w => stem(w)));
    const termDefs = buildTermDefs();
    const aliasStems = [];
    const aliasShort = new Set();
    for (const def of termDefs) {
      for (const alias of def.aliases) {
        for (const at of alias) {
          if (at.length <= 3) aliasShort.add(at);
          else {
            const st = stem(at);
            if (st.length >= 3) aliasStems.push(st);
          }
        }
      }
    }
    const tagStems = new Set();
    [D.data.moodTags, D.data.complaintTags, D.data.appetites].forEach(list => {
      (list || []).forEach(x => tokenize(x).forEach(t => {
        if (t.length >= 4) tagStems.add(stem(t));
      }));
    });
    ['moodTags', 'complaints'].forEach(g => {
      ((l.customTags && l.customTags[g]) || []).forEach(x => tokenize(x).forEach(t => {
        if (t.length >= 4) tagStems.add(stem(t));
      }));
    });

    const map = new Map(); // stem -> { forms: Map, dates: Set }
    for (const e of entries) {
      const text = entryText(e);
      if (!text) continue;
      const seenInEntry = new Set();
      for (const tok of tokenize(text)) {
        if (tok.length < 4 || !/^[а-я]+$/.test(tok)) continue;
        if (STOPWORDS.has(tok)) continue;
        const st = stem(tok);
        if (st.length < 4 || STOPWORDS.has(st)) continue;
        if (dismissedStems.has(st) || dismissed.has(tok)) continue;
        if (tagStems.has(st)) continue;
        if (aliasShort.has(tok)) continue;
        if (aliasStems.some(s => tok.startsWith(s) || st === s)) continue;
        if (!map.has(st)) map.set(st, { forms: new Map(), dates: new Set() });
        const rec = map.get(st);
        rec.forms.set(tok, (rec.forms.get(tok) || 0) + 1);
        if (!seenInEntry.has(st)) { seenInEntry.add(st); rec.dates.add(e.date); }
      }
    }

    return Array.from(map.values()).map(r => {
      let bestWord = '', bestCount = 0;
      r.forms.forEach((c, w) => {
        if (c > bestCount || (c === bestCount && w.length < bestWord.length)) { bestCount = c; bestWord = w; }
      });
      return { word: bestWord, days: r.dates.size };
    }).filter(r => r.days >= 2)
      .sort((a, b) => b.days - a.days || a.word.localeCompare(b.word))
      .slice(0, 8);
  }

  D.analyze = {
    period, hasContent, detectTerms, entryText, extractDiaryQuestions,
    suggestWords, buildTermDefs, questionKey, sleepHoursOf
  };
})();
