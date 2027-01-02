/* Хранение данных. Всё лежит в localStorage на этом устройстве, никуда не отправляется.
 * Объединённая версия: дневник состояния + навыки и опоры. */
(function () {
  'use strict';
  const D = (window.D = window.D || {});
  const U = D.util;

  const KEY = 'mooddiary.v1';
  const LEGACY_KEY = 'navyki.v1';
  const VERSION = 2;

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
    { key: 'suicide', label: 'Мысли о смерти или причинении вреда себе', act: 'Было действие: попытка или подготовка', short: 'Мысли о смерти' },
    { key: 'selfharm', label: 'Порыв навредить себе', act: 'Было действие: нанёс(ла) себе вред', short: 'Навредить себе' },
    { key: 'substances', label: 'Тяга к алкоголю или веществам', act: 'Употреблял(а) алкоголь или вещества', short: 'Выпить / употребить' },
    { key: 'quit', label: 'Всё бросить', act: '', short: 'Всё бросить' }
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

  const FALLBACK_SKILL_IDS = ['wise', 'observe', 'describe', 'participate', 'nonjudge', 'onething',
    'effective', 'stop', 'tipp', 'distract', 'soothe', 'improve', 'proscons', 'accept', 'opposite',
    'facts', 'please', 'dearman', 'give', 'fast', 'goodexp', 'structure', 'control'];

  function diarySkillIds() {
    const list = D.content && Array.isArray(D.content.DIARY_SKILLS) ? D.content.DIARY_SKILLS : null;
    if (list && list.length) return list.map(s => s.id);
    return FALLBACK_SKILL_IDS;
  }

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

  function defaultSettings() {
    return {
      name: '',
      theme: 'auto',
      reportDays: 14,
      reportCompact: false,
      introDone: false,
      largeFont: false,
      simpleView: false,
      triadMode: 'cbt',
      meds: []
    };
  }

  function defaultState() {
    return {
      version: VERSION,
      createdAt: new Date().toISOString(),
      settings: defaultSettings(),
      entries: {},
      visits: [],
      chains: [],
      plan: defaultPlan(),
      learning: defaultLearning(),
      ground: defaultGround(),
      custom: {}
    };
  }

  /* ---------- План на трудный момент ---------- */

  function defaultPlan() {
    return {
      signs: '',
      steps: '',
      helps: '',
      notHelps: '',
      people: '',
      pros: '',
      remove: '',
      reasons: '',
      places: [],
      phrases: [],
      contacts: []
    };
  }

  const PLAN_TEXT_KEYS = ['signs', 'steps', 'helps', 'notHelps', 'people', 'pros', 'remove', 'reasons'];
  const PLAN_HYBRID_KEYS = ['signs', 'helps', 'reasons'];

  function cleanTags(list) {
    const seen = new Set();
    const out = [];
    (Array.isArray(list) ? list : []).forEach(x => {
      if (typeof x !== 'string') return;
      const t = x.trim();
      const key = U.tagKey(t);
      if (!t || seen.has(key)) return;
      seen.add(key);
      out.push(t);
    });
    return out;
  }

  /** Список строк без дублей (как в «Навыках и опорах»). */
  function strList(arr, limit) {
    if (!Array.isArray(arr)) return [];
    const out = [];
    const seen = {};
    for (const v of arr) {
      const s = String(v == null ? '' : v).trim().slice(0, 200);
      if (!s) continue;
      const k = U.tagKey(s);
      if (seen[k]) continue;
      seen[k] = true;
      out.push(s);
      if (limit && out.length >= limit) break;
    }
    return out;
  }

  function normalizeContact(c) {
    if (!c || typeof c !== 'object' || Array.isArray(c)) return null;
    const name = c.name == null ? '' : String(c.name).trim().slice(0, 80);
    const phone = c.phone == null ? '' : String(c.phone).trim().slice(0, 40);
    // совсем пустую строку контакта не храним: в форме она добавляется кнопкой
    if (!name && !phone) return null;
    return { name, phone };
  }

  function normalizePlan(raw) {
    const out = defaultPlan();
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    for (const k of PLAN_TEXT_KEYS) {
      if (PLAN_HYBRID_KEYS.indexOf(k) >= 0 && Array.isArray(raw[k])) out[k] = cleanTags(raw[k]);
      else out[k] = raw[k] == null ? '' : String(raw[k]);
    }
    out.places = Array.isArray(raw.places) ? cleanTags(raw.places)
      : (raw.places == null ? [] : cleanTags(String(raw.places).split(/\n|;/)));
    out.phrases = cleanTags(raw.phrases);
    out.contacts = Array.isArray(raw.contacts)
      ? raw.contacts.map(normalizeContact).filter(Boolean).slice(0, 20)
      : [];
    return out;
  }

  function planHasContent(p) {
    if (!p || typeof p !== 'object' || Array.isArray(p)) return false;
    const has = v => Array.isArray(v) ? v.some(x => String(x || '').trim()) : !!String(v == null ? '' : v).trim();
    if (PLAN_TEXT_KEYS.some(k => has(p[k]))) return true;
    if (Array.isArray(p.places) && p.places.some(x => String(x || '').trim())) return true;
    if (Array.isArray(p.phrases) && p.phrases.some(x => String(x || '').trim())) return true;
    if (Array.isArray(p.contacts) && p.contacts.some(c => c && (String(c.name || '').trim() || String(c.phone || '').trim()))) return true;
    return false;
  }

  /* ---------- Опоры ---------- */

  function defaultGround() {
    return {
      core: '',
      coreWords: [],
      counter: [],
      growth: '',
      beliefsBad: [],
      beliefsGood: [],
      evidence: '',
      thenNow: { then: '', now: '' },
      signals: '',
      pushes: [],
      affirm: [],
      stage: '',
      lovePairs: {},
      stressPlan: {},
      doctorQs: {},
      letter: ''
    };
  }

  function normalizeGround(raw) {
    const g = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    const out = {
      core: typeof g.core === 'string' ? g.core.slice(0, 2000) : '',
      coreWords: strList(g.coreWords, 20),
      counter: strList(g.counter, 20),
      growth: typeof g.growth === 'string' ? g.growth.slice(0, 3000) : '',
      beliefsBad: strList(g.beliefsBad, 60),
      beliefsGood: strList(g.beliefsGood, 60),
      evidence: typeof g.evidence === 'string' ? g.evidence.slice(0, 4000) : '',
      thenNow: {
        then: g.thenNow && typeof g.thenNow.then === 'string' ? g.thenNow.then.slice(0, 2000) : '',
        now: g.thenNow && typeof g.thenNow.now === 'string' ? g.thenNow.now.slice(0, 2000) : ''
      },
      signals: typeof g.signals === 'string' ? g.signals.slice(0, 2000) : '',
      pushes: Array.isArray(g.pushes) ? g.pushes.map(p => {
        if (!p || typeof p !== 'object') return null;
        const name = String(p.name || '').trim().slice(0, 80);
        if (!name) return null;
        return { name, dir: p.dir === 'back' ? 'back' : 'forward' };
      }).filter(Boolean).slice(0, 30) : [],
      affirm: strList(g.affirm, 30),
      stage: typeof g.stage === 'string' ? g.stage.slice(0, 60) : '',
      lovePairs: g.lovePairs && typeof g.lovePairs === 'object' && !Array.isArray(g.lovePairs) ? g.lovePairs : {},
      stressPlan: g.stressPlan && typeof g.stressPlan === 'object' && !Array.isArray(g.stressPlan) ? g.stressPlan : {},
      doctorQs: g.doctorQs && typeof g.doctorQs === 'object' && !Array.isArray(g.doctorQs) ? g.doctorQs : {},
      letter: typeof g.letter === 'string' ? g.letter.slice(0, 8000) : ''
    };
    for (const k in out.doctorQs) {
      if (out.doctorQs[k]) out.doctorQs[k] = 1;
      else delete out.doctorQs[k];
    }
    for (const k in out.lovePairs) {
      const v = out.lovePairs[k];
      if (typeof v !== 'string') delete out.lovePairs[k];
      else out.lovePairs[k] = v.slice(0, 1200);
    }
    for (const k in out.stressPlan) {
      const v = out.stressPlan[k];
      if (typeof v !== 'string') delete out.stressPlan[k];
      else out.stressPlan[k] = v.slice(0, 1500);
    }
    return out;
  }

  function groundHasContent(g) {
    if (!g || typeof g !== 'object') return false;
    if (g.core || g.growth || g.evidence || g.signals || g.letter || g.stage) return true;
    if (g.thenNow && (g.thenNow.then || g.thenNow.now)) return true;
    for (const k of ['coreWords', 'counter', 'beliefsBad', 'beliefsGood', 'pushes', 'affirm']) {
      if (Array.isArray(g[k]) && g[k].length) return true;
    }
    for (const k of ['lovePairs', 'stressPlan', 'doctorQs']) {
      if (g[k] && typeof g[k] === 'object' && Object.keys(g[k]).length) return true;
    }
    return false;
  }

  function normalizeCustom(raw) {
    const out = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    for (const k in raw) {
      if (!/^[a-z][a-zA-Z0-9]*$/.test(k)) continue;
      const list = strList(raw[k], 60);
      if (list.length) out[k] = list;
    }
    return out;
  }

  /** Локальная настройка алгоритма под пользователя (без ИИ и сети). */
  function defaultLearning() {
    return {
      customTerms: [],
      customAliases: [],
      mutedTerms: [],
      hiddenQuestions: [],
      dismissedWords: [],
      customTags: { moodTags: [], complaints: [] },
      hiddenTags: { moodTags: [], complaints: [] }
    };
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

  function defaultChoicePoint() {
    return {
      hooks: [], thoughts: '', feelings: '', strategies: '', works: '', fearPast: '',
      values: '', actions: '', goals: '', skills: '', problem: '', context: ''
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

  /* ---------- Приёмы у врача ---------- */

  const VISIT_TEXT_KEYS = ['doctor', 'changes', 'said', 'next'];

  function blankVisit(date) {
    return {
      id: U.uid(),
      date: U.isISODate(date) ? date : U.todayISO(),
      doctor: '', changes: '', said: '', next: ''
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

  /* ---------- Разбор ситуации ---------- */

  const CHAIN_TEXT_KEYS = ['vulnerability', 'event', 'thoughts', 'emotions', 'body',
    'urge', 'action', 'consequences', 'skill', 'next',
    'title', 'emotion', 'shortGain', 'longCost', 'outcome'];

  function blankChain(date) {
    const out = {
      id: '', date: U.isISODate(date) ? date : U.todayISO(), createdAt: null, updatedAt: null,
      vulnerability: '', event: '', thoughts: '', emotions: '', emotion: '',
      body: '', urge: '', action: '', consequences: '', shortGain: '', longCost: '',
      skill: '', next: '', outcome: '', title: '',
      triggers: [], vuln: [], emotionKind: '', defenses: []
    };
    return out;
  }

  function chainHasContent(c) {
    if (!c) return false;
    if (CHAIN_TEXT_KEYS.some(k => String(c[k] || '').trim())) return true;
    for (const k of ['triggers', 'vuln', 'defenses']) {
      if (Array.isArray(c[k]) && c[k].some(x => String(x || '').trim())) return true;
    }
    if (String(c.emotionKind || '').trim()) return true;
    return false;
  }

  function normalizeChain(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const date = typeof raw.date === 'string' && U.isISODate(raw.date) ? raw.date : U.todayISO();
    const id = raw.id != null && String(raw.id).trim() ? String(raw.id) : U.uid();
    const txt = (v, max) => v == null ? '' : String(v).slice(0, max || 2000);
    const out = {
      id, date,
      createdAt: raw.createdAt != null && isFinite(Number(raw.createdAt)) ? Number(raw.createdAt) : Date.now(),
      updatedAt: raw.updatedAt != null && isFinite(Number(raw.updatedAt)) ? Number(raw.updatedAt) : Date.now(),
      title: txt(raw.title, 120),
      triggers: strList(raw.triggers, 20),
      vuln: strList(raw.vuln, 40),
      vulnerability: txt(raw.vulnerability, 2000),
      event: txt(raw.event),
      thoughts: txt(raw.thoughts),
      emotionKind: raw.emotionKind === 'secondary' ? 'secondary' : (raw.emotionKind === 'primary' ? 'primary' : ''),
      body: txt(raw.body),
      urge: txt(raw.urge),
      action: txt(raw.action),
      shortGain: txt(raw.shortGain, 1500),
      longCost: txt(raw.longCost, 1500),
      defenses: strList(raw.defenses, 20),
      skill: txt(raw.skill, 1000),
      next: txt(raw.next, 1500),
      outcome: txt(raw.outcome, 1000)
    };
    // эмоция: единый текст в emotions и алиас emotion
    const emoTxt = txt(raw.emotions != null && String(raw.emotions).trim() ? raw.emotions : raw.emotion);
    out.emotions = emoTxt;
    out.emotion = emoTxt;
    if (!out.vulnerability && out.vuln.length) out.vulnerability = out.vuln.join(', ');
    out.consequences = txt(raw.consequences);
    if (!out.consequences && (out.shortGain || out.longCost)) {
      out.consequences = [out.shortGain && 'Сразу: ' + out.shortGain, out.longCost && 'Потом: ' + out.longCost]
        .filter(Boolean).join('\n');
    }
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

  /* ---------- Запись дня ---------- */

  /** Оценка 0–5; пусто/мусор/вне диапазона → null. */
  function score05(v) {
    if (v === null || v === undefined || v === '') return null;
    const n = typeof v === 'number' ? v : Number(String(v).trim());
    if (!isFinite(n) || n < 0 || n > 5) return null;
    return Math.round(n * 10) / 10;
  }

  function blankScores(defs) {
    const out = {};
    defs.forEach(d => { out[d.key || d.id] = null; });
    return out;
  }

  function normalizeScores(raw, defs) {
    const out = {};
    const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    defs.forEach(d => {
      const key = d.key || d.id;
      out[key] = score05(src[key]);
    });
    return out;
  }

  function normalizeActs(raw) {
    const out = {};
    const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    urges.forEach(d => { out[d.key] = !!src[d.key]; });
    return out;
  }

  function defaultControl() {
    return { stress: null, shortEff: null, longEff: null, anxiety: null, suiIdeas: null, sideEff: null };
  }

  function normalizeControl(raw) {
    const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    return {
      stress: score05(src.stress),
      shortEff: score05(src.shortEff),
      longEff: score05(src.longEff),
      anxiety: score05(src.anxiety),
      suiIdeas: score05(src.suiIdeas),
      sideEff: score05(src.sideEff)
    };
  }

  function normalizeSkillMap(raw) {
    const out = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    for (const id of diarySkillIds()) {
      const v = raw[id];
      if (v === null || v === undefined || v === '') continue;
      const n = Number(v);
      if (!isFinite(n) || n < 0 || n > 7 || Math.round(n) !== n) continue;
      out[id] = n;
    }
    return out;
  }

  function blankEntry(date) {
    return {
      date: date,
      mood: null,
      moodWhy: '',
      moodTags: [],
      moodEffects: {},
      anxiety: null,
      anxietyWhy: '',
      anxietyThoughts: '',
      anxietyHelp: '',
      anxietyTags: [],
      anxietyBody: [],
      complaints: [],
      complaintDetails: {},
      symptoms: [],
      symptomDetails: {},
      energy: null,
      irritability: null,
      emotions: blankScores(emotions),
      urges: blankScores(urges),
      urgeActs: normalizeActs({}),
      skillsUsed: [],
      vuln: [],
      skills: {},
      helped: [],
      control: defaultControl(),
      selfharm: null,
      medsTaken: null,
      appetite: '',
      panic: false,
      panicNote: '',
      psychotic: false,
      psychoticNote: '',
      psychoticDuration: '',
      psychoticNight: false,
      sleep: { hours: null, bed: '', wake: '', awakenings: null, remember: '', dream: '', quality: null },
      meds: [],
      good: [],
      goodStarred: [],
      triad: defaultTriad(),
      choicePoint: defaultChoicePoint(),
      diary: '',
      note: '',
      questions: [],
      updatedAt: null
    };
  }

  function entryHasContent(e) {
    if (!e || typeof e !== 'object') return false;
    if (D.analyze && D.analyze.hasContent && D.analyze.hasContent(e)) return true;
    if (strList(e.vuln).length || strList(e.helped).length) return true;
    if (e.medsTaken || e.selfharm) return true;
    if (e.skills && typeof e.skills === 'object') {
      for (const k in e.skills) if (e.skills[k] != null && e.skills[k] !== '') return true;
    }
    if (e.control) {
      for (const k in e.control) if (e.control[k] != null) return true;
    }
    if ((e.good || []).some(x => x && (typeof x === 'string' ? x.trim() : x.text && x.text.trim()))) return true;
    if (e.diary && String(e.diary).trim()) return true;
    if ((e.meds || []).length) return true;
    return false;
  }

  function normalizeMeds(e) {
    return Array.isArray(e.meds)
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
  }

  /** Дополняет старую/неполную запись недостающими полями. */
  function normalizeEntry(e, date) {
    const b = blankEntry(date || (e && e.date) || U.todayISO());
    if (!e || typeof e !== 'object') return b;
    const out = Object.assign({}, b, e);
    out.sleep = Object.assign({}, b.sleep, e.sleep || {});
    if (out.sleep.hours == null) {
      const dur = U.sleepDuration(out.sleep.bed, out.sleep.wake);
      if (dur) out.sleep.hours = dur.hours;
    }
    out.moodTags = Array.isArray(e.moodTags) ? e.moodTags.slice() : [];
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
    // единый список жалоб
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
    // лекарства: список из дневника состояния + отметка «принял(а) по расписанию» из ДБТ
    let medsTaken = e.medsTaken === 'yes' || e.medsTaken === 'no' ? e.medsTaken : null;
    if (typeof e.meds === 'string') {
      if (e.meds === 'yes' || e.meds === 'no') medsTaken = e.meds;
      out.meds = [];
    } else {
      out.meds = normalizeMeds(e);
    }
    if (medsTaken === null && e.meds && typeof e.meds === 'object' && e.meds.taken) {
      medsTaken = e.meds.taken === 'yes' || e.meds.taken === 'no' ? e.meds.taken : null;
    }
    out.medsTaken = medsTaken;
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
    // эмоции и порывы 0–5 (старые ключи navyki sad/empty → sadness/emptiness)
    const rawEmo = e.emotions && typeof e.emotions === 'object' && !Array.isArray(e.emotions) ? Object.assign({}, e.emotions) : {};
    if (rawEmo.sad !== undefined && rawEmo.sadness === undefined) rawEmo.sadness = rawEmo.sad;
    if (rawEmo.empty !== undefined && rawEmo.emptiness === undefined) rawEmo.emptiness = rawEmo.empty;
    delete rawEmo.sad;
    delete rawEmo.empty;
    out.emotions = normalizeScores(rawEmo, emotions);
    out.urges = normalizeScores(e.urges, urges);
    out.urgeActs = normalizeActs(e.urgeActs);
    if (Array.isArray(e.urgeAct)) {
      e.urgeAct.forEach(id => { if (id && id in out.urgeActs) out.urgeActs[id] = true; });
    }
    out.skillsUsed = cleanTags(e.skillsUsed);
    // поля из «Навыков и опор»
    out.vuln = strList(e.vuln, 40);
    out.skills = normalizeSkillMap(e.skills);
    out.helped = strList(e.helped, 40);
    out.control = normalizeControl(e.control);
    out.selfharm = e.selfharm === 'yes' || e.selfharm === 'no' ? e.selfharm : null;
    // заметка: diary — основное поле, note — совместимый алиас
    if (typeof e.diary === 'string') out.diary = e.diary;
    else if (typeof e.note === 'string') out.diary = e.note;
    else out.diary = '';
    out.note = out.diary;
    return out;
  }

  /** Копия записи в форме «Дневника и опор» (алиасы meds/note/urgeAct). */
  function dayBridge(e, date) {
    const copy = normalizeEntry(e, date);
    const out = JSON.parse(JSON.stringify(copy));
    const emo = {};
    for (const k in copy.emotions) if (copy.emotions[k] != null) emo[k] = copy.emotions[k];
    const urg = {};
    for (const k in copy.urges) if (copy.urges[k] != null) urg[k] = copy.urges[k];
    out.emotions = emo;
    out.urges = urg;
    out.skills = Object.assign({}, copy.skills);
    out.meds = copy.medsTaken;
    out.note = copy.diary;
    out.urgeAct = Object.keys(copy.urgeActs).filter(k => copy.urgeActs[k]);
    delete out.urgeActs;
    delete out.diary;
    return out;
  }

  /* ---------- legacy navyki ---------- */

  function looksLikeNavyki(parsed) {
    return !!parsed && typeof parsed === 'object' && !Array.isArray(parsed) &&
      parsed.days && typeof parsed.days === 'object' && !Array.isArray(parsed.days) &&
      !('entries' in parsed);
  }

  function migrateLegacyNavyki(raw) {
    const s = defaultState();
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return s;
    if (raw.settings && typeof raw.settings === 'object') {
      const st = raw.settings;
      if (['auto', 'light', 'dark', 'black'].indexOf(st.theme) >= 0) s.settings.theme = st.theme;
      s.settings.largeFont = !!st.largeFont;
      s.settings.introDone = !!st.introDone;
    }
    if (raw.days && typeof raw.days === 'object' && !Array.isArray(raw.days)) {
      for (const iso of Object.keys(raw.days)) {
        if (!U.isISODate(iso)) continue;
        const rd = raw.days[iso];
        if (!rd || typeof rd !== 'object' || Array.isArray(rd)) continue;
        const e = normalizeEntry(rd, iso);
        if (!entryHasContent(e)) continue;
        if (!e.updatedAt) e.updatedAt = typeof rd.updatedAt === 'number' && rd.updatedAt ? rd.updatedAt : Date.now();
        s.entries[iso] = e;
      }
    }
    s.chains = normalizeChains(raw.chains);
    s.plan = normalizePlan(raw.plan);
    s.ground = normalizeGround(raw.ground);
    s.custom = normalizeCustom(raw.custom);
    return s;
  }

  function mergeLegacyNavyki(state, legacy) {
    if (!legacy) return state;
    // дни: добавляем только отсутствующие даты
    for (const iso of Object.keys(legacy.entries || {})) {
      if (!state.entries[iso]) state.entries[iso] = legacy.entries[iso];
    }
    // разборы: по id
    const ids = new Set((state.chains || []).map(c => c.id));
    (legacy.chains || []).forEach(c => { if (!ids.has(c.id)) { state.chains.push(c); ids.add(c.id); } });
    // план, если пуст
    if (!planHasContent(state.plan) && planHasContent(legacy.plan)) state.plan = legacy.plan;
    // опоры
    if (!groundHasContent(state.ground) && groundHasContent(legacy.ground)) state.ground = legacy.ground;
    // свои варианты чипов
    for (const k in legacy.custom || {}) {
      const list = state.custom[k] || (state.custom[k] = []);
      (legacy.custom[k] || []).forEach(v => {
        if (!list.some(x => U.tagKey(x) === U.tagKey(v))) list.push(v);
      });
    }
    return state;
  }

  /* ---------- store ---------- */

  const store = {
    KEY, VERSION,
    state: null,
    lastSaveOk: true,
    loadCorrupt: false,

    load() {
      let raw = null;
      try { raw = localStorage.getItem(KEY); } catch (e) { raw = null; }
      this.loadCorrupt = false;
      let legacy = null;
      try {
        const lraw = localStorage.getItem(LEGACY_KEY);
        if (lraw) {
          const lp = JSON.parse(lraw);
          if (looksLikeNavyki(lp)) legacy = migrateLegacyNavyki(lp);
        }
      } catch (e) { legacy = null; }

      if (!raw) {
        if (legacy) {
          this.state = legacy;
          try { localStorage.setItem(KEY, JSON.stringify(this.state)); this.lastSaveOk = true; } catch (e) { this.lastSaveOk = false; }
        } else {
          this.state = defaultState();
        }
        return this.state;
      }
      try {
        const parsed = JSON.parse(raw);
        this.state = this.migrate(parsed);
        if (legacy) {
          const before = JSON.stringify(this.state);
          mergeLegacyNavyki(this.state, legacy);
          if (JSON.stringify(this.state) !== before) {
            try { localStorage.setItem(KEY, JSON.stringify(this.state)); } catch (e) {}
          }
        }
        this.loadCorrupt = false;
      } catch (e) {
        console.error('Не удалось прочитать сохранённые данные', e);
        try { localStorage.setItem(KEY + '.broken', raw); } catch (e2) {}
        this.loadCorrupt = true;
        this.state = defaultState();
      }
      return this.state;
    },

    clearCorrupt(startFresh) {
      this.loadCorrupt = false;
      try { localStorage.removeItem(KEY + '.broken'); } catch (e) {}
      if (startFresh) {
        try { localStorage.removeItem(KEY); } catch (e) {}
      }
    },

    clearBroken() {
      try { localStorage.removeItem(KEY + '.broken'); } catch (e) {}
    },

    migrate(parsed) {
      if (looksLikeNavyki(parsed)) return migrateLegacyNavyki(parsed);
      const s = defaultState();
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return s;
      s.createdAt = parsed.createdAt || s.createdAt;
      if (parsed.settings && typeof parsed.settings === 'object') {
        s.settings = Object.assign(s.settings, parsed.settings);
        if (['auto', 'light', 'dark', 'black'].indexOf(s.settings.theme) < 0) s.settings.theme = 'auto';
        s.settings.largeFont = !!s.settings.largeFont;
        s.settings.simpleView = !!s.settings.simpleView;
        s.settings.introDone = !!s.settings.introDone;
        s.settings.reportCompact = !!s.settings.reportCompact;
      }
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
        if (!entryHasContent(out)) continue;
        if (!out.updatedAt) out.updatedAt = Date.now();
        s.entries[date] = out;
      }
      s.visits = normalizeVisits(parsed.visits);
      s.chains = normalizeChains(parsed.chains);
      s.plan = normalizePlan(parsed.plan);
      s.ground = normalizeGround(parsed.ground);
      s.custom = normalizeCustom(parsed.custom);
      return s;
    },

    save() {
      try {
        if (!this.state) this.state = defaultState();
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

    /* ---------- записи дня (дневник состояния) ---------- */

    entry(date) {
      const e = this.state && this.state.entries ? this.state.entries[date] : null;
      return e ? normalizeEntry(e, date) : blankEntry(date);
    },

    hasEntry(date) {
      const e = this.state && this.state.entries ? this.state.entries[date] : null;
      return !!e && !!e.updatedAt;
    },

    setEntry(entry) {
      if (!entry || typeof entry !== 'object') return entry;
      if (!this.state.entries) this.state.entries = {};
      entry.updatedAt = Date.now();
      this.state.entries[entry.date] = entry;
      this.save();
      return entry;
    },

    deleteEntry(date) {
      if (this.state && this.state.entries) delete this.state.entries[date];
      this.save();
    },

    /* ---------- записи дня (Дневник и опоры) ---------- */

    day(iso) {
      const e = this.state && this.state.entries ? this.state.entries[iso] : null;
      return dayBridge(e || {}, U.isISODate(iso) ? iso : U.todayISO());
    },

    saveDay(iso, day) {
      if (!U.isISODate(iso)) return false;
      const raw = Object.assign({}, day && typeof day === 'object' ? day : {});
      if (!('diary' in raw) && typeof raw.note === 'string') raw.diary = raw.note;
      if (typeof raw.meds === 'string') raw.medsTaken = raw.meds;
      if (Array.isArray(raw.urgeAct)) {
        const acts = {};
        raw.urgeAct.forEach(id => { if (id) acts[id] = true; });
        raw.urgeActs = acts;
      }
      raw.date = iso;
      const norm = normalizeEntry(raw, iso);
      norm.updatedAt = Date.now();
      if (!this.state.entries) this.state.entries = {};
      if (entryHasContent(norm)) this.state.entries[iso] = norm;
      else delete this.state.entries[iso];
      return this.save();
    },

    deleteDay(iso) {
      if (this.state && this.state.entries) delete this.state.entries[iso];
      return this.save();
    },

    previousDate(iso, maxBack) {
      const limit = maxBack || 30;
      for (let i = 1; i <= limit; i++) {
        const d = U.addDays(iso, -i);
        if (this.hasEntry(d)) return d;
      }
      return null;
    },

    /* ---------- приёмы у врача ---------- */

    visits() {
      return normalizeVisits(this.state && this.state.visits);
    },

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
      if (!nv) return false;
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

    /* ---------- разборы ситуаций ---------- */

    chains() {
      return normalizeChains(this.state && this.state.chains);
    },

    chain(id) {
      const c = (this.state && Array.isArray(this.state.chains) ? this.state.chains : []).find(x => x && x.id === id);
      if (!c) return null;
      const n = normalizeChain(c);
      return n ? JSON.parse(JSON.stringify(n)) : null;
    },

    saveChain(chain) {
      if (!chain || typeof chain !== 'object') return false;
      const list = Array.isArray(this.state.chains) ? this.state.chains.slice() : [];
      const norm = normalizeChain(chain);
      const idx = list.findIndex(c => c && c.id === chain.id);
      if (!norm) {
        if (idx >= 0) { list.splice(idx, 1); this.state.chains = list; this.save(); }
        return false;
      }
      if (idx >= 0) list[idx] = norm;
      else list.push(norm);
      this.state.chains = list;
      return this.save();
    },

    setChains(list) {
      this.state.chains = normalizeChains(list);
      this.save();
      return this.state.chains;
    },

    deleteChain(id) {
      this.state.chains = (this.state.chains || []).filter(c => c && c.id !== id);
      return this.save();
    },

    /* ---------- план на трудный момент ---------- */

    plan() {
      return normalizePlan(this.state && this.state.plan);
    },

    savePlan(plan) {
      const base = normalizePlan(this.state && this.state.plan);
      const patch = plan && typeof plan === 'object' && !Array.isArray(plan) ? plan : {};
      this.state.plan = normalizePlan(Object.assign({}, base, patch));
      this.save();
      return this.state.plan;
    },

    /* ---------- опоры ---------- */

    ground() {
      return normalizeGround(this.state && this.state.ground);
    },

    saveGround(patch) {
      const base = normalizeGround(this.state && this.state.ground);
      const p = patch && typeof patch === 'object' && !Array.isArray(patch) ? patch : {};
      this.state.ground = normalizeGround(Object.assign({}, base, p));
      return this.save();
    },

    /* ---------- свои варианты чипов ---------- */

    custom(key) {
      const list = this.state && this.state.custom ? this.state.custom[key] : null;
      return Array.isArray(list) ? list.slice() : [];
    },

    addCustom(key, val) {
      const s = String(val == null ? '' : val).trim().slice(0, 60);
      if (!s) return false;
      if (!this.state.custom) this.state.custom = {};
      const list = this.state.custom[key] || (this.state.custom[key] = []);
      const k = U.tagKey(s);
      if (list.some(v => U.tagKey(v) === k)) return false;
      list.push(s);
      return this.save();
    },

    delCustom(key, val) {
      const list = this.state && this.state.custom ? this.state.custom[key] : null;
      if (!Array.isArray(list)) return false;
      const k = U.tagKey(val);
      const i = list.findIndex(v => U.tagKey(v) === k);
      if (i < 0) return false;
      list.splice(i, 1);
      if (!list.length) delete this.state.custom[key];
      return this.save();
    },

    /* ---------- сводка ---------- */

    stats(days) {
      const n = days || 30;
      const from = U.addDays(U.todayISO(), -(n - 1));
      const dates = this.dates().filter(d => d >= from);
      const out = {
        from,
        days: dates.length,
        empty: dates.length === 0,
        avgEmotions: {},
        topEmotions: [],
        urgesPeak: null,
        urgeDays: 0,
        actDays: 0,
        skillsHelped: [],
        meds: { yes: 0, no: 0, none: 0 },
        selfharmDays: 0,
        suiHighDays: 0,
        vulnTop: [],
        goodDays: 0,
        avgStress: null,
        shortSum: null,
        longSum: null
      };
      const emo = {}, emoCount = {}, helped = {}, vuln = {};
      const stresses = [];
      const shortSum = [], longSum = [];
      for (const iso of dates) {
        const day = normalizeEntry(this.state.entries[iso], iso);
        for (const id in day.emotions) {
          const v = day.emotions[id];
          if (v == null) continue;
          emo[id] = (emo[id] || 0) + v;
          emoCount[id] = (emoCount[id] || 0) + 1;
        }
        for (const id in day.urges) {
          const v = day.urges[id];
          if (v == null) continue;
          if (v >= 3) out.urgeDays++;
          if (out.urgesPeak == null || v > out.urgesPeak) out.urgesPeak = v;
          if (id === 'suicide' && v >= 4) out.suiHighDays++;
        }
        if (Object.keys(day.urgeActs).some(k => day.urgeActs[k])) out.actDays++;
        for (const id of day.helped) helped[id] = (helped[id] || 0) + 1;
        for (const v of day.vuln) {
          const k = U.tagKey(v);
          vuln[k] = (vuln[k] || 0) + 1;
        }
        if (day.medsTaken === 'yes') out.meds.yes++;
        else if (day.medsTaken === 'no') out.meds.no++;
        else out.meds.none++;
        if (day.selfharm === 'yes') out.selfharmDays++;
        if (day.good.length) out.goodDays++;
        if (day.control.stress != null) stresses.push(day.control.stress);
        if (day.control.shortEff != null) shortSum.push(day.control.shortEff);
        if (day.control.longEff != null) longSum.push(day.control.longEff);
      }
      for (const id in emo) out.avgEmotions[id] = U.round1(emo[id] / emoCount[id]);
      out.topEmotions = Object.keys(emo).map(id => ({ id, avg: out.avgEmotions[id], days: emoCount[id] }))
        .sort((a, b) => b.avg - a.avg).slice(0, 3);
      out.skillsHelped = Object.keys(helped).map(id => ({ id, days: helped[id] }))
        .sort((a, b) => b.days - a.days).slice(0, 6);
      out.vulnTop = Object.keys(vuln).map(k => ({ key: k, days: vuln[k] }))
        .sort((a, b) => b.days - a.days).slice(0, 5);
      out.avgStress = U.round1(U.avg(stresses));
      out.shortSum = U.round1(U.avg(shortSum));
      out.longSum = U.round1(U.avg(longSum));
      return out;
    },

    /* ---------- даты ---------- */

    dates() {
      const entries = this.state && this.state.entries && typeof this.state.entries === 'object' ? this.state.entries : {};
      return Object.keys(entries).filter(d => this.hasEntry(d)).sort().reverse();
    },

    range(days) {
      const to = U.todayISO();
      const from = U.addDays(to, -(days - 1));
      return this.dates()
        .filter(d => d >= from && d <= to)
        .sort()
        .map(d => normalizeEntry(this.state.entries[d], d));
    },

    count() { return this.dates().length; },

    settings() {
      if (!this.state.settings) this.state.settings = defaultSettings();
      return this.state.settings;
    },

    setSettings(patch) {
      Object.assign(this.settings(), patch || {});
      return this.save();
    },

    learning() {
      if (!this.state.learning) this.state.learning = defaultLearning();
      return this.state.learning;
    },

    /* ---------- бэкап и CSV ---------- */

    exportJSON() {
      return JSON.stringify({
        app: 'mood-diary',
        exportedAt: new Date().toISOString(),
        data: this.state
      }, null, 2);
    },

    exportCSV() {
      const baseHeader = ['Дата', 'Настроение', 'Тревога', 'Энергия', 'Раздражительность',
        'Сон (ч)', 'Качество сна', 'Пробуждения', 'Лёг', 'Встал', 'Аппетит', 'Паника',
        'Лекарства', 'Жалобы', 'Темы настроения', 'Хорошие моменты', 'Дневник', 'Вопросы врачу',
        'Порыв: мысли о смерти', 'Порыв: навредить себе', 'Порыв: вещества', 'Было действие',
        'Стыд', 'Гнев', 'Страх', 'Грусть', 'Пустота', 'Радость', 'Навыки'];
      const emoCols = emotions.map(e => 'Эмоция: ' + e.label);
      const urgeCols = urges.map(u => 'Порыв: ' + (u.short || u.label));
      const extraHeader = emoCols.concat(urgeCols, [
        'Было действие по порывам', 'Лекарства по расписанию', 'Самоповреждение',
        'Стресс 0-5', 'Эффект сразу 0-5', 'Эффект потом 0-5', 'Тревога 0-5',
        'Мысли о смерти 0-5', 'Побочные 0-5', 'Помогло (навыки)', 'Уязвимость (фон)', 'Навыки 0-7'
      ]);
      const fullHeader = baseHeader.concat(extraHeader);
      const clean = v => String(v == null ? '' : v).replace(/\r?\n/g, ' ').replace(/\s+/g, ' ').trim();
      const cell = v => {
        const s = clean(v);
        return /[";]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
      };
      const numCell = v => (typeof v === 'number' && isFinite(v) ? String(v) : '');
      const hoursCell = v => (typeof v === 'number' && isFinite(v) ? String(v).replace('.', ',') : '');
      const rows = [fullHeader];
      const dates = this.dates().slice().reverse();
      const skillLabel = id => {
        const s = (D.content && D.content.DIARY_SKILLS || []).find(x => x.id === id);
        return s ? s.label : id;
      };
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
        const actsList = urges.filter(u => e.urgeActs && e.urgeActs[u.key]).map(u => u.act || u.label);
        const helped = (e.helped || []).map(skillLabel).join(', ');
        const skills07 = Object.keys(e.skills || {}).map(id => skillLabel(id) + ' ' + e.skills[id]).join('; ');
        rows.push([
          d,
          numCell(e.mood), numCell(e.anxiety), numCell(e.energy), numCell(e.irritability),
          hoursCell(e.sleep && e.sleep.hours), numCell(e.sleep && e.sleep.quality),
          numCell(e.sleep && e.sleep.awakenings), e.sleep && e.sleep.bed, e.sleep && e.sleep.wake,
          e.appetite, e.panic ? 'да' : '', meds, complaints, moodTagsCell,
          (e.good || []).join('; '), e.diary, (e.questions || []).join('; '),
          numCell(e.urges && e.urges.suicide), numCell(e.urges && e.urges.selfharm),
          numCell(e.urges && e.urges.substances),
          (e.urgeActs && e.urgeActs.selfharm) ? 'нанёс(ла) себе вред' : '',
          numCell(e.emotions && e.emotions.shame), numCell(e.emotions && e.emotions.anger),
          numCell(e.emotions && e.emotions.fear), numCell(e.emotions && e.emotions.sadness),
          numCell(e.emotions && e.emotions.emptiness), numCell(e.emotions && e.emotions.joy),
          (e.skillsUsed || []).join('; ')
        ].concat(
          emotions.map(em => (e.emotions && e.emotions[em.key] != null) ? String(e.emotions[em.key]) : ''),
          urges.map(u => (e.urges && e.urges[u.key] != null) ? String(e.urges[u.key]) : ''),
          [
            actsList.join('; '),
            e.medsTaken === 'yes' ? 'да' : e.medsTaken === 'no' ? 'нет' : '',
            e.selfharm === 'yes' ? 'да' : e.selfharm === 'no' ? 'нет' : '',
            e.control.stress == null ? '' : e.control.stress,
            e.control.shortEff == null ? '' : e.control.shortEff,
            e.control.longEff == null ? '' : e.control.longEff,
            e.control.anxiety == null ? '' : e.control.anxiety,
            e.control.suiIdeas == null ? '' : e.control.suiIdeas,
            e.control.sideEff == null ? '' : e.control.sideEff,
            helped, e.vuln.join(', '), skills07
          ]
        ));
      }
      return '\ufeff' + rows.map(r => r.map(cell).join(';')).join('\r\n') + '\r\n';
    },

    importJSON(text) {
      let parsed;
      try {
        parsed = JSON.parse(text);
      } catch (e) {
        throw new Error('Файл не читается: это не бэкап дневника.');
      }
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Файл пустой или повреждён.');
      let next;
      if (parsed.app === 'navyki') {
        const data = parsed.data;
        if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('В бэкапе нет данных.');
        if (data.days != null && (typeof data.days !== 'object' || Array.isArray(data.days))) {
          throw new Error('В бэкапе повреждены записи дней.');
        }
        if (data.chains != null && !Array.isArray(data.chains)) {
          throw new Error('В бэкапе повреждены разборы ситуаций.');
        }
        if (!data.days || typeof data.days !== 'object') throw new Error('В бэкапе нет данных.');
        next = migrateLegacyNavyki(data);
      } else {
        const data = parsed.data && typeof parsed.data === 'object' && !Array.isArray(parsed.data) ? parsed.data : parsed;
        if (!data || typeof data !== 'object' || !data.entries ||
            typeof data.entries !== 'object' || Array.isArray(data.entries)) {
          throw new Error('Это не файл дневника');
        }
        next = this.migrate(data);
      }
      const prev = this.state;
      const prevOk = this.lastSaveOk;
      this.state = next;
      if (!this.save()) {
        this.state = prev;
        this.lastSaveOk = prevOk;
        throw new Error('Не хватило места в памяти браузера — бэкап не загружен, старые записи остались на месте');
      }
      this.clearCorrupt();
      return this.count();
    },

    clearAll() {
      this.state = defaultState();
      return this.save();
    },

    reset() {
      this.state = defaultState();
      return this.save();
    }
  };

  D.store = store;
  D.data = {
    moodTags, complaintTags, appetites, dreamMemory, psychoticDurations, choiceHooks,
    urges, emotions, dbtSkills,
    sideEffectTerms, sideEffectAliases,
    blankEntry, normalizeEntry, entryHasContent,
    blankVisit, normalizeVisit,
    blankChain, normalizeChain, chainHasContent,
    blankPlan: defaultPlan, normalizePlan, planHasContent,
    defaultGround, normalizeGround, normalizeCustom
  };
})();
