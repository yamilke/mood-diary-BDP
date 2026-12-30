/* Хранение данных. Всё лежит в localStorage на этом устройстве, никуда не отправляется. */
(function () {
  'use strict';
  const D = (window.D = window.D || {});
  const U = D.util;

  const KEY = 'mooddiary.v1';
  const VERSION = 1;

  /* ---------- Справочники для форм ---------- */

  const moodTags = ['работа', 'учёба', 'семья', 'отношения', 'друзья', 'здоровье', 'деньги',
    'сон', 'погода', 'одиночество', 'отдых', 'спорт', 'еда', 'алкоголь', 'соцсети', 'новости'];

  const anxietyTags = ['неопределённость', 'работа', 'учёба', 'люди', 'конфликт', 'здоровье',
    'деньги', 'будущее', 'отношения', 'семья', 'одиночество', 'новости', 'соцсети', 'поездка'];

  const anxietyBody = ['сердцебиение', 'нехватка воздуха', 'дрожь', 'потливость', 'головокружение',
    'тошнота', 'напряжение в теле', 'давление в голове', 'онемение', 'ком в горле', 'холодные руки'];

  const MOOD_DIR_KEYS = ['better', 'worse', 'mixed'];

  const appetites = ['нет аппетита', 'меньше обычного', 'как обычно', 'больше обычного', 'переедание'];
  const dreamMemory = ['не помню', 'смутно', 'помню хорошо'];
  const psychoticDurations = ['минуты', 'до часа', 'несколько часов', 'весь день', 'несколько дней'];
  const choiceHooks = ['Прошлое', 'Будущее', 'История о себе', 'Причины', 'Правила', 'Суждения'];

  // Порывы и эмоции из дневника ДБТ: оценка 0–5, а не диагноз.
  const urges = [
    { key: 'suicide', label: 'Мысли о смерти или причинении вреда себе', act: 'Было действие: попытка или подготовка' },
    { key: 'selfharm', label: 'Порыв навредить себе', act: 'Было действие: нанёс(ла) себе вред' },
    { key: 'substances', label: 'Тяга к алкоголю или веществам', act: 'Употреблял(а) алкоголь или вещества' }
  ];
  const emotions = [
    { key: 'shame', label: 'Стыд' },
    { key: 'anger', label: 'Гнев' },
    { key: 'fear', label: 'Страх' },
    { key: 'sadness', label: 'Грусть' },
    { key: 'emptiness', label: 'Пустота' },
    { key: 'joy', label: 'Радость' }
  ];
  // Навыки ДБТ и простые техники из «Стало тяжело». Короткие названия для чипов.
  const dbtSkills = ['TIPP', 'ACCEPTS', 'самоуспокоение 5 чувств', 'противоположное действие',
    'проверка фактов', 'радикальное принятие', 'IMPROVE', 'за и против',
    'DEAR MAN', 'GIVE', 'FAST', 'PLEASE', 'валидация', 'осознанность',
    'выговориться на бумаге', 'дыхание 4–4–4–4', 'заземление 5–4–3–2–1'];

  // Примеры проявлений в аффективной и тревожной сфере (список можно менять в записи дня)
  const defaultSymptoms = ['тревога', 'рассеянность', 'беспокойство', 'внутреннее напряжение',
    'тревожные мысли', 'паника', 'апатия', 'подавленность', 'раздражительность',
    'эмоциональные качели', 'чувство пустоты', 'навязчивые мысли'];

  // Единый список тем для блока «Жалобы» (объединяет причины, телесные проявления и симптомы)
  const complaintTags = [];
  [anxietyTags, anxietyBody, defaultSymptoms].forEach(list => list.forEach(x => {
    if (!complaintTags.includes(x)) complaintTags.push(x);
  }));

  /* ---------- Словарь побочных эффектов (js/dictionary.js) ---------- */

  const sideEffectTerms = (D.dict && D.dict.sideEffectTerms) || [];
  const sideEffectAliases = (D.dict && D.dict.sideEffectAliases) || {};

  /* ---------- Состояние ---------- */

  function defaultState() {
    return {
      version: VERSION,
      createdAt: new Date().toISOString(),
      settings: {
        name: '',
        theme: 'auto',
        reportDays: 14,
        reportCompact: false, // отчёт «на одну страницу»
        introDone: false,     // подсказки первого запуска закрыты
        largeFont: false,     // крупный шрифт
        simpleView: false,    // простой вид: только главное
        triadMode: 'cbt',
        meds: []   // [{id, name, dose}]
      },
      entries: {}, // { 'YYYY-MM-DD': entry }
      visits: [],  // [{ id, date, doctor, changes, said, next }]
      chains: [],  // разборы ситуаций (анализ поведенческой цепочки)
      plan: defaultPlan(), // план на трудный момент и безопасности
      learning: defaultLearning()
    };
  }

  /* ---------- План на трудный момент ---------- */

  function defaultPlan() {
    return {
      signs: '',      // признаки кризиса
      steps: '',      // шаги, что делать по порядку
      helps: '',      // что помогает
      notHelps: '',   // что не помогает / делает хуже
      people: '',     // люди и места, где спокойнее
      pros: '',       // профессионалы и службы помощи
      remove: '',     // ограничить доступ к средствам
      reasons: '',    // ради чего остаться / ценности
      phrases: [],    // свои фразы, которые помогают
      contacts: []    // [{ name, phone }]
    };
  }

  const PLAN_TEXT_KEYS = ['signs', 'steps', 'helps', 'notHelps', 'people', 'pros', 'remove', 'reasons'];

  function normalizePlan(raw) {
    const out = defaultPlan();
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    for (const k of PLAN_TEXT_KEYS) out[k] = raw[k] == null ? '' : String(raw[k]);
    out.phrases = cleanTags(raw.phrases);
    out.contacts = Array.isArray(raw.contacts)
      ? raw.contacts.filter(c => c && typeof c === 'object' && !Array.isArray(c)).map(c => ({
          name: c.name == null ? '' : String(c.name).trim(),
          phone: c.phone == null ? '' : String(c.phone).trim()
        })).filter(c => c.name || c.phone)
      : [];
    return out;
  }

  function planHasContent(p) {
    if (!p || typeof p !== 'object' || Array.isArray(p)) return false;
    if (PLAN_TEXT_KEYS.some(k => String(p[k] || '').trim())) return true;
    if (Array.isArray(p.phrases) && p.phrases.some(x => String(x || '').trim())) return true;
    if (Array.isArray(p.contacts) && p.contacts.some(c => c && (String(c.name || '').trim() || String(c.phone || '').trim()))) return true;
    return false;
  }

  /** Локальная настройка алгоритма под пользователя (без ИИ и сети). */
  function defaultLearning() {
    return {
      customTerms: [],      // новые симптомы: ['жар в груди', ...]
      customAliases: [],    // свои слова: [{ alias: 'мутит', term: 'тошнота' }]
      mutedTerms: [],       // отключённые симптомы: ['тошнота', ...]
      hiddenQuestions: [],  // скрытые авто-вопросы: [{ key, text }]
      dismissedWords: [],   // отклонённые подсказки слов из дневника
      customTags: {         // свои варианты в чипах записи дня
        moodTags: [],       // что повлияло на настроение
        complaints: []      // темы в блоке «Жалобы»
      },
      hiddenTags: {         // скрытые стандартные варианты в чипах записи дня
        moodTags: [],
        complaints: []
      }
    };
  }

  function cleanTags(list) {
    const seen = new Set();
    const out = [];
    (Array.isArray(list) ? list : []).forEach(x => {
      if (typeof x !== 'string') return;
      const t = x.trim();
      const key = t.toLowerCase();
      if (!t || seen.has(key)) return;
      seen.add(key);
      out.push(t);
    });
    return out;
  }

  function buildLearning(raw) {
    const l = defaultLearning();
    if (!raw || typeof raw !== 'object') return l;
    l.customTerms = Array.isArray(raw.customTerms)
      ? raw.customTerms.filter(x => typeof x === 'string' && x.trim()).map(x => x.trim()) : [];
    l.customAliases = Array.isArray(raw.customAliases)
      ? raw.customAliases.filter(x => x && typeof x.alias === 'string' && typeof x.term === 'string' && x.alias.trim() && x.term.trim())
          .map(x => ({ alias: x.alias.trim(), term: x.term.trim() })) : [];
    l.mutedTerms = Array.isArray(raw.mutedTerms)
      ? raw.mutedTerms.filter(x => typeof x === 'string' && x.trim()).map(x => x.trim()) : [];
    l.hiddenQuestions = Array.isArray(raw.hiddenQuestions)
      ? raw.hiddenQuestions.map(x => typeof x === 'string'
          ? { key: x, text: x } : (x && x.key ? { key: String(x.key), text: String(x.text || x.key) } : null))
          .filter(Boolean) : [];
    l.dismissedWords = Array.isArray(raw.dismissedWords)
      ? raw.dismissedWords.filter(x => typeof x === 'string' && x.trim()).map(x => x.trim()) : [];
    const ct = raw.customTags && typeof raw.customTags === 'object' && !Array.isArray(raw.customTags) ? raw.customTags : {};
    // старые группы «Тревога: причины», «Тревога: в теле», «Проявления» теперь живут в «Жалобах»
    const legacyCustom = [].concat(
      Array.isArray(raw.customSymptoms) ? raw.customSymptoms : [],
      Array.isArray(ct.anxietyTags) ? ct.anxietyTags : [],
      Array.isArray(ct.anxietyBody) ? ct.anxietyBody : []
    );
    l.customTags = {
      moodTags: cleanTags(ct.moodTags),
      complaints: cleanTags([].concat(Array.isArray(ct.complaints) ? ct.complaints : [], legacyCustom))
    };
    const ht = raw.hiddenTags && typeof raw.hiddenTags === 'object' && !Array.isArray(raw.hiddenTags) ? raw.hiddenTags : {};
    const legacyHidden = [].concat(
      Array.isArray(raw.hiddenSymptoms) ? raw.hiddenSymptoms : [],
      Array.isArray(ht.anxietyTags) ? ht.anxietyTags : [],
      Array.isArray(ht.anxietyBody) ? ht.anxietyBody : []
    );
    l.hiddenTags = {
      moodTags: cleanTags(ht.moodTags),
      complaints: cleanTags([].concat(Array.isArray(ht.complaints) ? ht.complaints : [], legacyHidden))
    };
    return l;
  }

  function defaultTriad() {
    return {
      cbt: { thought: '', emotion: '', behavior: '' },
      act: { openness: '', awareness: '', action: '' }
    };
  }

  function normalizeTriad(raw) {
    const out = defaultTriad();
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    for (const mode of ['cbt', 'act']) {
      const src = raw[mode];
      if (!src || typeof src !== 'object' || Array.isArray(src)) continue;
      for (const key of Object.keys(out[mode])) {
        out[mode][key] = typeof src[key] === 'string' ? src[key] : (src[key] == null ? '' : String(src[key]));
      }
    }
    return out;
  }

  /** «Точка выбора» (АСТ): куда я двигаюсь — от жизни, которой хочу жить, или к ней. */
  function defaultChoicePoint() {
    return {
      hooks: [],        // что сажает на крючок: Прошлое, Будущее, История о себе…
      thoughts: '',     // мысли
      feelings: '',     // чувства и ощущения
      strategies: '',   // что делаю, чтобы избежать
      works: '',        // работает ли это в долгосрочной перспективе: 'да' | 'нет'
      fearPast: '',     // страх перед прошлым неприятным опытом: 'да' | 'нет'
      values: '',       // ценности: каким человеком хочу быть
      actions: '',      // ценностные действия
      goals: '',        // цели
      skills: '',       // навыки / сильные стороны
      problem: '',      // вызов / проблема
      context: ''       // ситуация / контекст
    };
  }

  const CHOICE_TEXT_KEYS = ['thoughts', 'feelings', 'strategies', 'values', 'actions', 'goals', 'skills', 'problem', 'context'];

  function normalizeChoicePoint(raw) {
    const out = defaultChoicePoint();
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    out.hooks = Array.isArray(raw.hooks)
      ? raw.hooks.filter(x => typeof x === 'string' && x.trim()).map(x => x.trim())
      : [];
    for (const key of CHOICE_TEXT_KEYS) {
      out[key] = typeof raw[key] === 'string' ? raw[key] : (raw[key] == null ? '' : String(raw[key]));
    }
    out.works = raw.works === 'да' || raw.works === 'нет' ? raw.works : '';
    out.fearPast = raw.fearPast === 'да' || raw.fearPast === 'нет' ? raw.fearPast : '';
    return out;
  }

  /* ---------- Приёмы у врача (отдельно от дневника) ---------- */

  const VISIT_TEXT_KEYS = ['doctor', 'changes', 'said', 'next'];

  function blankVisit(date) {
    return {
      id: U.uid(),
      date: U.isISODate(date) ? date : U.todayISO(),
      doctor: '',
      changes: '', // что изменили в лечении
      said: '',    // что сказал врач
      next: ''     // следующие шаги
    };
  }

  function visitHasContent(v) {
    return !!v && VISIT_TEXT_KEYS.some(k => String(v[k] || '').trim());
  }

  function normalizeVisit(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const date = typeof raw.date === 'string' && U.isISODate(raw.date) ? raw.date : '';
    if (!date) return null;
    const out = { id: raw.id != null && String(raw.id).trim() ? String(raw.id) : U.uid(), date };
    for (const k of VISIT_TEXT_KEYS) out[k] = raw[k] == null ? '' : String(raw[k]);
    return visitHasContent(out) ? out : null;
  }

  function normalizeVisits(raw) {
    if (!Array.isArray(raw)) return [];
    const ids = new Set();
    const out = [];
    for (const item of raw) {
      const v = normalizeVisit(item);
      if (!v) continue;
      if (ids.has(v.id)) v.id = U.uid();
      ids.add(v.id);
      out.push(v);
    }
    return out.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  }

  /* ---------- разбор ситуации (анализ поведенческой цепочки) ---------- */

  const CHAIN_TEXT_KEYS = ['vulnerability', 'event', 'thoughts', 'emotions', 'body',
    'urge', 'action', 'consequences', 'skill', 'next'];

  function blankChain(date) {
    const out = { id: '', date: date || U.todayISO(), createdAt: null };
    for (const k of CHAIN_TEXT_KEYS) out[k] = '';
    return out;
  }

  function chainHasContent(c) {
    return !!c && CHAIN_TEXT_KEYS.some(k => String(c[k] || '').trim());
  }

  function normalizeChain(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const date = typeof raw.date === 'string' && U.isISODate(raw.date) ? raw.date : '';
    if (!date) return null;
    const out = {
      id: raw.id != null && String(raw.id).trim() ? String(raw.id) : U.uid(),
      date,
      createdAt: raw.createdAt != null && isFinite(Number(raw.createdAt)) ? Number(raw.createdAt) : null
    };
    for (const k of CHAIN_TEXT_KEYS) out[k] = raw[k] == null ? '' : String(raw[k]);
    return chainHasContent(out) ? out : null;
  }

  function normalizeChains(raw) {
    if (!Array.isArray(raw)) return [];
    const ids = new Set();
    const out = [];
    for (const item of raw) {
      const c = normalizeChain(item);
      if (!c) continue;
      if (ids.has(c.id)) c.id = U.uid();
      ids.add(c.id);
      out.push(c);
    }
    return out.sort((a, b) =>
      (a.date < b.date ? 1 : a.date > b.date ? -1 : 0) ||
      (Number(b.createdAt || 0) - Number(a.createdAt || 0)));
  }

  /** Оценка 0–5 целым числом; пусто/мусор → null. */
  function score05(v) {
    const n = typeof v === 'number' ? v : parseFloat(v);
    if (!isFinite(n)) return null;
    return U.clamp(Math.round(n), 0, 5);
  }

  function blankScores(defs) {
    const out = {};
    defs.forEach(d => { out[d.key] = null; });
    return out;
  }

  function normalizeScores(raw, defs) {
    const out = {};
    const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    defs.forEach(d => { out[d.key] = score05(src[d.key]); });
    return out;
  }

  function normalizeActs(raw) {
    const out = {};
    const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    urges.forEach(d => { out[d.key] = !!src[d.key]; });
    return out;
  }

  function blankEntry(date) {
    return {
      date: date,
      mood: null,
      moodWhy: '',
      moodTags: [],
      moodEffects: {},     // { 'сон': { dir: 'better'|'worse'|'mixed', text: 'поспал 4 часа' } }
      anxiety: null,
      anxietyWhy: '',
      anxietyThoughts: '', // мягкий вопрос: какие мысли приходят в голову
      anxietyHelp: '',     // мягкий вопрос: что могло бы немного помочь
      anxietyTags: [],     // устаревшее поле (мигрирует в complaints)
      anxietyBody: [],     // устаревшее поле (мигрирует в complaints)
      complaints: [],      // выбранные темы жалоб (единая группа)
      complaintDetails: {}, // { 'деньги': 'их мало' } — пояснение к теме
      symptoms: [],        // устаревшее поле (мигрирует в complaints)
      symptomDetails: {},  // устаревшее поле (мигрирует в complaintDetails)
      energy: null,
      irritability: null,
      emotions: blankScores(emotions), // 0–5: стыд, гнев, страх, грусть, пустота, радость
      urges: blankScores(urges),       // 0–5: суицид, самоповреждение, вещества
      urgeActs: normalizeActs({}),     // было ли действие по каждому порыву
      skillsUsed: [],                  // навыки, которые помогли сегодня
      appetite: '',
      panic: false,
      panicNote: '',
      psychotic: false,          // были ли психотические симптомы
      psychoticNote: '',         // когда и какие именно
      psychoticDuration: '',     // сколько длилось (один из psychoticDurations)
      psychoticNight: false,     // было ночью или без сна
      sleep: { hours: null, bed: '', wake: '', awakenings: null, remember: '', dream: '', quality: null },
      meds: [],           // [{id, name, dose, time, effect}]
      good: [],           // ['...']
      goodStarred: [],    // тексты хороших моментов, выделенных ★
      triad: defaultTriad(), // КПТ / АСТ триада дня
      choicePoint: defaultChoicePoint(), // «Точка выбора» (АСТ)
      diary: '',
      questions: [],      // ['...']
      updatedAt: null
    };
  }

  /** Дополняет старую/неполную запись недостающими полями. */
  function normalizeEntry(e, date) {
    const b = blankEntry(date || (e && e.date) || U.todayISO());
    if (!e || typeof e !== 'object') return b;
    const out = Object.assign({}, b, e);
    out.sleep = Object.assign({}, b.sleep, e.sleep || {});
    // если указаны время засыпания и пробуждения, а часы сна пустые — посчитаем сами
    if (out.sleep.hours == null) {
      const dur = U.sleepDuration(out.sleep.bed, out.sleep.wake);
      if (dur) out.sleep.hours = dur.hours;
    }
    out.moodTags = Array.isArray(e.moodTags) ? e.moodTags.slice() : [];
    // как каждая выбранная тема повлияла на настроение (v25)
    out.moodEffects = {};
    if (e.moodEffects && typeof e.moodEffects === 'object' && !Array.isArray(e.moodEffects)) {
      for (const key of Object.keys(e.moodEffects)) {
        const val = e.moodEffects[key];
        if (!val || typeof val !== 'object' || Array.isArray(val)) continue;
        const k = key.trim();
        const dir = typeof val.dir === 'string' && MOOD_DIR_KEYS.includes(val.dir) ? val.dir : '';
        const text = val.text == null ? '' : String(val.text).trim();
        if (k && (dir || text)) out.moodEffects[k] = { dir, text };
      }
    }
    // единый список жалоб: новые complaints + старые группы (причины, тело, проявления)
    const complaintSeen = new Set();
    out.complaints = [];
    const pushComplaint = x => {
      const t = typeof x === 'string' ? x.trim() : '';
      const key = t.toLowerCase();
      if (!t || complaintSeen.has(key)) return;
      complaintSeen.add(key);
      out.complaints.push(t);
    };
    [e.complaints, e.anxietyTags, e.anxietyBody, e.symptoms].forEach(list => {
      if (Array.isArray(list)) list.forEach(pushComplaint);
    });
    out.anxietyTags = [];
    out.anxietyBody = [];
    out.symptoms = [];
    out.complaintDetails = {};
    if (e.complaintDetails && typeof e.complaintDetails === 'object' && !Array.isArray(e.complaintDetails)) {
      for (const key of Object.keys(e.complaintDetails)) {
        const val = e.complaintDetails[key];
        const k = key.trim();
        const text = val == null ? '' : String(val).trim();
        if (k && text) out.complaintDetails[k] = text;
      }
    }
    // старые пояснения «почему / как» переносим в пояснение к теме жалобы
    if (e.symptomDetails && typeof e.symptomDetails === 'object' && !Array.isArray(e.symptomDetails)) {
      for (const key of Object.keys(e.symptomDetails)) {
        const d = e.symptomDetails[key];
        if (!d || typeof d !== 'object' || Array.isArray(d)) continue;
        const why = d.why == null ? '' : String(d.why).trim();
        const how = d.how == null ? '' : String(d.how).trim();
        const text = [why, how].filter(Boolean).join('; ');
        const k = key.trim();
        if (!k || !text) continue;
        out.complaintDetails[k] = out.complaintDetails[k] ? out.complaintDetails[k] + '; ' + text : text;
      }
    }
    out.symptomDetails = {};
    out.meds = Array.isArray(e.meds)
      ? e.meds.map(m => {
          const src = m && typeof m === 'object' && !Array.isArray(m) ? m : {};
          const id = src.id != null && String(src.id).trim() ? String(src.id) : U.uid();
          return {
            id,
            name: src.name == null ? '' : String(src.name),
            dose: src.dose == null ? '' : String(src.dose),
            time: src.time == null ? '' : String(src.time),
            effect: src.effect == null ? '' : String(src.effect)
          };
        })
      : [];
    out.good = [];
    out.goodStarred = [];
    const starred = new Set(Array.isArray(e.goodStarred)
      ? e.goodStarred.filter(x => typeof x === 'string').map(x => x.trim()).filter(Boolean) : []);
    if (Array.isArray(e.good)) {
      for (const g of e.good) {
        let text = '';
        if (typeof g === 'string') text = g;
        else if (g && typeof g === 'object') {
          text = typeof g.text === 'string' ? g.text : '';
          if (g.star) starred.add(text.trim());
        }
        text = text.trim();
        if (!text) continue;
        out.good.push(text);
        if (starred.has(text) && !out.goodStarred.includes(text)) out.goodStarred.push(text);
      }
    }
    out.triad = normalizeTriad(e.triad);
    out.choicePoint = normalizeChoicePoint(e.choicePoint);
    out.questions = Array.isArray(e.questions) ? e.questions.slice() : [];
    out.anxietyWhy = typeof e.anxietyWhy === 'string' ? e.anxietyWhy : (e.anxietyWhy == null ? '' : String(e.anxietyWhy));
    out.anxietyThoughts = typeof e.anxietyThoughts === 'string' ? e.anxietyThoughts : (e.anxietyThoughts == null ? '' : String(e.anxietyThoughts));
    out.anxietyHelp = typeof e.anxietyHelp === 'string' ? e.anxietyHelp : (e.anxietyHelp == null ? '' : String(e.anxietyHelp));
    out.psychotic = !!e.psychotic;
    out.psychoticNote = typeof e.psychoticNote === 'string' ? e.psychoticNote : (e.psychoticNote == null ? '' : String(e.psychoticNote));
    out.psychoticDuration = typeof e.psychoticDuration === 'string' ? e.psychoticDuration.trim() : '';
    out.psychoticNight = !!e.psychoticNight;
    // состояние: эмоции и порывы 0–5, действия и использованные навыки
    out.emotions = normalizeScores(e.emotions, emotions);
    out.urges = normalizeScores(e.urges, urges);
    out.urgeActs = normalizeActs(e.urgeActs);
    out.skillsUsed = cleanTags(e.skillsUsed);
    return out;
  }

  const store = {
    KEY, VERSION,
    state: null,
    loadCorrupt: false, // true, если при запуске сохранённые данные не прочитались

    load() {
      let raw = null;
      try { raw = localStorage.getItem(KEY); } catch (e) { raw = null; }
      this.loadCorrupt = false;
      if (!raw) { this.state = defaultState(); return this.state; }
      try {
        const parsed = JSON.parse(raw);
        this.state = this.migrate(parsed);
      } catch (e) {
        console.error('Не удалось прочитать сохранённые данные', e);
        // не теряем исходный текст: кладём его в резервный ключ, пока пользователь не решит, что делать
        try { localStorage.setItem(KEY + '.broken', raw); } catch (e2) { /* нет места — хотя бы не перезаписываем основной ключ */ }
        this.loadCorrupt = true;
        this.state = defaultState();
      }
      return this.state;
    },

    /** Убираем флаг повреждения и резервную копию; startFresh — начать с чистого листа (стереть и основной ключ). */
    clearCorrupt(startFresh) {
      this.loadCorrupt = false;
      try { localStorage.removeItem(KEY + '.broken'); } catch (e) { /* нечего удалять */ }
      if (startFresh) {
        try { localStorage.removeItem(KEY); } catch (e) { /* нечего удалять */ }
      }
    },

    migrate(parsed) {
      const s = defaultState();
      if (!parsed || typeof parsed !== 'object') return s;
      s.createdAt = parsed.createdAt || s.createdAt;
      s.settings = Object.assign(s.settings, parsed.settings || {});
      s.learning = buildLearning(parsed.learning);
      const rawMeds = parsed.settings && parsed.settings.meds;
      const medIds = new Set();
      s.settings.meds = Array.isArray(rawMeds)
        ? rawMeds.filter(m => m && typeof m === 'object').map(m => {
            let id = m.id != null ? String(m.id) : '';
            if (!id || medIds.has(id)) id = U.uid();
            medIds.add(id);
            return { id, name: String(m.name || ''), dose: String(m.dose || '') };
          }).filter(m => m.name.trim() || m.dose.trim())
        : [];
      const entries = parsed.entries && typeof parsed.entries === 'object' && !Array.isArray(parsed.entries) ? parsed.entries : {};
      for (const date of Object.keys(entries)) {
        if (!U.isISODate(date)) continue;
        const raw = entries[date];
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) continue;
        const out = normalizeEntry(raw, date);
        const hasData = D.analyze && D.analyze.hasContent ? D.analyze.hasContent(out) : true;
        if (!hasData) continue; // пустые записи (даже со старой отметкой updatedAt) не храним
        if (!out.updatedAt) out.updatedAt = Date.now();
        s.entries[date] = out;
      }
      s.visits = normalizeVisits(parsed.visits);
      s.chains = normalizeChains(parsed.chains);
      s.plan = normalizePlan(parsed.plan);
      return s;
    },

    save() {
      try {
        localStorage.setItem(KEY, JSON.stringify(this.state));
        this.lastSaveOk = true;
        return true;
      } catch (e) {
        console.error('Не удалось сохранить', e);
        this.lastSaveOk = false;
        D.toast && D.toast('Не удалось сохранить — возможно, закончилось место');
        return false;
      }
    },

    entry(date) {
      const e = this.state.entries[date];
      return e ? normalizeEntry(e, date) : blankEntry(date);
    },

    hasEntry(date) {
      const e = this.state.entries[date];
      return !!e && !!e.updatedAt;
    },

    setEntry(entry) {
      entry.updatedAt = Date.now();
      this.state.entries[entry.date] = entry;
      this.save();
      return entry;
    },

    deleteEntry(date) {
      delete this.state.entries[date];
      this.save();
    },

    /* ---------- приёмы у врача ---------- */

    /** Все приёмы, новые сначала. */
    visits() {
      return normalizeVisits(this.state.visits);
    },

    /** Сохранить приём; пустой (без текста) — удалить, если он был. */
    saveVisit(visit) {
      if (!visit || typeof visit !== 'object') return false;
      const list = Array.isArray(this.state.visits) ? this.state.visits : [];
      const idx = list.findIndex(v => v && v.id === visit.id);
      const hasText = VISIT_TEXT_KEYS.some(k => String(visit[k] || '').trim());
      if (!hasText) {
        if (idx >= 0) { list.splice(idx, 1); this.state.visits = list; this.save(); }
        return false;
      }
      const nv = normalizeVisit(visit);
      if (!nv) return false; // дата ещё не введена — ничего не трогаем
      if (idx >= 0) list[idx] = nv;
      else list.push(nv);
      this.state.visits = list;
      this.save();
      return true;
    },

    deleteVisit(id) {
      this.state.visits = (this.state.visits || []).filter(v => v && v.id !== id);
      this.save();
    },

    /* ---------- разбор ситуации ---------- */

    /** Все разборы, новые сначала. */
    chains() {
      return normalizeChains(this.state.chains);
    },

    /** Сохранить разбор; пустой (без текста) — удалить, если он уже был. */
    saveChain(chain) {
      if (!chain || typeof chain !== 'object') return false;
      const list = Array.isArray(this.state.chains) ? this.state.chains.slice() : [];
      const idx = list.findIndex(c => c && c.id === chain.id);
      const nc = normalizeChain(chain);
      if (!nc) {
        if (idx >= 0) {
          list.splice(idx, 1);
          this.state.chains = list;
          this.save();
        }
        return false;
      }
      if (idx >= 0) list[idx] = nc;
      else list.push(nc);
      this.state.chains = list;
      this.save();
      return true;
    },

    /** Заменить список разборов целиком (удобно для автосохранения формы). */
    setChains(list) {
      this.state.chains = normalizeChains(list);
      this.save();
      return this.state.chains;
    },

    deleteChain(id) {
      this.state.chains = (this.state.chains || []).filter(c => c && c.id !== id);
      this.save();
    },

    /* ---------- план на трудный момент ---------- */

    plan() {
      return normalizePlan(this.state.plan);
    },

    savePlan(plan) {
      this.state.plan = normalizePlan(plan);
      this.save();
      return this.state.plan;
    },

    /** Даты записей, по убыванию. Одна и та же выборка для dates() и count(). */
    dates() {
      return Object.keys(this.state.entries).filter(d => this.hasEntry(d)).sort().reverse();
    },

    /** Записи за последние n дней (включая сегодня), по возрастанию даты. */
    range(days) {
      const to = U.todayISO();
      const from = U.addDays(to, -(days - 1));
      return this.dates()
        .filter(d => d >= from && d <= to)
        .sort()
        .map(d => normalizeEntry(this.state.entries[d], d));
    },

    count() { return this.dates().length; },

    settings() { return this.state.settings; },

    learning() {
      if (!this.state.learning) this.state.learning = defaultLearning();
      return this.state.learning;
    },

    exportJSON() {
      return JSON.stringify({
        app: 'mood-diary',
        exportedAt: new Date().toISOString(),
        data: this.state
      }, null, 2);
    },

    /** Таблица всех записей для Excel / Google Таблиц: CSV с BOM, разделитель «;». */
    exportCSV() {
      const header = ['Дата', 'Настроение', 'Тревога', 'Энергия', 'Раздражительность',
        'Сон (ч)', 'Качество сна', 'Пробуждения', 'Лёг', 'Встал', 'Аппетит', 'Паника',
        'Лекарства', 'Жалобы', 'Темы настроения', 'Хорошие моменты', 'Дневник', 'Вопросы врачу',
        'Порыв: мысли о смерти', 'Порыв: навредить себе', 'Порыв: вещества', 'Было действие',
        'Стыд', 'Гнев', 'Страх', 'Грусть', 'Пустота', 'Радость', 'Навыки'];
      const clean = v => String(v == null ? '' : v).replace(/\r?\n/g, ' ').replace(/\s+/g, ' ').trim();
      const cell = v => {
        const s = clean(v);
        return /[";]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
      };
      const numCell = v => (typeof v === 'number' && isFinite(v) ? String(v) : '');
      const hoursCell = v => (typeof v === 'number' && isFinite(v) ? String(v).replace('.', ',') : '');
      const rows = [header];
      const dates = this.dates().slice().reverse(); // по возрастанию даты
      for (const d of dates) {
        const e = normalizeEntry(this.state.entries[d], d);
        const meds = (e.meds || []).map(m =>
          [m.name, m.dose, m.time].map(clean).filter(Boolean).join(' ')).filter(Boolean).join(', ');
        const complaints = (e.complaints || []).map(c => {
          const detail = e.complaintDetails && e.complaintDetails[c] ? clean(e.complaintDetails[c]) : '';
          return detail ? c + ': ' + detail : c;
        }).join('; ');
        const moodTagsCell = (e.moodTags || []).map(t => {
          const fx = e.moodEffects && e.moodEffects[t];
          if (!fx) return t;
          const dir = fx.dir && U.MOOD_DIR_LABELS[fx.dir] ? ' (' + U.MOOD_DIR_LABELS[fx.dir] + ')' : '';
          const text = fx.text ? (dir ? ': ' : ' — ') + fx.text : '';
          return t + dir + text;
        }).join('; ');
        rows.push([
          d,
          numCell(e.mood),
          numCell(e.anxiety),
          numCell(e.energy),
          numCell(e.irritability),
          hoursCell(e.sleep && e.sleep.hours),
          numCell(e.sleep && e.sleep.quality),
          numCell(e.sleep && e.sleep.awakenings),
          e.sleep && e.sleep.bed,
          e.sleep && e.sleep.wake,
          e.appetite,
          e.panic ? 'да' : '',
          meds,
          complaints,
          moodTagsCell,
          (e.good || []).join('; '),
          e.diary,
          (e.questions || []).join('; '),
          numCell(e.urges && e.urges.suicide),
          numCell(e.urges && e.urges.selfharm),
          numCell(e.urges && e.urges.substances),
          urges.filter(u => e.urgeActs && e.urgeActs[u.key]).map(u => u.act).join('; '),
          numCell(e.emotions && e.emotions.shame),
          numCell(e.emotions && e.emotions.anger),
          numCell(e.emotions && e.emotions.fear),
          numCell(e.emotions && e.emotions.sadness),
          numCell(e.emotions && e.emotions.emptiness),
          numCell(e.emotions && e.emotions.joy),
          (e.skillsUsed || []).join('; ')
        ]);
      }
      return '\ufeff' + rows.map(r => r.map(cell).join(';')).join('\r\n') + '\r\n';
    },

    importJSON(text) {
      const parsed = JSON.parse(text);
      const data = parsed && parsed.data ? parsed.data : parsed;
      if (!data || typeof data !== 'object' || !data.entries ||
          typeof data.entries !== 'object' || Array.isArray(data.entries)) {
        throw new Error('Это не файл дневника');
      }
      const prev = this.state;
      const prevOk = this.lastSaveOk;
      this.state = this.migrate(data);
      if (!this.save()) {
        // не хватило места: возвращаем старые данные, чтобы не потерять их молча
        this.state = prev;
        this.lastSaveOk = prevOk;
        throw new Error('Не хватило места в памяти браузера — бэкап не загружен, старые записи остались на месте');
      }
      this.clearCorrupt();
      return this.count();
    },

    clearAll() {
      this.state = defaultState();
      this.save();
    }
  };

  D.store = store;
  D.data = {
    moodTags, complaintTags, appetites, dreamMemory, psychoticDurations, choiceHooks,
    urges, emotions, dbtSkills,
    sideEffectTerms, sideEffectAliases,
    blankEntry, normalizeEntry,
    blankVisit, normalizeVisit,
    blankChain, normalizeChain, chainHasContent,
    blankPlan: defaultPlan, normalizePlan, planHasContent
  };
})();
