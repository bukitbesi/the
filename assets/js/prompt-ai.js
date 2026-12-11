/* "Rewrite with AI" for the AI Prompt Generator and Image to Prompt pages (EN + BM). Takes the first prompt card as a
   draft and asks the site's AI worker (POST /text, task "prompt") to rewrite it as one polished prompt in the chosen
   app's format. Only the prompt text is sent, never a photo; the reply is shown in its own card and not stored. */
(function () {
  'use strict';
  var A = window.TBBAi, box = document.getElementById('pAi');
  var form = document.getElementById('promptForm') || document.getElementById('imgForm');
  if (!A || !box || !form) return;
  var ms = document.documentElement.lang === 'ms', lang = ms ? 'ms' : 'en', api = box.getAttribute('data-api');
  var $ = function (id) { return document.getElementById(id); };
  var go = $('pAiGo'), card = $('pAiCard'), out = $('pAiText'), status = $('pAiStatus'), note = status.textContent;
  var T = ms ? { working: 'AI sedang menulis prompt…', done: 'Siap. Prompt AI di atas; kad asal kekal di bawah.', copied: 'Disalin ✓', empty: 'Masukkan subjek dahulu untuk membina prompt.' }
    : { working: 'The AI is writing your prompt…', done: 'Done. The AI prompt is above; the original cards stay below.', copied: 'Copied ✓', empty: 'Add a subject first to build a prompt.' };

  function draft() { return ($('pt-main') && $('pt-main').textContent || '').trim(); }
  function negative() { var n = $('pn-main'); return n && !n.hidden ? ($('pnt-main').textContent || '').trim() : ''; }

  go.addEventListener('click', function () {
    var d = draft(), mode = form.elements.mode && form.elements.mode.value === 'video' ? 'video' : 'image';
    if (!d || !form.elements.subject || !form.elements.subject.value.trim()) { status.textContent = T.empty; return; }
    var label = go.textContent;
    go.disabled = true; go.textContent = T.working; status.textContent = T.working; box.setAttribute('aria-busy', 'true');
    var body = A.promptWriter({ draft: d, negative: negative(), mode: mode, platform: form.elements.platform.value, name: ($('pPlatform') || {}).textContent });
    A.request(api, '/text', body).then(function (j) {
      out.textContent = A.clean(j.text);
      card.hidden = false;
      status.textContent = T.done;
    }, function (e) { status.textContent = A.errorText(e.message, lang); })
      .then(function () { go.disabled = false; go.textContent = label; box.removeAttribute('aria-busy'); });
  });

  $('pAiCopy').addEventListener('click', function () {
    var b = this, text = out.textContent, old = b.textContent;
    if (!text) return;
    var done = function () { b.textContent = T.copied; setTimeout(function () { b.textContent = old; }, 1600); };
    var fallback = function () {
      var t = document.createElement('textarea'); t.value = text; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.opacity = '0';
      document.body.appendChild(t); t.select();
      try { document.execCommand('copy'); done(); } catch (e) { /* the text stays selectable on the card */ }
      t.remove();
    };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, fallback);
    else fallback();
  });
  // A changed idea makes the old AI prompt stale.
  form.addEventListener('input', function () { if (!card.hidden) { card.hidden = true; status.textContent = note; } });
})();
