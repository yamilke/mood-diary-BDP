/* Экран «План на трудный момент»: план безопасности — признаки, шаги, люди, ограничение доступа.
 * Объединяет поля дневника (строки) и подсказки/чипы из «Навыков и опор» (массивы для signs/helps/reasons, places, phrases). */
(function () {
  'use strict';
  const D = (window.D = window.D || {});
  const U = D.util;
  const S = () => D.store;
  const C = () => D.content || {};

  const HELP_CHIPS = ['позвонить другу', 'выйти на улицу', 'душ', 'музыка', 'писать',
    'готовить', 'уборка', 'смотреть сериал', 'тренировка', 'сон', 'пить воду'];

  function contactRowHtml(c) {
    c = c || { name: '', phone: '' };
    return '<div class="row-line plan-contact" data-plan-contact>' +
      '<input class="inp" data-contact="name" placeholder="Имя" value="' + U.esc(c.name) + '">' +
      '<input class="inp" type="tel" inputmode="tel" data-contact="phone" placeholder="Телефон" value="' + U.esc(c.phone) + '">' +
      '<button type="button" class="row-del" data-del-contact aria-label="Удалить контакт">' +
      U.trashIcon() +
      '</button></div>';
  }

  function asText(v) {
    return Array.isArray(v) ? v.join('\n') : (v == null ? '' : String(v));
  }

  function asList(v) {
    if (Array.isArray(v)) return v.slice();
    return String(v == null ? '' : v).split(/\n|,/).map(s => s.trim()).filter(Boolean);
  }

  function areaTag(field, placeholder, rows, value) {
    return '<textarea class="inp ta" rows="' + (rows || 3) + '" data-plan-field="' + field + '" placeholder="' +
      U.esc(placeholder) + '">' + U.esc(asText(value)) + '</textarea>';
  }

  function area(field, label, value, placeholder, rows) {
    return '<label class="field plan-field"><span>' + label + '</span>' +
      areaTag(field, placeholder, rows, value) + '</label>';
  }

  function chipList(list, values, path) {
    const arr = asList(values);
    return '<div class="chips dense">' + (list || []).map(v => {
      const on = arr.indexOf(v) >= 0;
      return '<button type="button" class="chip' + (on ? ' is-on' : '') + '" data-pchip="' + U.esc(path) +
        '" data-pval="' + U.esc(v) + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + U.esc(v) + '</button>';
    }).join('') + '</div>';
  }

  function listRow(key, placeholder) {
    return '<div class="row" style="margin-top:10px"><input class="inp grow no-print" type="text" data-plist="' + key +
      '" placeholder="' + U.esc(placeholder) + '" aria-label="' + U.esc(placeholder) + '">' +
      '<button type="button" class="btn small no-print" data-plist-add="' + key + '">Добавить</button></div>';
  }

  function render(container, signal) {
    const plan = S().plan();

    let html = '<div class="view-head"><h1>План на трудный момент</h1>' +
      '<p class="sub">План безопасности: заполни заранее, пока спокойно. В трудный момент открой его на экране «Стало тяжело».</p></div>';

    html += U.segSwitch('pomosh', '#/plan');

    html += '<div class="row between no-print" style="margin-bottom:10px">' +
      '<span class="save-state" data-plan-state>Сохраняется само</span>' +
      '<button type="button" class="btn small ghost" data-print>Распечатать</button>' +
      '</div>';

    html += '<div class="btn-col plan-top">' +
      '<button type="button" class="btn primary" data-goto="#/help">Стало тяжело — открыть помощь</button>' +
      '</div>';

    html += '<div class="card"><div class="card-head"><span class="card-title">1. Ранние признаки</span>' +
      '<span class="card-preview">отметь свои</span></div>' +
      '<div class="card-body">' +
      '<p class="hint">По чему ты понимаешь, что приближается плохой период. Отметь подходящее или впиши своё.</p>' +
      chipList(C().EARLY_SIGNS, plan.signs, 'signs') +
      '<div style="margin-top:10px">' +
      area('signs', 'Как я замечаю, что становится тяжелее', plan.signs,
        'Например: перестаю отвечать близким, плохо сплю, всё сильнее тревожусь, хочется закрыться, появляются мысли «исчезнуть»…', 3) +
      '</div>' +
      '<p class="hint">Это не приговор, а подсказка себе: пора открыть помощь или позвонить близкому.</p>' +
      '</div></div>';

    html += '<div class="card"><div class="card-head"><span class="card-title">2. Что делать по шагам</span></div>' +
      '<div class="card-body">' +
      area('steps', 'Мои шаги по порядку', plan.steps,
        'Например: 1) сказать себе «это пройдёт»; 2) подышать 4–4–4–4; 3) позвонить близкому; 4) выйти на улицу; 5) если не легче — 112…', 4) +
      '<p class="hint">Маленькие конкретные шаги работают лучше, чем «взять себя в руки». Этот список будет в отчёте врачу.</p>' +
      '</div></div>';

    html += '<div class="card"><div class="card-head"><span class="card-title">3. Что помогает и что мешает</span></div>' +
      '<div class="card-body">' +
      '<p class="hint">Отметь, что помогает, или впиши своё.</p>' +
      chipList(HELP_CHIPS, plan.helps, 'helps') +
      '<div style="margin-top:10px">' +
      area('helps', 'Что помогает', plan.helps,
        'Например: позвонить сестре, выйти на улицу, подышать, тёплый душ, любимая музыка…', 3) +
      '</div>' +
      '<p class="hint">Эти слова будут на экране «Стало тяжело» под рукой.</p>' +
      area('notHelps', 'Что не помогает или делает хуже', plan.notHelps,
        'Например: оставаться одному, листать соцсети, не спать до утра, спорить в переписке…', 2) +
      '</div></div>';

    html += '<div class="card"><div class="card-head"><span class="card-title">4. Люди и места</span></div>' +
      '<div class="card-body">' +
      area('people', 'К кому и куда можно пойти', plan.people,
        'Например: к маме, к другу, в круглосуточное кафе, в парк, в храм…', 2) +
      '<p class="hint">Место, где спокойнее и есть люди рядом, — тоже помощь. Не оставаться одному(ой) — это шаг, а не слабость.</p>' +
      '<div class="section-title" style="margin-top:12px">Безопасные места</div>' +
      chipList(C().SAFE_PLACES, plan.places, 'places') +
      listRow('places', 'Своё место') +
      '</div></div>';

    html += '<div class="card"><div class="card-head"><span class="card-title">5. Профессионалы и службы</span></div>' +
      '<div class="card-body">' +
      area('pros', 'Кто может помочь профессионально', plan.pros,
        'Например: мой психиатр (телефон), психотерапевт, регистратура, кризисная линия…', 2) +
      '<p class="hint">112 — если есть угроза жизни себе или другим. Он всегда на экране «Стало тяжело».</p>' +
      '</div></div>';

    html += '<div class="card"><div class="card-head"><span class="card-title">6. Ограничить доступ к средствам</span></div>' +
      '<div class="card-body">' +
      area('remove', 'Что убрать подальше на это время', plan.remove,
        'Например: таблетки с запасом — попросить близкого хранить; алкоголь; острые предметы; ключи от машины…', 3) +
      '<p class="hint">Это делается заранее и не потому, что «слабость», а чтобы в самый трудный момент решение не принималось на пике. Если проще — попроси близкого помочь с этим.</p>' +
      '</div></div>';

    html += '<div class="card"><div class="card-head"><span class="card-title">7. Ради чего остаться</span></div>' +
      '<div class="card-body">' +
      '<p class="hint">Даже одна причина. Отметь подходящие или впиши свои.</p>' +
      chipList(C().REASONS_LIVE, plan.reasons, 'reasons') +
      listRow('reasons', 'Своя причина') +
      '<div style="margin-top:10px">' +
      area('reasons', 'Что для меня важно и ради чего я остаюсь', plan.reasons,
        'Например: мама, кот, работа, музыка, планы, вера, желание увидеть, как всё наладится…', 3) +
      '</div>' +
      '<p class="hint">В трудный момент память подводит — поэтому эти слова лучше держать записанными.</p>' +
      '</div></div>';

    html += '<div class="card"><div class="card-head"><span class="card-title">Кому позвонить</span>' +
      '<span class="card-preview" data-contact-count>' + (plan.contacts.length || 'пока пусто') + '</span></div>' +
      '<div class="card-body">' +
      '<div data-plan-contacts>' + plan.contacts.map(contactRowHtml).join('') + '</div>' +
      '<button type="button" class="add-btn" data-add-contact>+ Добавить контакт</button>' +
      '<p class="hint">Близкий человек, друг, врач или регистратура. На экране «Стало тяжело» рядом с ними будут кнопки позвонить. Если есть угроза жизни — 112, он на экране помощи всегда.</p>' +
      '</div></div>';

    html += '<div class="card"><div class="card-head"><span class="card-title">Мои фразы</span>' +
      '<span class="card-preview">' + (plan.phrases.length ? plan.phrases.length : 'пока нет') + '</span></div>' +
      '<div class="card-body">' +
      (plan.phrases.length
        ? '<div class="chips">' + plan.phrases.map(p => '<span class="chip plain">' + U.esc(p) +
          ' <button type="button" class="chip small" data-plist-del="phrases" data-plist-val="' + U.esc(p) + '" aria-label="Удалить">×</button></span>').join('') + '</div>'
        : '<p class="hint">Фразы, которые помогают вспомнить, что тяжесть проходит и ты не один(а). Их можно добавить здесь или на экране «Стало тяжело».</p>') +
      listRow('phrases', 'Например: это пройдёт, я уже проходил(а) через это') +
      '<div style="margin-top:10px"><button type="button" class="btn" data-goto="#/help">Открыть экран помощи</button></div>' +
      '</div></div>';

    html += '<p class="hint plan-note">План хранится только на этом телефоне и попадает в отчёт врачу. Это не лечение и не заменяет помощь специалиста.</p>';

    container.innerHTML = html;
    bind(container, signal);
  }

  function readPlan(container) {
    const plan = S().plan();
    container.querySelectorAll('[data-plan-field]').forEach(el => {
      const v = el.value;
      // подсказки-чипы хранят массив; строку из textarea тоже сведём к строке (v29-тест ждёт строку)
      plan[el.getAttribute('data-plan-field')] = v;
    });
    plan.contacts = Array.from(container.querySelectorAll('[data-plan-contact]')).map(row => ({
      name: (row.querySelector('[data-contact="name"]') || {}).value || '',
      phone: (row.querySelector('[data-contact="phone"]') || {}).value || ''
    })).filter(c => c.name.trim() || c.phone.trim());
    return plan;
  }

  function saveFromDom(container) {
    const saved = S().savePlan(readPlan(container));
    const st = container.querySelector('[data-plan-state]');
    if (st) st.textContent = U.saveStateText(S().lastSaveOk);
    const count = container.querySelector('[data-contact-count]');
    if (count) count.textContent = saved && saved.contacts.length ? String(saved.contacts.length) : 'пока пусто';
  }

  function bind(container, signal) {
    container.addEventListener('input', ev => {
      if (ev.target.matches('[data-plan-field],[data-contact]')) saveFromDom(container);
    }, { signal });
    container.addEventListener('change', ev => {
      if (ev.target.matches('[data-plan-field],[data-contact]')) saveFromDom(container);
    }, { signal });

    container.addEventListener('keydown', ev => {
      if (ev.key === 'Enter' && ev.target.matches('[data-plist]')) {
        ev.preventDefault();
        const key = ev.target.getAttribute('data-plist');
        const val = ev.target.value.trim();
        if (!val) return;
        const plan = readPlan(container);
        const arr = asList(plan[key]);
        if (arr.indexOf(val) < 0) arr.push(val.slice(0, 160));
        plan[key] = arr;
        S().savePlan(plan);
        D.rerender();
      }
    }, { signal });

    container.addEventListener('click', ev => {
      if (ev.target.closest('[data-print]')) {
        U.preparePrint();
        window.print();
        return;
      }
      const chip = ev.target.closest('[data-pchip]');
      if (chip) {
        const key = chip.getAttribute('data-pchip');
        const val = chip.getAttribute('data-pval');
        const plan = readPlan(container);
        const arr = asList(plan[key]);
        const i = arr.indexOf(val);
        if (i >= 0) arr.splice(i, 1);
        else arr.push(val);
        plan[key] = arr;
        S().savePlan(plan);
        D.rerender();
        return;
      }
      const addBtn = ev.target.closest('[data-plist-add]');
      if (addBtn) {
        const key = addBtn.getAttribute('data-plist-add');
        const inp = container.querySelector('[data-plist="' + key + '"]');
        const val = inp ? inp.value.trim() : '';
        if (!val) return;
        const plan = readPlan(container);
        const arr = asList(plan[key]);
        if (arr.indexOf(val) < 0) arr.push(val.slice(0, 160));
        plan[key] = arr;
        S().savePlan(plan);
        D.rerender();
        return;
      }
      const delBtn = ev.target.closest('[data-plist-del]');
      if (delBtn) {
        const key = delBtn.getAttribute('data-plist-del');
        const val = delBtn.getAttribute('data-plist-val');
        const plan = readPlan(container);
        const arr = asList(plan[key]).filter(x => x !== val);
        plan[key] = arr;
        S().savePlan(plan);
        D.rerender();
        return;
      }
      if (ev.target.closest('[data-add-contact]')) {
        const host = container.querySelector('[data-plan-contacts]');
        if (!host) return;
        host.insertAdjacentHTML('beforeend', contactRowHtml());
        const inp = host.lastElementChild.querySelector('[data-contact="name"]');
        if (inp) inp.focus();
        return;
      }
      const del = ev.target.closest('[data-del-contact]');
      if (del) {
        const row = del.closest('[data-plan-contact]');
        if (row) row.remove();
        saveFromDom(container);
        D.toast('Контакт удалён');
      }
    }, { signal });
  }

  D.views = D.views || {};
  D.views.plan = { render };
})();
