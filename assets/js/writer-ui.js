/* UI for the AI writing assistants (letter, reply, resume; BM + EN). The form names its tool in data-tool and its
   option fields in data-opts; the main text box has data-main. Sends the instructions from TBBWriter to the AI worker
   (POST /text), then shows each part of the answer as a card with its own copy button, plus copy all, save as .txt
   and print. Only the chosen options go in the URL hash, never the visitor's text. */
(function () {
  'use strict';
  var A = window.TBBAi, W = window.TBBWriter, K = window.TBBAiKit;
  var form = document.getElementById('wForm');
  if (!A || !W || !K || !form) return;
  var $ = function (id) { return document.getElementById(id); };
  var ms = K.ms, tool = form.getAttribute('data-tool'), api = form.getAttribute('data-api');
  var opts = (form.getAttribute('data-opts') || '').split(',').filter(Boolean);
  var main = form.querySelector('[data-main]'), list = $('wList'), cards = [];
  var T = ms ? { working: 'AI sedang menulis…', copy: 'Salin', option: 'Pilihan ', none: 'AI tidak memberikan jawapan. Cuba lagi.', done: 'Siap. Semak dan isi ruang dalam [kurungan] sebelum menghantar.' }
    : { working: 'The AI is writing…', copy: 'Copy', option: 'Option ', none: 'The AI returned nothing. Please try again.', done: 'Done. Check it and fill in anything in [brackets] before sending.' };

  K.counter(main, $('wCount'), W.FACTS.details[tool] || 1500);
  K.submitShortcut(main, form);

  function allText() { return cards.map(function (c) { return (c.title ? c.title + '\n' : '') + c.text; }).join('\n\n'); }

  function render(parts) {
    cards = parts; list.textContent = '';
    parts.forEach(function (c, i) {
      var card = document.createElement('article'), p = document.createElement('p'), bar = document.createElement('div'), b = document.createElement('button');
      card.className = 'pcard w-card';
      var title = c.title || ((tool === 'reply' || tool === 'wish') && parts.length > 1 ? T.option + (i + 1) : '');
      if (title) { var h = document.createElement('h3'); h.textContent = title; card.appendChild(h); }
      p.className = 'w-text'; p.textContent = c.text;
      b.type = 'button'; b.className = 'btn ghost sm'; b.textContent = T.copy; K.copy(b, function () { return c.text; });
      bar.className = 'pc-actions'; bar.appendChild(b);
      card.appendChild(p); card.appendChild(bar); list.appendChild(card);
    });
  }

  // Cards already rendered at build time (the worked example) get working copy buttons.
  cards = Array.prototype.map.call(list.querySelectorAll('.w-card'), function (card) {
    var h = card.querySelector('h3'), text = card.querySelector('.w-text').textContent, b = card.querySelector('button');
    if (b) K.copy(b, function () { return text; });
    return { title: h ? h.textContent : '', text: text };
  });
  K.copy($('wCopyAll'), allText);
  $('wSave').addEventListener('click', function () {
    var url = URL.createObjectURL(new Blob([allText()], { type: 'text/plain;charset=utf-8' })), a = document.createElement('a');
    a.href = url; a.download = form.getAttribute('data-file') + '.txt'; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  });
  $('wPrint').addEventListener('click', function () { window.print(); });

  function values() {
    var o = {};
    Array.prototype.forEach.call(form.elements, function (el) { if (el.name && (el.type !== 'radio' || el.checked)) o[el.name] = el.value; });
    return o;
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!main.value.trim() && !form.hasAttribute('data-free')) { $('wStatus').textContent = A.errorText('empty', ms ? 'ms' : 'en'); main.focus(); return; }
    var body = W.build(tool, values());
    K.busy($('wGo'), true, T.working); $('wStatus').textContent = T.working; $('wResult').setAttribute('aria-busy', 'true');
    A.request(api, '/text', body, 60000).then(function (j) {
      var parts = W.parse(tool, j.text);
      if (!parts.length) { $('wStatus').textContent = T.none; return; }
      var ex = $('wExample'); if (ex) ex.hidden = true;
      render(parts); $('wStatus').textContent = T.done; $('wLive').textContent = parts[0].text.slice(0, 200);
      $('wResult').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, function (err) { $('wStatus').textContent = A.errorText(err.message, ms ? 'ms' : 'en'); })
      .then(function () { K.busy($('wGo'), false); $('wResult').removeAttribute('aria-busy'); });
  });
  form.addEventListener('change', function (e) { if (opts.indexOf(e.target.name) >= 0) K.saveOptions(form, opts); });

  // Starter chips fill one or more fields (JSON in data-fill) for the visitor to edit.
  Array.prototype.forEach.call(form.querySelectorAll('[data-fill]'), function (b) {
    b.addEventListener('click', function () {
      var f = JSON.parse(b.getAttribute('data-fill'));
      Object.keys(f).forEach(function (k) { var el = form.elements[k]; if (el) el.value = f[k]; });
      main.dispatchEvent(new Event('input')); main.focus();
    });
  });
  K.loadOptions(form, opts);
})();
