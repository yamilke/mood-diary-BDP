/* Экран «Навыки»: справочник навыков и техник — то, что можно открыть в любой момент. */
(function () {
  'use strict';
  const D = (window.D = window.D || {});
  const U = D.util;
  const C = () => D.content || {};

  function skillHtml(s) {
    return '<details class="card skill-card">' +
      '<summary><span class="grow">' + U.esc(s.title) +
      (s.tag ? '<span class="skill-tag">' + U.esc(s.tag) + '</span>' : '') + '</span></summary>' +
      '<div class="details-body">' +
      '<ol class="steps">' + s.steps.map(t => '<li>' + U.esc(t) + '</li>').join('') + '</ol>' +
      (s.note ? '<p class="skill-note">' + U.esc(s.note) + '</p>' : '') +
      '</div></details>';
  }

  function groupHtml(g) {
    return '<section data-skill-group>' +
      '<div class="section-title">' + U.esc(g.title) + '</div>' +
      '<p class="lead" style="margin:0 2px 10px">' + U.esc(g.lead) + '</p>' +
      g.skills.map(skillHtml).join('') +
      '</section>';
  }

  function render(view, signal) {
    const st = D.store.settings();
    const days = D.store.count();

    let html = '<h1>Навыки</h1>' +
      '<p class="lead">Коротко и по шагам. Открывай то, что ближе к тому, как ты себя сейчас чувствуешь.</p>';

    html += '<div class="card tight">' +
      '<div class="row"><button type="button" class="btn critical grow" data-goto="#/help">Стало тяжело</button>' +
      '<button type="button" class="btn grow" data-goto="#/plan">Мой план</button></div>' +
      '<p class="hint">Если есть мысли о смерти или желание навредить себе — сразу открой «Стало тяжело» или позвони 112.</p>' +
      '</div>';

    if (!st.introDone) {
      html += '<div class="card pad" data-intro>' +
        '<h3>С чего начать</h3>' +
        '<p>Навыки работают, когда их тренируют в спокойствии, а не в момент, когда уже накрыло. Начни с двух шагов:</p>' +
        '<ol class="steps">' +
        '<li>Открой «План» и запиши хотя бы одну причину жить и одного человека, которому можно позвонить.</li>' +
        '<li>Вечером отметь в «Дневнике», какие навыки пытался(ась) использовать. Даже 0 — это уже наблюдение.</li>' +
        '</ol>' +
        '<p class="hint">В книге Кёрнера это называется «куй железо, пока холодно».</p>' +
        '<button type="button" class="btn small" data-intro-done>Понятно, скрыть</button>' +
        '</div>';
    }

    if (days === 0) {
      html += '<div class="info"><p><b>Пока нет записей в дневнике.</b> Это нормально: справочник работает и сам по себе. ' +
        'Дневник нужен, чтобы через месяц увидеть, что именно помогает именно тебе.</p></div>';
    }

    html += '<div class="card tight no-print">' +
      '<input type="search" class="inp" id="skillSearch" placeholder="Найти навык: дыхание, стыд, границы…" aria-label="Поиск по навыкам">' +
      '</div>';

    html += '<div id="skillList">' + (C().SKILL_GROUPS || []).map(groupHtml).join('') + '</div>';

    html += '<div class="empty" id="skillEmpty" hidden><div class="empty-ico">🔍</div><p>Ничего не нашлось. Попробуй другое слово.</p></div>';

    html += '<p class="disclaimer">Это не диагноз и не замена лечению. Приложение помогает помнить то, что описано в книгах по ДБТ и ПРЛ, ' +
      'и держать под рукой план на трудный момент. Решения о лечении принимает врач.</p>';

    view.innerHTML = html;

    const done = view.querySelector('[data-intro-done]');
    if (done) done.addEventListener('click', () => {
      D.store.setSettings({ introDone: true });
      D.rerender();
    }, { signal });

    const search = view.querySelector('#skillSearch');
    if (search) {
      search.addEventListener('input', () => {
        const q = U.tagKey(search.value);
        let shown = 0;
        view.querySelectorAll('[data-skill-group]').forEach(sec => {
          let any = 0;
          sec.querySelectorAll('.skill-card').forEach(card => {
            const hit = !q || U.tagKey(card.textContent).indexOf(q) >= 0;
            card.hidden = !hit;
            if (hit) any++;
          });
          sec.hidden = any === 0;
          shown += any;
        });
        const empty = view.querySelector('#skillEmpty');
        if (empty) empty.hidden = shown > 0;
      }, { signal });
    }
  }

  D.views = D.views || {};
  D.views.skills = { render };
})();
