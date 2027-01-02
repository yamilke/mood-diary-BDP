/* «Помощь → Близкому»: лист для близкого по Крейсману — система SET-UP,
 * правила разговора и готовые фразы. Печатается и показывается с телефона. */
(function () {
  'use strict';
  const D = (window.D = window.D || {});
  const U = D.util;
  const C = () => D.content || {};

  function render(view, signal) {
    let html = '<div class="view-head"><h1>Близкому</h1></div>' + U.segSwitch('pomosh', '#/close');

    html += '<div class="row" style="margin-bottom:12px"><button type="button" class="btn small ghost no-print" data-print>Распечатать или сохранить в PDF</button></div>';

    html += '<div class="card pad">' +
      '<h3>Что важно знать</h3>' +
      '<p>Пограничное расстройство — это не капризы и не манипуляция. Марша Лайнен описывала его так: у человека ' +
      '«попросту отсутствует эмоциональный кожный покров. Даже малейшее касание или движение может причинить невообразимые страдания».</p>' +
      '<p class="hint">Поэтому сила реакции часто не соответствует поводу. Это не про вас и не про неуважение.</p>' +
      '</div>';

    const setup = C().SETUP || { title: '', parts: [], missing: [] };
    html += '<div class="card pad">' +
      '<h3>' + U.esc(setup.title) + '</h3>' +
      '<p class="hint">Пять элементов трудного разговора. Если разговор идёт плохо — почти всегда не хватает одного из них.</p>' +
      (setup.parts || []).map(p => '<div class="phrase"><b>' + p.key + ' · ' + U.esc(p.title) + '</b>' + U.esc(p.text) + '</div>').join('') +
      '<div class="section-title" style="margin-top:14px">Как понять, чего не хватило</div>' +
      '<div class="kv">' + (setup.missing || []).map(m =>
        '<div class="kv-row"><span class="kv-key">' + U.esc(m.reply) + '</span><span class="kv-val" style="font-weight:500">' + U.esc(m.lack) + '</span></div>').join('') + '</div>' +
      '</div>';

    html += '<div class="card pad">' +
      '<h3>Правила, которые помогают</h3>' +
      '<ol class="steps">' + (C().CLOSE_RULES || []).map(r => '<li>' + U.esc(r) + '</li>').join('') + '</ol>' +
      '</div>';

    html += '<div class="card pad">' +
      '<h3>Готовые фразы</h3>' +
      (C().CLOSE_PHRASES || []).map(f => '<div class="phrase">' + U.esc(f) + '</div>').join('') +
      '</div>';

    html += '<div class="card pad">' +
      '<h3>Чего лучше не делать</h3>' +
      '<ul class="plain-list">' +
      '<li>Спорить с чувствами: «ничего страшного», «ты преувеличиваешь».</li>' +
      '<li>Обещать то, что не сможете выполнить, — пустые угрозы хуже честного «нет».</li>' +
      '<li>Уступать только чтобы закончить разговор: потом это вернётся взрывом.</li>' +
      '<li>Ставить ультиматумы в момент, когда человек на пике.</li>' +
      '<li>Брать на себя роль спасателя и решать за него.</li>' +
      '</ul>' +
      '</div>';

    html += '<div class="card pad">' +
      '<h3>Про вас самих</h3>' +
      '<p>«Перемены — это реально тяжёлая работа», и она требует сил у всех. «Альтруистический эгоизм» — сначала позаботиться ' +
      'о своих базовых потребностях, иначе помогать будет нечем.</p>' +
      '<p class="hint">Если отношения стали небезопасными для вас — это отдельный и важный разговор. Забота о себе не предательство.</p>' +
      '</div>';

    html += '<p class="disclaimer">Это памятка по книге Крейсмана и Страус «Я ненавижу тебя, только не бросай меня» ' +
      'и по материалам ДБТ. Она не заменяет консультацию специалиста или семейную терапию.</p>';

    view.innerHTML = html;

    view.addEventListener('click', ev => {
      if (ev.target.closest('[data-print]')) {
        U.preparePrint();
        window.print();
      }
    }, { signal });
  }

  D.views = D.views || {};
  D.views.close = { render };
})();
