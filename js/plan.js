/* Экран «План на трудный момент»: план безопасности — признаки, шаги, люди, ограничение доступа. */
(function () {
  'use strict';
  const D = (window.D = window.D || {});
  const U = D.util;
  const S = () => D.store;

  function contactRowHtml(c) {
    c = c || { name: '', phone: '' };
    return '<div class="row-line plan-contact" data-plan-contact>' +
      '<input class="inp" data-contact="name" placeholder="Имя" value="' + U.esc(c.name) + '">' +
      '<input class="inp" type="tel" inputmode="tel" data-contact="phone" placeholder="Телефон" value="' + U.esc(c.phone) + '">' +
      '<button type="button" class="row-del" data-del-contact aria-label="Удалить контакт">' +
      '<svg viewBox="0 0 24 24" width="18" height="18"><path fill="currentColor" d="M6 6h12v2H6V6Zm2 4h2v8H8v-8Zm6 0h2v8h-2v-8Z"/></svg>' +
      '</button></div>';
  }

  function area(field, label, value, placeholder, rows) {
    return '<label class="field plan-field"><span>' + label + '</span>' +
      '<textarea class="inp ta" rows="' + (rows || 3) + '" data-plan-field="' + field + '" placeholder="' +
      U.esc(placeholder) + '">' + U.esc(value || '') + '</textarea></label>';
  }

  function render(container, signal) {
    const plan = S().plan();

    let html = '<div class="view-head"><h1>План на трудный момент</h1>' +
      '<p class="sub">Это план безопасности: заполни заранее, пока относительно спокойно. В трудный момент открой «Стало тяжело» — там будут твои слова, навыки, дыхание и контакты.</p></div>';

    html += '<div class="btn-col plan-top">' +
      '<button type="button" class="btn primary" data-goto="#/help">Стало тяжело — открыть помощь</button>' +
      '<button type="button" class="btn" data-goto="#/chains">Разбор ситуации</button>' +
      '</div>';

    html += '<div class="card"><div class="card-head"><span class="card-title">1. Ранние признаки</span>' +
      '<span class="savestate" data-plan-state>Сохраняется само</span></div>' +
      '<div class="card-body">' +
      area('signs', 'Как я замечаю, что становится тяжелее', plan.signs,
        'Например: перестаю отвечать близким, плохо сплю, всё сильнее тревожусь, хочется закрыться, появляются мысли «исчезнуть»…', 3) +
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
      area('helps', 'Что помогает', plan.helps,
        'Например: позвонить сестре, выйти на улицу, подышать, тёплый душ, любимая музыка…', 3) +
      '<p class="hint">Эти слова будут на экране «Стало тяжело» под рукой.</p>' +
      area('notHelps', 'Что не помогает или делает хуже', plan.notHelps,
        'Например: оставаться одному, листать соцсети, не спать до утра, спорить в переписке…', 2) +
      '</div></div>';

    html += '<div class="card"><div class="card-head"><span class="card-title">4. Люди и места</span></div>' +
      '<div class="card-body">' +
      area('people', 'К кому и куда можно пойти', plan.people,
        'Например: к маме, к другу, в круглосуточное кафе, в парк, в храм…', 2) +
      '<p class="hint">Место, где спокойнее и есть люди рядом, — тоже помощь. Не оставаться одному(ой) — это шаг, а не слабость.</p>' +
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
      area('reasons', 'Что для меня важно и ради чего я остаюсь', plan.reasons,
        'Например: мама, кот, работа, музыка, планы, вера, желание увидеть, как всё наладится…', 3) +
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
        ? '<ul class="good-list plan-phrases">' + plan.phrases.map(p => '<li>' + U.esc(p) + '</li>').join('') + '</ul>'
        : '<p class="hint">Фразы, которые помогают вспомнить, что тяжесть проходит и ты не один(а). Добавить их можно на экране «Стало тяжело».</p>') +
      '<button type="button" class="btn" data-goto="#/help">Добавить фразы на экране помощи</button>' +
      '</div></div>';

    html += '<p class="hint plan-note">План хранится только на этом телефоне и попадает в отчёт врачу. Это не лечение и не заменяет помощь специалиста.</p>';

    container.innerHTML = html;
    bind(container, signal);
  }

  function readPlan(container) {
    const plan = S().plan();
    container.querySelectorAll('[data-plan-field]').forEach(el => {
      plan[el.getAttribute('data-plan-field')] = el.value;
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
    if (st) st.textContent = S().lastSaveOk === false ? 'Не сохранено' : 'Сохранено ✓';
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

    container.addEventListener('click', ev => {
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
