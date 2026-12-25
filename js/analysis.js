/* Локальный анализ записей: тренды, возможные связи, авто-вопросы врачу.
   Это алгоритм-правила: словарь терминов + учёт отрицаний + статистика.
   Никакого ИИ и никакой отправки данных — всё считается на устройстве. */
(function () {
  'use strict';
  const D = (window.D = window.D || {});
  const U = D.util;

  const isNum = v => typeof v === 'number' && isFinite(v);
  const norm = s => String(s || '').toLowerCase().replace(/ё/g, 'е');

  // Пороги, чтобы не делать выводов по 2–4 случайным дням.
  const MIN_STAT_DAYS = 8;    // минимум дней с оценками для сравнений, связей и коэффициентов
  const MIN_HALF_DAYS = 3;    // минимум записей в каждой половине периода для тренда
  const MIN_GROUP_DAYS = 3;   // минимум дней в каждой сравниваемой группе
  const MAX_AUTO_QUESTIONS = 7; // максимум авто-вопросов врачу (без срочных и своих)

  /** «20 дек» — короткая дата для оснований вывода. */
  function dayLabel(iso) {
    return U.fmtDateShort(iso).replace(/^[^,]*, /, '');
  }

  /** До `limit` дат по возрастанию: «12, 14, 20 дек». */
  function dayList(dates, limit) {
    const uniq = Array.from(new Set((dates || []).filter(Boolean))).sort();
    const max = limit || 4;
    const shown = uniq.slice(0, max).map(dayLabel);
    return shown.join(', ') + (uniq.length > max ? ' и ещё ' + (uniq.length - max) : '');
  }

  /** Короткая цитата для пояснения вывода. */
  function snip(text, n) {
    const t = String(text || '').replace(/\s+/g, ' ').trim();
    const max = n || 60;
    return t.length > max ? t.slice(0, max - 1) + '…' : t;
  }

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
  const NEG_BRIDGE = new Set(['было', 'бывает', 'бывают', 'бывало', 'был', 'была', 'были',
    'ощущал', 'ощущаю', 'ощущала', 'ощущалось', 'чувствовал', 'чувствую', 'чувствовала', 'чувствовалось',
    'замечал', 'замечаю', 'замечала', 'отмечал', 'отмечаю', 'отмечала', 'наблюдал', 'наблюдаю',
    'беспокоит', 'беспокоило', 'тревожит', 'тревожило', 'мучает', 'мучило',
    'испытывал', 'испытываю', 'испытывала', 'проявляется', 'проявлялось', 'мешает', 'мешало',
    'признаков', 'признака', 'признаки', 'симптомов', 'симптома', 'симптомы',
    'жалоб', 'жалобы', 'проявлений', 'проявления', 'ощущения', 'ощущений']);
  const NEG_AFTER_DIRECT = new Set(['нет', 'отсутствует', 'отсутствовал', 'отсутствовала',
    'отсутствовало', 'отсутствуют', 'отсутствовали']);
  const NEG_AFTER_VERB = new Set(['беспокоит', 'беспокоило', 'беспокоила', 'беспокоят', 'беспокоили',
    'тревожит', 'тревожило', 'тревожила', 'тревожат', 'тревожили',
    'было', 'были', 'бывает', 'бывало', 'ощущается', 'ощущалось', 'чувствуется', 'чувствовалось',
    'проявляется', 'проявлялось', 'проявлялась', 'проявлялись',
    'мешает', 'мешало', 'мешала', 'мешали', 'мучает', 'мучило', 'мучила', 'мучают', 'мучили',
    'наблюдается', 'наблюдалось', 'наблюдалась', 'наблюдались',
    'отмечается', 'отмечалось', 'отмечалась', 'отмечались',
    'возникает', 'возникало', 'возникала', 'возникали',
    'появляется', 'появлялось', 'появлялась', 'появлялись',
    'случается', 'случалось', 'случалась', 'случались',
    'повторяется', 'повторялось', 'повторялась', 'повторялись',
    'возвращается', 'возвращалось', 'возвращалась', 'возвращались',
    'ощущаю', 'чувствую', 'испытываю', 'замечаю', 'отмечаю', 'наблюдаю', 'вижу',
    'выявлено', 'выявлена', 'обнаружено', 'обнаружена']);
  const RESOLVED_AFTER = new Set(['прошла', 'прошло', 'прошел', 'прошли', 'исчезла', 'исчезло',
    'ушла', 'ушло', 'отступила', 'отступило', 'проходят', 'проходит']);
  // Смягчители: «не очень тошнит» — это НЕ отрицание, а ослабленное утверждение
  const SOFTENERS = new Set(['очень', 'особо', 'слишком', 'так', 'абсолютно']);
  // Двойное отрицание = есть: «без тошноты не обходится», «не могу не тошнить»
  const DOUBLE_NEG_AFTER = new Set(['обходится', 'обходилось', 'обошлось', 'обошлись', 'обойтись',
    'проходит', 'проходило', 'проходили']);
  const DOUBLE_NEG_MODAL = new Set(['могу', 'может', 'мог', 'могла', 'могли', 'хочу', 'хочет', 'хотим',
    'буду', 'будет', 'стану', 'умею']);
  // Служебные слова, которые могут стоять между отрицанием и симптомом
  const NEG_FILLER = new Set(['у', 'меня', 'тебя', 'его', 'ее', 'нас', 'вас', 'них', 'с', 'со', 'во', 'в',
    'на', 'утром', 'днем', 'вечером', 'ночью', 'дома', 'на', 'этом', 'неделе', 'сегодня', 'вчера', 'давно',
    'какой', 'каких', 'какой-либо', 'либо', 'такой', 'таковой', 'вообще', 'совсем', 'сейчас']);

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

  /* ---------- настроение: темы, направления и пояснения к ним ---------- */

  const MOOD_DIRS = ['better', 'worse', 'mixed'];

  /** Пояснение и направление влияния конкретной темы за день (v25). */
  function moodEffectOf(e, label) {
    const fx = e && e.moodEffects && typeof e.moodEffects === 'object' && !Array.isArray(e.moodEffects) ? e.moodEffects : null;
    if (!fx) return null;
    const key = norm(label).trim();
    for (const k of Object.keys(fx)) {
      if (norm(k).trim() !== key) continue;
      const v = fx[k];
      if (!v || typeof v !== 'object') continue;
      const dir = MOOD_DIRS.includes(v.dir) ? v.dir : '';
      const text = String(v.text || '').trim();
      if (dir || text) return { dir, text };
    }
    return null;
  }

  /** Есть ли в записи новые пояснения к темам настроения (иначе — старая запись). */
  function hasMoodEffects(e) {
    const fx = e && e.moodEffects;
    if (!fx || typeof fx !== 'object' || Array.isArray(fx)) return false;
    for (const k of Object.keys(fx)) {
      const v = fx[k];
      if (!v || typeof v !== 'object') continue;
      if (MOOD_DIRS.includes(v.dir) || String(v.text || '').trim()) return true;
    }
    return false;
  }

  /**
   * Сводка по темам настроения: сколько дней встречалась тема, как она влияла
   * (счётчики направлений) и какие пояснения к ней писали.
   * Старые записи без moodEffects: общий текст moodWhy привязывается к темам, как раньше.
   */
  function summarizeMoodTags(entries, hiddenList) {
    const hidden = new Set(Array.isArray(hiddenList) ? hiddenList.map(x => norm(x).trim()).filter(Boolean) : []);
    const map = new Map();
    for (const e of entries) {
      const seen = new Set();
      const fxUsed = hasMoodEffects(e);
      for (const raw of (e.moodTags || [])) {
        const label = String(raw || '').trim();
        const key = norm(label).trim();
        if (!key || hidden.has(key) || seen.has(key)) continue;
        seen.add(key);
        if (!map.has(key)) map.set(key, { label, days: 0, dates: [], notes: [], dirs: { better: 0, worse: 0, mixed: 0 } });
        const rec = map.get(key);
        rec.days++;
        rec.dates.push(e.date);
        const fx = moodEffectOf(e, label);
        let note = '';
        if (fx) {
          note = fx.text;
          if (fx.dir) rec.dirs[fx.dir]++;
        } else if (!fxUsed) {
          note = String(e.moodWhy || '').trim();
        }
        if (note && !rec.notes.some(n => norm(n) === norm(note))) rec.notes.push(note);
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
      // «Тошнота? Нет, не тошнит» — вопрос-эхо с отрицанием считаем отрицанием
      .replace(/\s*\?\s*(?:да\s+)?(?:нет|неа|не)(?=\s|$|[.,!?;:—–-])/g, ' не было')
      // «Тошнота прошла, но не полностью» — не разрываем, чтобы увидеть остаток
      .replace(/(прошл[а-я]*|проход[а-я]*|исчезл[а-я]*|отступил[а-я]*)\s*,\s*(?:но\s+|а\s+)?(?=не\s+(?:полностью|до\s+конца|совсем|сильно)|частично(?:\s|$))/g, '$1 ')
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

  /** Отрицание или «прошло» после симптома: окно до 6 слов («тошноты утром не было»). */
  function negatedAfter(tokens, end) {
    for (let d = 1; d <= 6; d++) {
      const t = tokens[end + d];
      if (!t) break;
      if (NEG_AFTER_DIRECT.has(t)) return true;
      if (RESOLVED_AFTER.has(t)) {
        const prev = tokens[end + d - 1];
        // «не прошла», «почти прошла» = всё ещё есть, не считаем отрицанием
        if (prev === 'не' || prev === 'почти' || prev === 'едва') return false;
        const a = tokens[end + d + 1], b = tokens[end + d + 2], c = tokens[end + d + 3];
        // «прошла не полностью / не до конца / частично» — симптом ещё остался
        if (a === 'частично' || a === 'наполовину') return false;
        if (a === 'не' && (b === 'полностью' || b === 'совсем' || b === 'сильно' ||
            (b === 'до' && c === 'конца'))) return false;
        return true;
      }
      if (t === 'не') {
        const next = tokens[end + d + 1];
        if (!next || SOFTENERS.has(next)) continue;
        if (NEG_AFTER_VERB.has(next) || NEG_AFTER_DIRECT.has(next)) return true;
      }
    }
    return false;
  }

  /** Отрицание до симптома: «не тошнит», «не было тошноты», «не было тошноты и головной боли». */
  function negatedBefore(tokens, start) {
    const b1 = tokens[start - 1], b2 = tokens[start - 2], b3 = tokens[start - 3], b4 = tokens[start - 4];
    if (b1 && NEG_BEFORE.has(b1)) {
      // «не очень тошнит» — смягчение, не отрицание
      if (b1 === 'не' && b2 && SOFTENERS.has(b2)) return false;
      // «не могу не тошнить» — двойное отрицание = тошнит
      if (b1 === 'не' && b2 && DOUBLE_NEG_MODAL.has(b2) && b3 === 'не') return false;
      // «не без тошноты» — тошнота всё-таки есть
      if (b1 === 'без' && b2 === 'не') return false;
      return true;
    }
    if (b2 && b1 && NEG_BEFORE.has(b2) && NEG_BRIDGE.has(b1)) return true;
    // «не было тошноты и головной боли» / «не было у меня тошноты»
    for (let d = 1; d <= 6; d++) {
      const at = tokens[start - d];
      if (!at) break;
      if (!NEG_BEFORE.has(at)) continue;
      let content = 0, ok = true;
      for (let k = start - d + 1; k < start; k++) {
        const mid = tokens[k];
        if (NEG_BRIDGE.has(mid) || NEG_FILLER.has(mid) || mid === 'и' || mid === 'или') continue;
        // один предмет/признак перед союзом: «тошноты и головной боли»
        if (mid && (mid === 'и' || mid === 'или')) continue;
        content++;
        if (content > 1) { ok = false; break; }
      }
      // один «лишний» предмет допускаем только при наличии союза между отрицанием и симптомом
      const between = tokens.slice(start - d + 1, start);
      if (ok && content === 1 && !between.includes('и') && !between.includes('или')) ok = false;
      if (ok) return true;
    }
    return false;
  }

  /** Проверяем отрицание: «не тошнит», «нет тошноты», «тошноты утром не было», «тошнота прошла», двойное отрицание. */
  function negatedAt(tokens, start, end) {
    if (negatedBefore(tokens, start)) {
      // «без тошноты не обходится» / «без тошноты не проходит» — тошнота есть
      for (let d = 1; d <= 3; d++) {
        if (tokens[end + d] === 'не' && DOUBLE_NEG_AFTER.has(tokens[end + d + 1])) return false;
      }
      return true;
    }
    return negatedAfter(tokens, end);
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
    const moodFx = e.moodEffects && typeof e.moodEffects === 'object' && !Array.isArray(e.moodEffects)
      ? Object.keys(e.moodEffects).map(k => {
          const v = e.moodEffects[k] || {};
          return [k, v.text].filter(Boolean).join(' ');
        }).join('\n')
      : '';
    return [e.moodWhy, e.anxietyWhy, e.anxietyThoughts, e.anxietyHelp, e.panicNote, e.psychoticNote, e.diary,
      entryComplaints(e).join(' '), compDetails, symDetails, moodFx]
      .filter(Boolean).join('\n');
  }

  function hasContent(e) {
    if (!e) return false;
    if (isNum(e.mood) || isNum(e.anxiety) || isNum(e.energy) || isNum(e.irritability)) return true;
    if ((e.moodTags || []).some(Boolean)) return true;
    if (hasMoodEffects(e)) return true;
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
    if (e.urges && Object.keys(e.urges).some(k => isNum(e.urges[k]))) return true;
    if (e.emotions && Object.keys(e.emotions).some(k => isNum(e.emotions[k]))) return true;
    if (e.urgeActs && Object.keys(e.urgeActs).some(k => e.urgeActs[k])) return true;
    if ((e.skillsUsed || []).some(x => String(x || '').trim())) return true;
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
    const cp = e.choicePoint;
    if (cp && typeof cp === 'object') {
      if (Array.isArray(cp.hooks) && cp.hooks.some(x => String(x || '').trim())) return true;
      for (const k of ['thoughts', 'feelings', 'strategies', 'works', 'fearPast',
        'values', 'actions', 'goals', 'skills', 'problem', 'context']) {
        if (String(cp[k] || '').trim()) return true;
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

  /** Переносный смысл: «тошнит от одной мысли о работе» — не симптом, а образ. */
  function isFigurativeMention(tokens, term, start, end) {
    const from = Math.max(0, start - 2), to = Math.min(tokens.length, end + 7);
    const s = ' ' + tokens.slice(from, to).join(' ') + ' ';
    if (term === 'тошнота' || term === 'тошнота утром' || term === 'рвота') {
      if (/ (?:тошнит|тошнило|подташнивает|подташнивало|мутит|мутило) от (?:одной |самой )?(?:мысли(?: о)?|воспоминаний|разговоров|общения|него|нее|них|этого|этого всего|всего этого)(?: |$)/.test(s)) return true;
    }
    if (term === 'сердцебиение' || term === 'тахикардия') {
      if (/ (?:сердце|сердчишко) (?:замирает|замирало|замерло|прыгает|прыгало|выпрыгивает|выпрыгивало) от (?:счастья|радости|восторга|восхищения|предвкушения|красоты|любви|удовольствия)(?: |$)/.test(s)) return true;
    }
    if (term === 'головокружение') {
      if (/ (?:голова|голову) (?:идет |пошла )?кругом от (?:забот|дел|впечатлений|новостей|выбора|цены|работы|учебы|суеты|покупок|всего|него|нее|них|этого)(?: |$)/.test(s)) return true;
    }
    return false;
  }

  /**
   * Пересекающиеся симптомы: один день считается один раз.
   * В каждой группе сначала идут более точные термины, потом общие:
   * «утром тошнит» → «тошнота утром», а не ещё и «тошнота»; «тревожные мысли» → не «тревога».
   */
  const TERM_OVERLAP_GROUPS = [
    [['тошнота утром', 'рвота'], ['тошнота']],
    [['головокружение при вставании'], ['головокружение']],
    [['тревожные мысли', 'кошмарные сны'], ['тревога']],
    [['апатия'], ['ангедония', 'потеря интереса']],
    [['мышечная слабость'], ['бессилие']],
    [['внутренняя дрожь', 'серотониновый синдром'], ['тремор']],
    [['тахикардия'], ['сердцебиение']],
    [['нейролептический синдром', 'серотониновый синдром'], ['лихорадка']],
    [['отёки на лице', 'отёки на ногах'], ['отёк']],
    [['приступы гнева'], ['агрессивность']],
    [['акатизия'], ['беспокойство']],
    [['пожелтение глаз'], ['пожелтение кожи']]
  ];

  /** Поиск упоминаний терминов с учётом отрицаний. Считаем дни, а не вхождения. */
  function detectTerms(entries) {
    const found = new Map(); // term -> {term, count, dates, negated}
    const termDefs = buildTermDefs();
    const add = (term, positive) => {
      if (!found.has(term)) found.set(term, { term, count: 0, dates: [], negated: 0 });
      return found.get(term);
    };
    for (const e of entries) {
      const text = entryText(e);
      if (!text) continue;
      // сны не считаем симптомами (и отдельным полем, и если написал «снился сон про…» в дневнике)
      const clauses = clauseTokens(text).filter(tokens => !isDreamClause(tokens));
      if (!clauses.length) continue;
      const matched = new Map(); // term -> { positive, negated }
      for (const def of termDefs) {
        let positive = false, negated = false;
        for (const tokens of clauses) {
          for (const alias of def.aliases) {
            const start = findAlias(tokens, alias);
            if (start < 0) continue;
            const end = start + alias.length - 1;
            if (isFigurativeMention(tokens, def.term, start, end)) continue;
            if (negatedAt(tokens, start, end)) negated = true;
            else positive = true;
            break;
          }
          if (positive) break;
        }
        if (positive || negated) matched.set(def.term, { positive, negated });
      }
      // если в этот день есть более точный термин, общий в этот день не считаем
      const suppressed = new Set();
      for (const tiers of TERM_OVERLAP_GROUPS) {
        let higherMatched = false;
        for (const tier of tiers) {
          if (higherMatched) {
            for (const t of tier) if (matched.has(t)) suppressed.add(t);
          } else if (tier.some(t => {
            const m = matched.get(t);
            return m && m.positive;
          })) {
            higherMatched = true;
          }
        }
      }
      matched.forEach((m, term) => {
        if (suppressed.has(term)) return;
        if (m.positive) {
          const rec = add(term, true);
          rec.count++;
          rec.dates.push(e.date);
        } else if (m.negated) {
          add(term, false).negated++;
        }
      });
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
          map.set(key, { name, days: 0, doses: new Set(), effects: {}, dates: [], dayDose: new Map() });
        }
        const rec = map.get(key);
        if (!seen.has(key)) { rec.days++; seen.add(key); }
        rec.dates.push(e.date);
        const dose = m.dose ? String(m.dose).trim() : '';
        if (dose) {
          rec.doses.add(dose);
          if (!rec.dayDose.has(e.date) || !rec.dayDose.get(e.date)) rec.dayDose.set(e.date, dose);
        }
        if (m.effect) rec.effects[m.effect] = (rec.effects[m.effect] || 0) + 1;
      }
    }
    return Array.from(map.values())
      .map(r => ({
        name: r.name,
        days: r.days,
        doses: Array.from(r.doses),
        effects: r.effects,
        dates: r.dates,
        dayDose: Array.from(r.dayDose.entries()).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
      }))
      .sort((a, b) => b.days - a.days);
  }

  /** Изменения дозы по дням: [{ date, from, to }] — только когда доза реально сменилась. */
  function doseChangesOf(dayDose) {
    const out = [];
    let prev = null;
    for (const [date, dose] of dayDose || []) {
      if (!dose) continue;
      if (prev && prev.dose !== dose) out.push({ date, from: prev.dose, to: dose });
      prev = { date, dose };
    }
    return out.slice(-4);
  }

  /** Среднее настроение в окне [from, to] и число дней с оценкой. */
  function moodWindow(entries, from, to) {
    const vals = entries.filter(e => e.date >= from && e.date <= to && isNum(e.mood)).map(e => e.mood);
    return { n: vals.length, avg: vals.length >= 3 ? U.avg(vals) : null };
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
    const fromDate = U.addDays(U.todayISO(), -(days - 1));
    const toDate = U.todayISO();
    const visits = (D.store.visits ? D.store.visits() : [])
      .filter(v => v.date >= fromDate && v.date <= toDate);
    const chains = (D.store.chains ? D.store.chains() : [])
      .filter(c => c.date >= fromDate && c.date <= toDate);

    // эмоции и порывы 0–5: сводка по дням
    const emotionsSummary = {};
    (D.data.emotions || []).forEach(def => {
      const vals = entries.map(e => e.emotions && e.emotions[def.key]).filter(isNum);
      const days = [];
      entries.forEach(e => {
        const v = e.emotions && e.emotions[def.key];
        if (isNum(v) && v > 0) days.push(e.date);
      });
      emotionsSummary[def.key] = {
        key: def.key, label: def.label,
        n: vals.length, avg: U.avg(vals), max: vals.length ? Math.max(...vals) : null,
        days
      };
    });
    const urgesSummary = {};
    (D.data.urges || []).forEach(def => {
      const vals = [];
      const days = [];
      const actDates = [];
      entries.forEach(e => {
        const v = e.urges && e.urges[def.key];
        if (isNum(v)) {
          vals.push(v);
          if (v > 0) days.push(e.date);
        }
        if (e.urgeActs && e.urgeActs[def.key]) actDates.push(e.date);
      });
      urgesSummary[def.key] = {
        key: def.key, label: def.label,
        n: vals.length, avg: U.avg(vals), max: vals.length ? Math.max(...vals) : null,
        days, actDates
      };
    });
    const urgeDays = new Set();
    const urgeActDays = new Set();
    Object.values(urgesSummary).forEach(u => {
      u.days.forEach(d => urgeDays.add(d));
      u.actDates.forEach(d => urgeActDays.add(d));
    });
    const skillsMap = new Map();
    for (const e of entries) {
      for (const raw of e.skillsUsed || []) {
        const label = String(raw || '').trim();
        if (!label) continue;
        const key = norm(label).trim();
        let rec = skillsMap.get(key);
        if (!rec) { rec = { label, dates: new Set() }; skillsMap.set(key, rec); }
        rec.dates.add(e.date);
      }
    }
    const skillsUsed = Array.from(skillsMap.values()).map(r => {
      const dates = Array.from(r.dates).sort();
      return { label: r.label, days: dates.length, dates };
    }).sort((a, b) => b.days - a.days || a.label.localeCompare(b.label));

    const moodVals = entries.map(e => e.mood).filter(isNum);
    const anxVals = entries.map(e => e.anxiety).filter(isNum);
    const sleepVals = entries.map(sleepHoursOf).filter(isNum);
    const qualityVals = entries.map(e => e.sleep && e.sleep.quality).filter(isNum);
    const energyVals = entries.map(e => e.energy).filter(isNum);
    const irritVals = entries.map(e => e.irritability).filter(isNum);
    const awakeVals = entries.map(e => e.sleep && e.sleep.awakenings).filter(isNum);

    // тренд — только если в каждой половине хватает записей с оценкой
    const moodFilled = filled.filter(e => isNum(e.mood));
    const anxFilled = filled.filter(e => isNum(e.anxiety));
    const moodHalf = Math.floor(moodFilled.length / 2);
    const anxHalf = Math.floor(anxFilled.length / 2);
    const moodHalfOk = moodHalf >= MIN_HALF_DAYS && moodFilled.length - moodHalf >= MIN_HALF_DAYS;
    const anxHalfOk = anxHalf >= MIN_HALF_DAYS && anxFilled.length - anxHalf >= MIN_HALF_DAYS;
    const firstMood = moodHalfOk ? U.avg(moodFilled.slice(0, moodHalf).map(e => e.mood)) : null;
    const secondMood = moodHalfOk ? U.avg(moodFilled.slice(moodHalf).map(e => e.mood)) : null;
    const firstAnx = anxHalfOk ? U.avg(anxFilled.slice(0, anxHalf).map(e => e.anxiety)) : null;
    const secondAnx = anxHalfOk ? U.avg(anxFilled.slice(anxHalf).map(e => e.anxiety)) : null;

    const panicDays = entries.filter(e => e.panic).length;

    // самая длинная серия дней подряд с настроением ≤ 4
    // (серия прерывается днём без оценки настроения и пропущенным днём)
    let streak = 0, streakRun = [], lowMoodStreak = 0, lowMoodStreakDates = [];
    for (const e of filled) {
      if (isNum(e.mood) && e.mood <= 4) {
        const prevDate = streakRun.length ? streakRun[streakRun.length - 1] : null;
        if (prevDate && Math.abs(U.daysBetween(prevDate, e.date)) !== 1) { streak = 0; streakRun = []; }
        streak++;
        streakRun.push(e.date);
        if (streak > lowMoodStreak) { lowMoodStreak = streak; lowMoodStreakDates = streakRun.slice(); }
      } else {
        streak = 0;
        streakRun = [];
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
      const bMood = rows.map(e => e.mood).filter(isNum);
      const bAnx = rows.map(e => e.anxiety).filter(isNum);
      return {
        label: b.label,
        n: rows.length,
        moodN: bMood.length,
        anxietyN: bAnx.length,
        mood: U.avg(bMood),
        anxiety: U.avg(bAnx)
      };
    }).filter(b => b.n > 0);

    const meds = medsSummary(entries);
    for (const m of meds) {
      m.changes = doseChangesOf(m.dayDose).map(ch => {
        const before = moodWindow(filled, U.addDays(ch.date, -7), U.addDays(ch.date, -1));
        const after = moodWindow(filled, ch.date, U.addDays(ch.date, 6));
        if (before.avg != null && after.avg != null) {
          ch.moodBefore = before.avg;
          ch.moodAfter = after.avg;
          ch.beforeN = before.n;
          ch.afterN = after.n;
        }
        return ch;
      });
      delete m.dayDose;
    }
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

    // «Что помогало»: хорошие моменты и старые ответы «что могло бы помочь»,
    // без повторов, с датами и числом дней.
    const helpMap = new Map();
    const addHelp = (raw, date, starred) => {
      const text = String(raw == null ? '' : raw).trim().replace(/\s+/g, ' ');
      if (!text) return;
      const key = norm(text);
      let rec = helpMap.get(key);
      if (!rec) { rec = { text, dates: new Set(), starred: false }; helpMap.set(key, rec); }
      rec.dates.add(date);
      if (starred) rec.starred = true;
    };
    for (const e of entries) {
      const starredSet = new Set((e.goodStarred || []).map(s => String(s || '').trim()).filter(Boolean));
      for (const g of e.good || []) {
        const raw = typeof g === 'string' ? g : (g && g.text);
        const t = String(raw || '').trim();
        if (!t) continue;
        addHelp(t, e.date, starredSet.has(t));
      }
      if (e.anxietyHelp && e.anxietyHelp.trim()) addHelp(e.anxietyHelp, e.date, false);
    }
    const helps = Array.from(helpMap.values()).map(r => {
      const dates = Array.from(r.dates).sort();
      return { text: r.text, days: dates.length, dates, starred: r.starred };
    }).sort((x, y) =>
      (y.days - x.days) || (Number(y.starred) - Number(x.starred)) ||
      String(y.dates[y.dates.length - 1]).localeCompare(String(x.dates[x.dates.length - 1])));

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
      mood: summarizeMoodTags(entries, hiddenTags.moodTags)
    };
    // общие пояснения за день: без тем или когда влияние уже расписано по темам
    const moodNotes = [];
    for (const e of entries) {
      const hasTags = (e.moodTags || []).some(x => String(x || '').trim());
      const note = String(e.moodWhy || '').trim();
      if (note && (!hasTags || hasMoodEffects(e))) moodNotes.push({ date: e.date, text: note });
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

    const choicePoints = [];
    for (const e of entries) {
      const cp = e.choicePoint;
      if (!cp || typeof cp !== 'object' || Array.isArray(cp)) continue;
      const row = {
        date: e.date,
        hooks: Array.isArray(cp.hooks) ? cp.hooks.map(x => String(x || '').trim()).filter(Boolean) : [],
        works: String(cp.works || '').trim(),
        fearPast: String(cp.fearPast || '').trim()
      };
      for (const k of ['thoughts', 'feelings', 'strategies', 'values', 'actions', 'goals', 'skills', 'problem', 'context']) {
        row[k] = String(cp[k] || '').trim();
      }
      const hasAny = row.hooks.length || ['thoughts', 'feelings', 'strategies', 'works', 'fearPast',
        'values', 'actions', 'goals', 'skills', 'problem', 'context'].some(k => row[k]);
      if (hasAny) choicePoints.push(row);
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
        first: firstMood, second: secondMood,
        trendN: moodHalfOk ? [moodHalf, moodFilled.length - moodHalf] : null
      },
      anxiety: {
        avg: U.avg(anxVals), max: anxVals.length ? Math.max(...anxVals) : null, n: anxVals.length,
        trend: (firstAnx != null && secondAnx != null) ? secondAnx - firstAnx : null,
        first: firstAnx, second: secondAnx,
        trendN: anxHalfOk ? [anxHalf, anxFilled.length - anxHalf] : null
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
      lowMoodStreakDates,
      dreams: countDreams(entries),
      meds,
      sideEffects,
      visits,
      chains,
      emotions: emotionsSummary,
      urges: urgesSummary,
      urgeDays: urgeDays.size,
      urgeActDays: urgeActDays.size,
      skillsUsed,
      goodMoments,
      goodDays: goodDaysSet.size,
      helps,
      complaints,
      complaintNotes,
      tags,
      moodNotes,
      triads,
      choicePoints,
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
    // отдельные оценки порывов 0–5: сильные порывы или действие
    const su = a.urges && a.urges.suicide;
    const sh = a.urges && a.urges.selfharm;
    const strongSu = !!su && (su.actDates.length > 0 || (su.max != null && su.max >= 4));
    const strongSh = !!sh && (sh.actDates.length > 0 || (sh.max != null && sh.max >= 4));
    if (strongSu || strongSh) {
      const dates = new Set();
      [su, sh].forEach(u => {
        if (!u) return;
        (u.actDates || []).forEach(d => dates.add(d));
        (u.days || []).forEach(d => dates.add(d));
      });
      const list = Array.from(dates).sort().slice(0, 5).map(d => U.fmtDateShort(d)).join(', ');
      out.push('Отмечались сильные порывы причинить себе вред' + (list ? ' (' + list + ')' : '') +
        '. Если сейчас тяжело — не оставайся один(а): скажи близкому или врачу; при непосредственной опасности звони 112. Это не слабость, и с этим можно работать.');
    }
    if (has('сыпь')) {
      const lam = a.meds.find(m => /ламотриджин|ламиктал|ламотридж/i.test(m.name));
      if (lam) {
        out.push('Сыпь на фоне «' + lam.name + '» — это может быть опасная кожная реакция. Срочно свяжись с врачом, не жди планового приёма.');
      }
    }
    return out;
  }

  /** «Возможные связи» — формулировки намеренно осторожные, с датами и цитатами-основаниями. */
  function buildLinks(a) {
    const items = [];
    const add = (text, dates) => {
      const seen = new Set();
      const clean = [];
      (dates || []).forEach(d => {
        if (U.isISODate(d) && !seen.has(d)) { seen.add(d); clean.push(d); }
      });
      items.push({ text, dates: clean });
    };
    const N = a.n;
    const statDays = a.mood.n;

    const urgent = a.sideEffects.filter(s => URGENT_TERMS.has(s.term) && s.count >= 1);
    const urgentDates = [];
    urgent.forEach(s => (s.dates || []).forEach(d => urgentDates.push(d)));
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
    const psychoDates = (a.psychotic || []).map(p => p.date);

    const finish = () => {
      a.linkItems = items;
      return items.map(i => i.text);
    };

    if (N < 3) {
      if (urgentLine) add(urgentLine, urgentDates);
      if (psychoticLine) add(psychoticLine, psychoDates);
      add('Пока слишком мало записей для связей — заполняй дневник хотя бы ' + MIN_STAT_DAYS + '–10 дней, и здесь появятся наблюдения.', []);
      return finish();
    }

    if (urgentLine) add(urgentLine, urgentDates);
    if (psychoticLine) add(psychoticLine, psychoDates);

    const enoughAll = N >= MIN_STAT_DAYS;
    const enoughMood = enoughAll && statDays >= MIN_STAT_DAYS;
    if (!enoughAll) {
      add('Пока мало данных для сравнений и коэффициентов: заполнено ' + N + ' ' +
        U.plural(N, 'день', 'дня', 'дней') + ' из ' + MIN_STAT_DAYS + '. Ниже — только заметные наблюдения и серии; связи появятся позже.', []);
    } else if (!enoughMood) {
      add('Пока мало дней с оценкой настроения (' + statDays + ' из ' + MIN_STAT_DAYS + ') — сравнения по настроению появятся позже.', []);
    }

    const c = a.corr;
    if (enoughMood && a.sleep.n >= MIN_STAT_DAYS && c.sleepMood != null && Math.abs(c.sleepMood) >= 0.35) {
      const pairs = a.entries.filter(e => isNum(sleepHoursOf(e)) && isNum(e.mood));
      const shortest = pairs.slice().sort((x, y) => sleepHoursOf(x) - sleepHoursOf(y) || x.date.localeCompare(y.date))[0];
      add('Возможная связь: сон и настроение. ' +
        (c.sleepMood > 0 ? 'В дни с более долгим сном настроение в среднем выше' : 'В дни с более долгим сном настроение в среднем ниже') +
        ' (коэффициент ' + U.num(c.sleepMood, 2) + ', по ' + pairs.length + ' ' +
        U.plural(pairs.length, 'дню', 'дням', 'дням') + ' с оценками' +
        (shortest ? '; самый короткий сон — ' + U.num(sleepHoursOf(shortest)) + ' ч, ' + dayLabel(shortest.date) : '') + ').',
        shortest ? [shortest.date] : []);
    }
    const b6 = a.sleep.buckets.find(b => b.label === 'меньше 6 ч');
    const b68 = a.sleep.buckets.find(b => b.label === '6–8 ч');
    if (enoughMood && b6 && b68 && b6.moodN >= MIN_GROUP_DAYS && b68.moodN >= MIN_GROUP_DAYS &&
        b6.mood != null && b68.mood != null && Math.abs(b6.mood - b68.mood) >= 0.8) {
      const b6Dates = a.entries.filter(e => isNum(sleepHoursOf(e)) && sleepHoursOf(e) < 6).map(e => e.date);
      add('После сна меньше 6 ч настроение в среднем ' + U.num(b6.mood) +
        '/10, а при 6–8 ч — ' + U.num(b68.mood) + '/10 (дней с оценками: ' + b6.moodN + ' и ' + b68.moodN + ').', b6Dates);
    }

    if (enoughMood && a.anxiety.n >= MIN_STAT_DAYS && c.anxietyMood != null && c.anxietyMood <= -0.35) {
      const pairs = a.entries.filter(e => isNum(e.anxiety) && isNum(e.mood));
      const maxAnx = pairs.slice().sort((x, y) => y.anxiety - x.anxiety || x.date.localeCompare(y.date))[0];
      add('Возможная связь: чем выше тревога, тем ниже настроение (коэффициент ' + U.num(c.anxietyMood, 2) +
        ', по ' + pairs.length + ' ' + U.plural(pairs.length, 'дню', 'дням', 'дням') + ' с оценками' +
        (maxAnx ? '; самая высокая тревога — ' + U.num(maxAnx.anxiety) + '/10, ' + dayLabel(maxAnx.date) : '') + ').',
        maxAnx ? [maxAnx.date] : []);
    }

    const moodFilled = a.filled.filter(e => isNum(e.mood));
    const anxFilled = a.filled.filter(e => isNum(e.anxiety));
    const trendSpan = list => (list.length >= 2 ? [list[0].date, list[list.length - 1].date] : []);
    if (enoughMood && a.mood.trend != null && Math.abs(a.mood.trend) >= 1) {
      add('Настроение ' + (a.mood.trend > 0 ? 'выросло' : 'снизилось') + ' за период: в начале ~' +
        U.num(a.mood.first) + '/10, в конце ~' + U.num(a.mood.second) + '/10' +
        (a.mood.trendN ? ' (записей: ' + a.mood.trendN[0] + ' и ' + a.mood.trendN[1] + ')' : '') + '.',
        trendSpan(moodFilled));
    }
    if (enoughAll && a.anxiety.n >= MIN_STAT_DAYS && a.anxiety.trend != null && Math.abs(a.anxiety.trend) >= 1.5) {
      add('Тревога ' + (a.anxiety.trend > 0 ? 'усилилась' : 'уменьшилась') + ' за период: в начале ~' +
        U.num(a.anxiety.first) + '/10, в конце ~' + U.num(a.anxiety.second) + '/10' +
        (a.anxiety.trendN ? ' (записей: ' + a.anxiety.trendN[0] + ' и ' + a.anxiety.trendN[1] + ')' : '') + '.',
        trendSpan(anxFilled));
    }

    if (a.lowMoodStreak >= 3) {
      const streakDates = a.lowMoodStreakDates || [];
      add('Было ' + a.lowMoodStreak + ' ' + U.plural(a.lowMoodStreak, 'день', 'дня', 'дней') +
        ' подряд с настроением 4/10 или ниже' +
        (streakDates.length ? ' (' + dayList(streakDates, 5) + ')' : '') + ' — это стоит показать врачу.', streakDates);
    }

    if (a.sleep.avg != null && a.sleep.avg < 6.5) {
      const short = a.entries.filter(e => isNum(sleepHoursOf(e)))
        .sort((x, y) => sleepHoursOf(x) - sleepHoursOf(y) || x.date.localeCompare(y.date))[0];
      add('Сон в среднем ' + U.num(a.sleep.avg) + ' ч — меньше 7' +
        (short ? ' (минимум ' + U.num(sleepHoursOf(short)) + ' ч, ' + dayLabel(short.date) + ')' : '') +
        '. Это часто влияет и на настроение, и на тревогу.',
        short ? [short.date] : []);
    }
    if (a.sleep.awakenings != null && a.sleep.awakenings >= 1.5) {
      add('В среднем ' + U.num(a.sleep.awakenings) + ' пробуждения за ночь — сон прерывистый.', []);
    }

    // лекарства: настроение в дни приёма и без
    if (enoughMood) {
      for (const m of a.meds) {
        if (m.days < 4) continue;
        const key = m.name.toLowerCase();
        const hasMed = e => (e.meds || []).some(x => (x.name || '').trim().toLowerCase() === key);
        const on = a.entries.filter(e => hasMed(e) && isNum(e.mood));
        const off = a.entries.filter(e => !hasMed(e) && isNum(e.mood));
        if (on.length < MIN_GROUP_DAYS || off.length < MIN_GROUP_DAYS) continue;
        const onMood = U.avg(on.map(e => e.mood));
        const offMood = U.avg(off.map(e => e.mood));
        if (onMood != null && offMood != null && Math.abs(onMood - offMood) >= 1) {
          add('В дни приёма «' + m.name + '» настроение в среднем ' + U.num(onMood) + '/10 против ' +
            U.num(offMood) + '/10 в остальные дни (дни приёма: ' + dayList(on.map(e => e.date), 4) +
            '; записей с оценкой: ' + on.length + ' и ' + off.length + '). Это не доказывает причину — обсуди с врачом.',
            on.map(e => e.date));
        }
      }

      // темы настроения: с темой и без неё
      for (const t of (a.tags.mood || [])) {
        if (t.days < MIN_GROUP_DAYS) continue;
        const key = norm(t.label).trim();
        const on = [], off = [];
        for (const e of a.filled) {
          if (!isNum(e.mood)) continue;
          const hit = (e.moodTags || []).some(x => norm(x).trim() === key);
          (hit ? on : off).push(e);
        }
        if (on.length < MIN_GROUP_DAYS || off.length < MIN_GROUP_DAYS) continue;
        const onMood = U.avg(on.map(e => e.mood));
        const offMood = U.avg(off.map(e => e.mood));
        if (onMood != null && offMood != null && Math.abs(onMood - offMood) >= 0.8) {
          const dirInfo = U.moodDirSummary(t.dirs);
          const dirPart = dirInfo ? '; ' + dirInfo : '';
          const quote = t.notes && t.notes.length ? '; например: «' + snip(t.notes[0], 55) + '»' : '';
          add('В дни с темой «' + t.label + '» настроение в среднем ' + U.num(onMood) + '/10, без неё — ' +
            U.num(offMood) + '/10 (дни с темой: ' + dayList(on.map(e => e.date), 4) + dirPart + quote + '). Это не доказывает причину — обсуди с врачом.',
            on.map(e => e.date));
        }
      }
    }

    // побочки и лекарства
    const top = a.sideEffects[0];
    if (top && top.count >= 3) {
      if (top.medLink) {
        const ml = top.medLink;
        add('«' + top.term + '» ' + (ml.onWith === ml.totalOn ? 'отмечалось в каждый день приёма' : 'чаще встречается в дни приёма') +
          ' «' + ml.med + '»: ' + ml.onWith + ' из ' + ml.totalOn + ' дней' +
          (ml.offWith === 0 ? ', а без него — ни разу' : ' против ' + ml.offWith + ' из ' + ml.totalOff + ' без него') +
          ' (даты: ' + dayList(top.dates, 4) + '). Возможная связь — обсуди с врачом.', top.dates || []);
      } else {
        add('Чаще всего в записях встречается «' + top.term + '» (' + top.count + ' ' +
          U.plural(top.count, 'день', 'дня', 'дней') + (top.dates && top.dates.length ? '; ' + dayList(top.dates, 4) : '') + '). ' +
          'Отрицаний в тексте: ' + (top.negated || 0) + '.', top.dates || []);
      }
    }
    // остальные термины с предполагаемой связью с лекарством
    for (const s of a.sideEffects.slice(1)) {
      if (!s.medLink || s.count < 2) continue;
      const ml = s.medLink;
      add('«' + s.term + '» встречается в дни приёма «' + ml.med + '»: ' + ml.onWith + ' из ' + ml.totalOn +
        ' дней против ' + ml.offWith + ' из ' + ml.totalOff + ' без него' +
        (s.dates && s.dates.length ? ' (даты: ' + dayList(s.dates, 3) + ')' : '') + '.', s.dates || []);
    }

    if (a.dreams.nightmares >= 2) {
      add('Тревожные сны отмечены ' + a.dreams.nightmares + ' ' +
        U.plural(a.dreams.nightmares, 'раз', 'раза', 'раз') + ' — стоит упомянуть на приёме.', []);
    }

    if (a.panicDays >= 2) {
      const panicEntries = a.entries.filter(e => e.panic);
      const panicSleep = U.avg(panicEntries.map(sleepHoursOf).filter(isNum));
      if (panicSleep != null && a.sleep.avg != null && panicSleep < a.sleep.avg - 0.5) {
        add('В дни с паническими эпизодами сон был короче обычного (' + U.num(panicSleep) + ' ч против ' + U.num(a.sleep.avg) +
          ' ч; дни паники: ' + dayList(panicEntries.map(e => e.date), 4) + ').', panicEntries.map(e => e.date));
      } else {
        add('Панические эпизоды отмечены в ' + a.panicDays + ' ' + U.plural(a.panicDays, 'день', 'дня', 'дней') +
          ' (' + dayList(panicEntries.map(e => e.date), 4) + ').', panicEntries.map(e => e.date));
      }
    }

    // порывы 0–5 из раздела «Состояние»
    const urgeBits = [];
    const urgeDates = [];
    for (const u of Object.values(a.urges || {})) {
      if (!u.days.length && !u.actDates.length) continue;
      let bit = u.label.toLowerCase() + ': ' + u.days.length + ' ' +
        U.plural(u.days.length, 'день', 'дня', 'дней');
      if (u.max != null) bit += ', максимум ' + u.max + '/5';
      if (u.actDates.length) bit += ', было действие в ' + u.actDates.length + ' ' +
        U.plural(u.actDates.length, 'день', 'дня', 'дней');
      urgeBits.push(bit);
      u.days.forEach(d => urgeDates.push(d));
      u.actDates.forEach(d => urgeDates.push(d));
    }
    if (urgeBits.length) {
      add('Отмечались порывы: ' + urgeBits.join('; ') +
        '. Это твои оценки, а не диагноз; если было действие или становится тяжелее — скажи врачу.', urgeDates);
    }

    if (a.goodDays >= 1) {
      const goodDates = new Set(a.goodMoments.map(g => g.date));
      const withGoodRows = a.filled.filter(e => goodDates.has(e.date) && isNum(e.mood));
      const withoutGoodRows = a.filled.filter(e => !goodDates.has(e.date) && isNum(e.mood));
      const withGood = U.avg(withGoodRows.map(e => e.mood));
      const withoutGood = U.avg(withoutGoodRows.map(e => e.mood));
      if (enoughMood && withGoodRows.length >= MIN_GROUP_DAYS && withoutGoodRows.length >= MIN_GROUP_DAYS &&
          withGood != null && withoutGood != null && Math.abs(withGood - withoutGood) >= 0.8) {
        add('В дни с хорошими моментами настроение в среднем ' + U.num(withGood) + '/10, а в дни без них — ' +
          U.num(withoutGood) + '/10 (дней: ' + withGoodRows.length + ' и ' + withoutGoodRows.length + '). ' +
          'Это может быть связано с тем, что в плохие дни труднее замечать хорошее, и наоборот.',
          withGoodRows.map(e => e.date));
      }
    }

    if (a.diaryDays >= 2 && a.goodMoments.length === 0) {
      add('В дневнике есть записи, но ни одного хорошего момента. Даже мелочи («вышел на улицу», «вкусный чай») помогают врачу увидеть динамику.', []);
    }

    if (a.gaps.length >= 3) {
      add('Пропущено ' + a.gaps.length + ' ' + U.plural(a.gaps.length, 'день', 'дня', 'дней') + ' внутри периода — картина может быть неполной.', a.gaps);
    }

    return finish();
  }

  /** Тема вопроса для смыслового дубля: «тревога» в дневнике и высокая тревога — один вопрос. */
  function sideEffectTopic(term) {
    if (/^(тревога|тревожные мысли|беспокойство)$/.test(term)) return 'anxiety';
    if (/^(паника|внутренняя дрожь)$/.test(term)) return 'panic';
    if (/^(бессонница|ранние пробуждения|бессонница утром|неспокойный сон|сонливость)$/.test(term)) return 'sleep';
    if (/^(кошмарные сны)$/.test(term)) return 'nightmares';
    if (/^(раздражительность|агрессивность|приступы гнева)$/.test(term)) return 'irritability';
    for (const tiers of TERM_OVERLAP_GROUPS) {
      if (tiers.some(tier => tier.includes(term))) return 'term:' + tiers[tiers.length - 1][0];
    }
    return 'term:' + term;
  }

  /** Вопросы к врачу: свои + сгенерированные из данных (не больше MAX_AUTO_QUESTIONS, без смысловых дублей). */
  function buildQuestions(a) {
    const out = [];
    const seen = new Set();
    const topics = new Set();
    const hidden = new Set(getLearning().hiddenQuestions.map(q => q.key));
    let autoCount = 0;
    const push = (text, auto, urgent, topic) => {
      const key = text.toLowerCase().replace(/[^а-яёa-z0-9]/gi, '');
      if (seen.has(key)) return;
      if (auto && !urgent) {
        if (hidden.has(key)) return;
        if (topic && topics.has(topic)) return;
        if (autoCount >= MAX_AUTO_QUESTIONS) return;
      }
      seen.add(key);
      const q = { text, auto: !!auto };
      if (urgent) q.urgent = true;
      out.push(q);
      if (auto && !urgent) {
        autoCount++;
        if (topic) topics.add(topic);
      }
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

    // психотические симптомы из раздела «Состояние» — важно обсудить с врачом
    if (a.psychoticDays >= 1) {
      const dates = (a.psychotic || []).map(p => U.fmtDateShort(p.date)).join(', ');
      push('Отмечались психотические симптомы: ' + a.psychoticDays + ' ' +
        U.plural(a.psychoticDays, 'день', 'дня', 'дней') + (dates ? ' (' + dates + ')' : '') +
        '. Нужно ли менять лечение и что делать, если это повторится?', true, true);
    }

    // порывы 0–5 из раздела «Состояние»
    const su = a.urges && a.urges.suicide;
    const sh = a.urges && a.urges.selfharm;
    const sub = a.urges && a.urges.substances;
    const strongUrge = (u) => !!u && (u.actDates.length > 0 || (u.max != null && u.max >= 4));
    if (strongUrge(su) || strongUrge(sh)) {
      const dates = new Set();
      [su, sh].forEach(u => {
        if (!u) return;
        (u.actDates || []).forEach(d => dates.add(d));
        (u.days || []).forEach(d => dates.add(d));
      });
      const list = Array.from(dates).sort().slice(0, 5).map(d => U.fmtDateShort(d)).join(', ');
      push('Отмечались сильные порывы причинить себе вред' + (list ? ' (' + list + ')' : '') +
        '. Как действовать в такие моменты, что помогает и как снизить риск?', true, true);
    }
    if (sub && (sub.days.length > 0 || sub.actDates.length > 0)) {
      const subDates = Array.from(new Set([].concat(sub.days || [], sub.actDates || []))).sort();
      push('Отмечалась тяга к алкоголю или веществам (' + sub.days.length + ' ' +
        U.plural(sub.days.length, 'день', 'дня', 'дней') +
        (sub.actDates.length ? ', было употребление в ' + sub.actDates.length + ' ' +
          U.plural(sub.actDates.length, 'день', 'дня', 'дней') : '') +
        (subDates.length ? '; ' + dayList(subDates, 4) : '') +
        '). Как это связано с состоянием и лечением?', true, false, 'substances');
    }

    if (a.n < 3) {
      push('Заполнено мало дней — для выводов стоит вести дневник регулярнее.', true, false, 'few-days');
      return out;
    }

    // Авто-вопросы идут по важности; лишние отсекаются лимитом.
    if (a.mood.avg != null && a.mood.avg <= 4.5) {
      push('Настроение в среднем ' + U.num(a.mood.avg) + '/10 за ' + a.n + ' ' +
        U.plural(a.n, 'день', 'дня', 'дней') + '. Это ожидаемо на текущей схеме или стоит что-то менять?', true, false, 'mood-low');
    }
    if (a.lowMoodStreak >= 3) {
      push('Настроение было 4/10 или ниже ' + a.lowMoodStreak + ' ' + U.plural(a.lowMoodStreak, 'день', 'дня', 'дней') +
        ' подряд. Это нормально для текущего лечения или повод для коррекции?', true, false, 'mood-low');
    }
    if (a.mood.trend != null && a.mood.trend <= -1) {
      push('Настроение снижается: в начале периода ~' + U.num(a.mood.first) + '/10, к концу ~' + U.num(a.mood.second) +
        '/10' + (a.mood.trendN ? ' (записей: ' + a.mood.trendN[0] + ' и ' + a.mood.trendN[1] + ')' : '') +
        '. С чем это может быть связано?', true, false, 'mood-trend');
    }
    if (a.anxiety.avg != null && a.anxiety.avg >= 6) {
      const maxAnx = a.entries.filter(e => isNum(e.anxiety))
        .sort((x, y) => y.anxiety - x.anxiety || x.date.localeCompare(y.date))[0];
      push('Тревога в среднем ' + U.num(a.anxiety.avg) + '/10 (максимум ' + U.num(a.anxiety.max, 0) +
        (maxAnx ? ', ' + dayLabel(maxAnx.date) : '') + '). Что можно добавить помимо текущей терапии?', true, false, 'anxiety');
    }
    if (a.sleep.avg != null && a.sleep.avg < 6.5) {
      const short = a.entries.filter(e => isNum(sleepHoursOf(e)))
        .sort((x, y) => sleepHoursOf(x) - sleepHoursOf(y) || x.date.localeCompare(y.date))[0];
      push('Сон в среднем ' + U.num(a.sleep.avg) + ' ч' +
        (a.sleep.awakenings != null ? ', ' + U.num(a.sleep.awakenings) + ' пробуждения за ночь' : '') +
        (short ? ', минимум ' + U.num(sleepHoursOf(short)) + ' ч (' + dayLabel(short.date) + ')' : '') +
        '. Это часть состояния или побочный эффект?', true, false, 'sleep');
    }
    if (a.panicDays >= 1) {
      push('Панические эпизоды: ' + a.panicDays + ' ' + U.plural(a.panicDays, 'день', 'дня', 'дней') +
        ' за период. Что делать в момент приступа?', true, false, 'panic');
    }

    const se = a.sideEffects.filter(s => s.count >= 2 && !URGENT_TERMS.has(s.term)).slice(0, 3);
    for (const s of se) {
      const topic = sideEffectTopic(s.term);
      if (s.medLink) {
        const ml = s.medLink;
        push('Замечаю «' + s.term + '» в дни приёма «' + ml.med + '» (' + ml.onWith + ' из ' + ml.totalOn +
          ' дней' + (ml.offWith === 0 ? ', без него — ни разу' : ', без него — ' + ml.offWith + ' из ' + ml.totalOff) +
          '). Может ли это быть побочным эффектом?', true, false, topic);
      } else {
        push('Замечаю «' + s.term + '» (' + s.count + ' ' + U.plural(s.count, 'день', 'дня', 'дней') +
          (s.dates && s.dates.length ? '; ' + dayList(s.dates, 4) : '') + ').' +
          ' С чем это может быть связано?', true, false, topic);
      }
    }

    if (a.meds.length) {
      const m = a.meds[0];
      if (m.days < a.n - 2) {
        push('Принимаю «' + m.name + '» не каждый день (' + m.days + ' из ' + a.n + '). Как правильно поступать при пропуске?', true, false, 'med:' + m.name);
      }
    }

    if (a.dreams.nightmares >= 2) {
      push('Часто снятся тревожные сны (' + a.dreams.nightmares + ' ' +
        U.plural(a.dreams.nightmares, 'раз', 'раза', 'раз') + '). Может ли это быть связано с лекарствами?', true, false, 'nightmares');
    }
    if (a.irritability != null && a.irritability >= 6) {
      push('Раздражительность в среднем ' + U.num(a.irritability) + '/10. Это может быть частью состояния или побочкой?', true, false, 'irritability');
    }
    if (a.sleep.quality != null && a.sleep.quality <= 2.5) {
      push('Качество сна в среднем ' + U.num(a.sleep.quality) + '/5. Что можно сделать, чтобы сон стал глубже?', true, false, 'sleep');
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
    // свои варианты из записей (в «Жалобах» они больше не запоминаются в списке чипов)
    for (const e of entries) {
      [e.moodTags, entryComplaints(e)].forEach(list => (list || []).forEach(x => tokenize(x).forEach(t => {
        if (t.length >= 4) tagStems.add(stem(t));
      })));
    }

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
