/* Экран «Стало тяжело»: быстрая помощь — дыхание, заземление, свои слова и контакты. */
(function () {
  'use strict';
  const D = (window.D = window.D || {});
  const U = D.util;
  const S = () => D.store;

  const PHASES = [
    { key: 'in', label: 'Вдох', sec: 4 },
    { key: 'hold1', label: 'Задержка', sec: 4 },
    { key: 'out', label: 'Выдох', sec: 4 },
    { key: 'hold2', label: 'Задержка', sec: 4 }
  ];

  const GROUND = [
    { n: 5, text: 'вещей, которые видишь', ph: 'Например: лампа, окно, чашка…', many: '5 вещей, которые видишь' },
    { n: 4, text: 'вещи, которые можешь потрогать', ph: 'Например: прохладный стол, край одеяла…', many: '4 вещи, которые можешь потрогать' },
    { n: 3, text: 'звука, которые слышишь', ph: 'Например: шум улицы, своё дыхание…', many: '3 звука, которые слышишь' },
    { n: 2, text: 'запаха, которые чувствуешь', ph: 'Например: кофе, свежий воздух…', many: '2 запаха, которые чувствуешь' },
    { n: 1, text: 'вкус, который чувствуешь', ph: 'Например: вода, чай…', many: '1 вкус, который чувствуешь' }
  ];

  // Навыки ДБТ: кратко и по шагам, без специальных терминов там, где можно проще.
  const SKILLS = [
    {
      title: 'TIPP — быстро снизить накал',
      tag: 'когда «сейчас взорвусь»',
      steps: [
        'Температура: холодная вода на лицо или прохладный компресс на 30 секунд.',
        'Интенсивная нагрузка: 10–15 минут быстрой ходьбы, приседаний или танцев.',
        'Дыхание: выдох длиннее вдоха (например, вдох 4 — выдох 6).',
        'Расслабление: напряги мышцы на 5 секунд и отпусти — по очереди руки, ноги, плечи.'
      ]
    },
    {
      title: 'ACCEPTS — переключиться на время',
      tag: 'когда мысли крутятся по кругу',
      steps: [
        'Занятие: что-то, что требует рук или внимания.',
        'Помощь другому: маленькое доброе дело.',
        'Сравнение: вспомни момент, когда было так же тяжело, — и что помогло.',
        'Эмоции: фильм, музыка, книга — вызвать другое чувство.',
        'Вытеснение: мысленно поставь тяжёлую мысль «на полку до завтра».',
        'Мысли: считай, вспоминай список, решай простую задачу.',
        'Ощущения: ледяная вода, кислый вкус, сильный запах — на 1–2 минуты.'
      ]
    },
    {
      title: 'Самоуспокоение пятью чувствами',
      tag: 'когда нужно «вернуться в тело»',
      steps: [
        'Зрение: найди 5 приятных глазу вещей.',
        'Слух: включи музыку, звуки природы, шум дождя.',
        'Вкус: медленно выпей чай, съешь что-то с ярким вкусом.',
        'Запах: кофе, мята, любимые духи.',
        'Осязание: плед, тёплый душ, мягкая игрушка, прохладная стена.'
      ]
    },
    {
      title: 'Противоположное действие',
      tag: 'когда эмоция тянет в сторону',
      steps: [
        'Страх тянет спрятаться — сделай маленький шаг навстречу.',
        'Стыд тянет молчать — скажи правду близкому или запиши её.',
        'Грусть тянет лежать — встань и сделай одно маленькое дело.',
        'Гнев тянет напасть — говори мягче и тише, чем хочется.',
        'Важно: делай не «через силу», а на один маленький шаг.'
      ]
    },
    {
      title: 'Проверка фактов',
      tag: 'когда мысль звучит как правда',
      steps: [
        'Что произошло на самом деле — как камера, без оценок?',
        'Какую мысль я добавил(а) к фактам?',
        'Какие доказательства за неё и какие против?',
        'Как бы объяснил(а) это добрый друг?',
        'Что я могу сделать, исходя из фактов, а не из страха?'
      ]
    },
    {
      title: 'Радикальное принятие',
      tag: 'когда борешься с тем, что уже случилось',
      steps: [
        'Реальность уже произошла — спорить с ней бесполезно и больно.',
        'Не нужно одобрять. Достаточно признать: «это так».',
        'Спроси: «Что я всё ещё делаю, чтобы это было не так?»',
        'Вернись к тому, на что можешь повлиять сегодня.',
        'Повторяй: «Это больно, и я могу это выдержать».'
      ]
    },
    {
      title: 'IMPROVE — пережить то, что нельзя изменить',
      tag: 'когда больно и ничего не меняется',
      steps: [
        'Образы: представь место, где тебе спокойно и безопасно.',
        'Смысл: спроси себя, чему это может научить — не сразу, а потом.',
        'Обращение: скажи своими словами то, что на душе.',
        'Расслабление: выдох длиннее вдоха, тёплый душ, плед.',
        'Одно дело сейчас: займись одним простым делом целиком.',
        'Перерыв: на 10 минут выйди из ситуации — вода, прогулка.',
        'Поощрение: скажи себе «я справляюсь», сделай что-то приятное.'
      ]
    },
    {
      title: 'За и против',
      tag: 'когда тянет сделать по-старому',
      steps: [
        'Что будет, если поддаться порыву — сейчас и через день?',
        'Что будет, если переждать волну — сейчас и через день?',
        'Что я теряю и что получаю в каждом варианте?',
        'Выбери не «правильно», а то, что лучше для меня в долгую.'
      ]
    },
    {
      title: 'DEAR MAN — попросить о важном',
      tag: 'когда нужно сказать о своих потребностях',
      steps: [
        'Опиши ситуацию фактами.',
        'Вырази чувства: «мне обидно, когда…».',
        'Попроси конкретно и прямо.',
        'Скажи, что будет хорошо для вас обоих.',
        'Держи фокус: не уходи в старые обиды.',
        'Говори уверенно, но не агрессивно.',
        'Будь готов(а) к компромиссу.'
      ]
    },
    {
      title: 'GIVE — сохранить отношения',
      tag: 'когда разговор важен',
      steps: [
        'Будь мягким(ой): без обвинений и «ты всегда».',
        'Проявляй интерес: спрашивай и слушай.',
        'Признавай чувства другого: «понимаю, почему тебе так».',
        'Лёгкая манера: без давления и сарказма.'
      ]
    },
    {
      title: 'FAST — сохранить себя',
      tag: 'чтобы не потерять себя в разговоре',
      steps: [
        'Будь справедлив(а) — к себе и другому.',
        'Не извиняйся за то, что имеешь право просить.',
        'Придерживайся своих ценностей.',
        'Говори правду, без преувеличений.'
      ]
    },
    {
      title: 'PLEASE — забота о теле',
      tag: 'основа устойчивости',
      steps: [
        'Лечи то, что болит, и принимай лекарства как назначено.',
        'Ешь регулярно, не пропуская.',
        'Избегай алкоголя и веществ — они усиливают качели.',
        'Спи достаточно и в одно время.',
        'Двигайся каждый день хотя бы немного.'
      ]
    },
    {
      title: 'Валидация — себе и близким',
      tag: 'когда хочется сказать «да что тут такого»',
      steps: [
        'Слушай внимательно, без оценок и советов.',
        'Повтори своими словами то, что услышал(а).',
        'Назови чувство, которое не названо вслух: «похоже, тебе страшно».',
        'Признай: это имеет смысл с учётом прошлого опыта.',
        'Признай: это имеет смысл сейчас, в этих обстоятельствах.',
        'Будь искренним(ей): говори то, что правда чувствуешь.',
        'Себе: «Мне больно, и это понятно». «Я имею право на эти чувства».',
        'Фразы близкому: «Я понимаю, почему тебе так тяжело». «Твои чувства имеют смысл».',
        'Валидация не значит согласие — значит «я рядом и слышу».'
      ]
    },
    {
      title: 'Осознанность — быть здесь и сейчас',
      tag: 'основа всех навыков',
      steps: [
        'Замечай: что вижу, слышу, чувствую в теле прямо сейчас.',
        'Опиши словами: «я вижу окно», «я чувствую тяжесть в груди».',
        'Делай одно дело за раз и замечай, как ты это делаешь.',
        'Без оценок: «это есть» вместо «это ужасно» или «это глупо».',
        'Делай то, что работает: спроси «что поможет сейчас?».'
      ]
    },
    {
      title: 'Выговориться на бумаге',
      tag: 'когда распирает от слов и чувств',
      steps: [
        'Уйди туда, где можно писать или говорить без свидетелей.',
        'Выпиши или наговори в заметки всё, что приходит в голову, — без правок и цензуры.',
        'Не думай о грамотности и порядке: просто выплесни.',
        'Пиши, пока слова не кончатся.',
        'Потом выбери одно небольшое действие, которое поможет.'
      ]
    },
    {
      title: 'Дыхание 4–4–4–4',
      tag: '1–3 минуты',
      steps: [
        'Вдох 4 секунды — задержка 4 — выдох 4 — задержка 4.',
        'Дыши спокойно, без усилия.',
        'Если закружилась голова — вернись к обычному дыханию.'
      ]
    },
    {
      title: 'Заземление 5–4–3–2–1',
      tag: 'вернуться в «здесь и сейчас»',
      steps: [
        'Назови 5 вещей, которые видишь.',
        '4 вещи, которые можешь потрогать.',
        '3 звука, которые слышишь.',
        '2 запаха, которые чувствуешь.',
        '1 вкус, который чувствуешь.'
      ]
    }
  ];

  let breathMinutes = 1;

  function phoneHref(phone) {
    return 'tel:' + String(phone || '').replace(/[^\d+]/g, '');
  }

  function trimText(v) {
    if (Array.isArray(v)) return v.map(x => String(x == null ? '' : x).trim()).filter(Boolean).join(', ');
    return String(v == null ? '' : v).trim();
  }

  function planHasContent(p) {
    return !!(D.data && D.data.planHasContent ? D.data.planHasContent(p) : false);
  }

  function phrasesHtml(plan) {
    if (!plan.phrases || !plan.phrases.length) return '';
    return plan.phrases.map((p, i) =>
      '<div class="help-phrase-row"><span class="help-phrase-text">' + U.esc(p) + '</span>' +
      '<button type="button" class="mini-btn" data-phrase-del="' + i + '">убрать</button></div>').join('');
  }

  function planHtml(plan) {
    if (!planHasContent(plan)) {
      return '<p class="hint">План пока пустой. Заполни его заранее: что помогает, что убрать подальше и кому позвонить.</p>' +
        '<button type="button" class="btn" data-goto="#/plan">Заполнить план</button>';
    }
    const blocks = [];
    const add = (title, text) => {
      if (trimText(text)) blocks.push('<div class="help-block"><div class="help-block-title">' + title + '</div>' +
        '<p class="help-block-text">' + U.esc(text) + '</p></div>');
    };
    add('Ранние признаки', plan.signs);
    add('Что делать по шагам', plan.steps);
    add('Что помогает', plan.helps);
    add('Что не помогает', plan.notHelps);
    add('Люди и места', plan.people);
    add('Профессионалы и службы', plan.pros);
    add('Ограничить доступ к средствам', plan.remove);
    add('Ради чего остаться', plan.reasons);
    if (Array.isArray(plan.places) && plan.places.length) add('Безопасные места', plan.places);
    if (plan.contacts.length) {
      blocks.push('<div class="help-block"><div class="help-block-title">Кому позвонить</div><div class="help-plan-contacts">' +
        plan.contacts.map(c => {
          const label = [c.name, c.phone].filter(Boolean).join(' · ');
          return c.phone
            ? '<a class="help-contact-chip" href="' + U.esc(phoneHref(c.phone)) + '">' + U.esc(label) + '</a>'
            : '<span class="help-contact-chip">' + U.esc(label) + '</span>';
        }).join('') + '</div></div>');
    }
    return blocks.join('') + '<button type="button" class="btn" data-goto="#/plan">Открыть план</button>';
  }

  /** «Мои опоры»: недавние хорошие моменты, старые ответы «что помогало» и ценности из «Точки выбора». */
  function supports() {
    const good = [];
    const seen = new Set();
    let values = '', actions = '', skills = '';
    const addGood = (raw, date) => {
      const text = trimText(raw).replace(/\s+/g, ' ');
      if (!text) return;
      const key = text.toLowerCase().replace(/ё/g, 'е');
      if (seen.has(key)) return;
      seen.add(key);
      good.push({ text, date });
    };
    const dates = S().dates();
    for (const d of dates) {
      const e = S().entry(d);
      for (const g of e.good || []) addGood(g, d);
      if (trimText(e.anxietyHelp)) addGood(e.anxietyHelp, d);
      const cp = e.choicePoint;
      if (cp) {
        if (!values && trimText(cp.values)) values = trimText(cp.values);
        if (!actions && trimText(cp.actions)) actions = trimText(cp.actions);
        if (!skills && trimText(cp.skills)) skills = trimText(cp.skills);
      }
      if (good.length >= 6 && values && actions && skills) break;
    }
    return { good: good.slice(0, 6), values, actions, skills };
  }

  function supportsHtml() {
    const sup = supports();
    let rows = '';
    if (sup.good.length) {
      rows += '<ul class="help-opora-list">' + sup.good.map(g =>
        '<li><span class="good-date">' + U.fmtDateShort(g.date) + '</span> ' + U.esc(g.text) + '</li>').join('') + '</ul>';
    }
    const extra = [];
    if (sup.values) extra.push(['Ценности', sup.values]);
    if (sup.actions) extra.push(['Ценностные действия', sup.actions]);
    if (sup.skills) extra.push(['Навыки и сильные стороны', sup.skills]);
    if (extra.length) {
      rows += extra.map(([label, val]) =>
        '<div class="help-opora-extra"><span class="help-block-title">' + label + '</span> ' + U.esc(val) + '</div>').join('');
    }
    if (!rows) {
      return '<p class="hint">Здесь появятся твои хорошие моменты и ответы из дневника, когда ты их запишешь. Даже одна мелочь — уже опора.</p>';
    }
    return rows + '<p class="hint">Это твои слова из записей — они помогают вспомнить, что хорошее бывает и что ты уже справлялся(ась).</p>';
  }

  function contactChipsHtml(plan) {
    const out = [];
    for (const c of plan.contacts || []) {
      const label = [c.name, c.phone].filter(Boolean).join(' · ');
      if (!label) continue;
      if (c.phone) out.push('<a class="help-quick-btn" href="' + U.esc(phoneHref(c.phone)) + '">' + U.esc(label) + '</a>');
      else out.push('<span class="help-quick-btn">' + U.esc(label) + '</span>');
    }
    return out.join('');
  }

  function skillsHtml() {
    return '<div class="skill-list">' + SKILLS.map((s, i) =>
      '<details class="skill-item">' +
      '<summary><span class="skill-title">' + U.esc(s.title) + '</span>' +
      '<span class="skill-tag">' + U.esc(s.tag) + '</span></summary>' +
      '<div class="skill-body"><ol class="skill-steps">' +
      s.steps.map(x => '<li>' + U.esc(x) + '</li>').join('') + '</ol></div>' +
      '</details>').join('') + '</div>';
  }

  function render(container, signal, focus) {
    const plan = S().plan();

    let html = '<div class="view-head"><h1>Стало тяжело</h1>' +
      '<p class="sub">Ты не один(а). Дыши медленнее, чем хочется. Это не замена врачу.</p></div>';
    html += U.segSwitch('pomosh', '#/help');

    html += '<div class="card help-sos"><div class="card-body">' +
      '<div class="help-sos-row">' +
      '<a class="btn danger help-sos-btn" href="tel:112">Позвонить 112</a>' +
      contactChipsHtml(plan) +
      '</div>' +
      '<p class="hint">112 — если есть угроза жизни себе или другим. Если можешь, скажи близкому, что тебе тяжело.</p>' +
      '</div></div>';

    html += '<div class="card help-breath-card"><div class="card-head"><span class="card-title">Подышать 4–4–4–4</span>' +
      '<span class="card-preview" data-breath-status>1–3 минуты</span></div>' +
      '<div class="card-body">' +
      '<p class="hint">Вдох 4 секунды — задержка 4 — выдох 4 — задержка 4. Дыши спокойно, без усилия. Если закружилась голова — вернись к обычному дыханию.</p>' +
      '<div class="chips breath-choose" data-breath-min-group>' +
      [1, 2, 3].map(n => '<button type="button" class="chip' + (n === breathMinutes ? ' is-on' : '') +
        '" data-breath-min="' + n + '">' + n + ' мин</button>').join('') +
      '</div>' +
      '<div class="breath-stage"><div class="breath-circle" data-breath-circle>' +
      '<span class="breath-phase" data-breath-phase>Дыши спокойно</span>' +
      '<span class="breath-sec" data-breath-sec></span></div></div>' +
      '<div class="breath-timer" data-breath-timer aria-live="polite"></div>' +
      '<button type="button" class="btn primary breath-toggle" data-breath-toggle>Начать дыхание</button>' +
      '</div></div>';

    html += '<div class="card"><div class="card-head"><span class="card-title">Заземление 5–4–3–2–1</span>' +
      '<span class="card-preview">вернуться в «здесь и сейчас»</span></div>' +
      '<div class="card-body">' +
      '<p class="hint">Если мысли уносят — назови вслух или про себя и отметь то, что замечаешь вокруг.</p>' +
      '<div class="ground-list">' + GROUND.map((g, i) =>
        '<div class="ground-step" data-ground-step>' +
        '<label class="ground-check"><input type="checkbox" data-ground-check aria-label="' + U.esc(g.many) + '">' +
        '<span class="ground-num">' + g.n + '</span></label>' +
        '<div class="ground-main"><div class="ground-label">' + U.esc(g.many) + '</div>' +
        '<input class="inp" data-ground-input="' + i + '" placeholder="' + U.esc(g.ph) + '"></div>' +
        '</div>').join('') + '</div>' +
      '<p class="ground-done" data-ground-done hidden>Ты здесь. Ты справился(ась) с этим шагом.</p>' +
      '</div></div>';

    html += '<details class="card" data-skills-card' + (focus === 'skills' ? ' open' : '') + '><summary><span class="card-title">Навыки: что можно попробовать</span>' +
      '<span class="card-preview">' + SKILLS.length + ' · открой нужный</span></summary>' +
      '<div class="card-body">' +
      '<p class="hint">Пробуй по одному. Не обязательно делать «правильно» — подойдёт то, что чуть легче.</p>' +
      skillsHtml() +
      '</div></details>';

    html += '<details class="card"><summary><span class="card-title">Мой план</span>' +
      '<span class="card-preview">' + (planHasContent(plan) ? 'план безопасности' : 'пока пусто') + '</span></summary>' +
      '<div class="card-body">' + planHtml(plan) + '</div></details>';

    html += '<div class="card"><div class="card-head"><span class="card-title">Мои фразы</span>' +
      '<span class="card-preview" data-phrase-count>' + (plan.phrases.length ? plan.phrases.length : 'пока нет') + '</span></div>' +
      '<div class="card-body">' +
      '<p class="hint">Короткие слова, которые поддерживают именно тебя. Они сохранятся в плане и будут здесь под рукой.</p>' +
      '<div data-phrase-list>' + phrasesHtml(plan) + '</div>' +
      '<div class="row-line help-phrase-add"><input class="inp" data-phrase-new placeholder="Например: это пройдёт, я уже справлялся(ась)" aria-label="Новая фраза">' +
      '<button type="button" class="btn primary" data-phrase-add>Добавить</button></div>' +
      '</div></div>';

    html += '<details class="card"><summary><span class="card-title">Мои опоры</span>' +
      '<span class="card-preview">из твоих записей</span></summary>' +
      '<div class="card-body">' + supportsHtml() + '</div></details>';

    html += '<p class="hint help-note">Это не лечение и не заменяет врача. Если тяжело долго или есть мысли о смерти — скажи близкому или врачу; при непосредственной опасности звони 112.</p>';

    container.innerHTML = html;
    bind(container, signal);
    if (focus === 'skills') {
      const card = container.querySelector('[data-skills-card]');
      if (card) {
        card.open = true;
        setTimeout(() => card.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
      }
    }
  }

  function updatePhraseUi(container) {
    const plan = S().plan();
    const list = container.querySelector('[data-phrase-list]');
    if (list) list.innerHTML = phrasesHtml(plan);
    const cnt = container.querySelector('[data-phrase-count]');
    if (cnt) cnt.textContent = plan.phrases.length ? String(plan.phrases.length) : 'пока нет';
  }

  function addPhrase(container) {
    const inp = container.querySelector('[data-phrase-new]');
    if (!inp) return;
    const text = trimText(inp.value).replace(/\s+/g, ' ');
    if (!text) { inp.focus(); D.toast('Напиши короткую фразу'); return; }
    const plan = S().plan();
    if (plan.phrases.some(p => p.toLowerCase().replace(/ё/g, 'е') === text.toLowerCase().replace(/ё/g, 'е'))) {
      D.toast('Такая фраза уже есть');
      return;
    }
    plan.phrases.push(text);
    S().savePlan(plan);
    inp.value = '';
    updatePhraseUi(container);
    D.toast('Фраза сохранена');
  }

  function bind(container, signal) {
    let breath = null;

    const stopBreath = (finished) => {
      if (!breath) return;
      if (breath.timer) clearInterval(breath.timer);
      if (!finished) {
        const circle = container.querySelector('[data-breath-circle]');
        if (circle) circle.removeAttribute('data-phase');
        const phase = container.querySelector('[data-breath-phase]');
        if (phase) phase.textContent = 'Дыши спокойно';
        const sec = container.querySelector('[data-breath-sec]');
        if (sec) sec.textContent = '';
        const timer = container.querySelector('[data-breath-timer]');
        if (timer) timer.textContent = '';
        const st = container.querySelector('[data-breath-status]');
        if (st) st.textContent = '1–3 минуты';
        const btn = container.querySelector('[data-breath-toggle]');
        if (btn) btn.textContent = 'Начать дыхание';
      }
      breath = null;
    };

    const paintBreath = () => {
      if (!breath) return;
      const ph = PHASES[breath.phaseIdx];
      const circle = container.querySelector('[data-breath-circle]');
      if (circle) circle.setAttribute('data-phase', ph.key);
      const phase = container.querySelector('[data-breath-phase]');
      if (phase) phase.textContent = ph.label;
      const sec = container.querySelector('[data-breath-sec]');
      if (sec) sec.textContent = String(breath.phaseLeft);
      const timer = container.querySelector('[data-breath-timer]');
      if (timer) {
        const m = Math.floor(breath.left / 60), s = breath.left % 60;
        timer.textContent = 'Осталось ' + m + ':' + String(s).padStart(2, '0');
      }
    };

    const startBreath = () => {
      stopBreath(false);
      const total = Math.max(1, breathMinutes) * 60;
      breath = { timer: null, left: total, phaseIdx: 0, phaseLeft: PHASES[0].sec };
      const st = container.querySelector('[data-breath-status]');
      if (st) st.textContent = breathMinutes + ' мин';
      const btn = container.querySelector('[data-breath-toggle]');
      if (btn) btn.textContent = 'Остановить';
      paintBreath();
      breath.timer = setInterval(() => {
        if (!breath) return;
        breath.left--;
        breath.phaseLeft--;
        if (breath.left <= 0) {
          if (breath.timer) clearInterval(breath.timer);
          breath.timer = null;
          const circle = container.querySelector('[data-breath-circle]');
          if (circle) circle.removeAttribute('data-phase');
          const phase = container.querySelector('[data-breath-phase]');
          if (phase) phase.textContent = 'Готово';
          const sec = container.querySelector('[data-breath-sec]');
          if (sec) sec.textContent = '';
          const timer = container.querySelector('[data-breath-timer]');
          if (timer) timer.textContent = 'Можно повторить, если нужно';
          const st2 = container.querySelector('[data-breath-status]');
          if (st2) st2.textContent = 'Молодец';
          const btn2 = container.querySelector('[data-breath-toggle]');
          if (btn2) btn2.textContent = 'Начать снова';
          breath = null;
          return;
        }
        if (breath.phaseLeft <= 0) {
          breath.phaseIdx = (breath.phaseIdx + 1) % PHASES.length;
          breath.phaseLeft = PHASES[breath.phaseIdx].sec;
        }
        paintBreath();
      }, 1000);
    };

    signal.addEventListener('abort', () => stopBreath(false), { once: true });

    container.addEventListener('click', ev => {
      const minBtn = ev.target.closest('[data-breath-min]');
      if (minBtn) {
        stopBreath(false);
        const n = parseInt(minBtn.getAttribute('data-breath-min'), 10);
        if (n === 1 || n === 2 || n === 3) breathMinutes = n;
        container.querySelectorAll('[data-breath-min]').forEach(b =>
          b.classList.toggle('is-on', parseInt(b.getAttribute('data-breath-min'), 10) === breathMinutes));
        return;
      }

      if (ev.target.closest('[data-breath-toggle]')) {
        if (breath) stopBreath(false);
        else startBreath();
        return;
      }

      if (ev.target.closest('[data-phrase-add]')) { addPhrase(container); return; }

      const phDel = ev.target.closest('[data-phrase-del]');
      if (phDel) {
        const i = parseInt(phDel.getAttribute('data-phrase-del'), 10);
        const plan = S().plan();
        if (i >= 0 && i < plan.phrases.length) {
          plan.phrases.splice(i, 1);
          S().savePlan(plan);
          updatePhraseUi(container);
          D.toast('Фраза убрана');
        }
      }
    }, { signal });

    container.addEventListener('keydown', ev => {
      if (ev.key !== 'Enter') return;
      if (ev.target && ev.target.matches && ev.target.matches('[data-phrase-new]')) {
        ev.preventDefault();
        addPhrase(container);
      }
    }, { signal });

    const onGround = ev => {
      if (!ev.target || !ev.target.matches || !ev.target.matches('[data-ground-check]')) return;
      const step = ev.target.closest('[data-ground-step]');
      if (step) step.classList.toggle('is-done', ev.target.checked);
      const all = Array.from(container.querySelectorAll('[data-ground-check]'));
      const done = all.length && all.every(c => c.checked);
      const msg = container.querySelector('[data-ground-done]');
      if (msg) msg.hidden = !done;
    };
    container.addEventListener('change', onGround, { signal });
  }

  D.views = D.views || {};
  D.views.help = { render };
})();
