/* Photo to cartoon UI (BM + EN), two engines:
   - AI cartoon (default): on request, a copy of the photo shrunk to 512 px is sent once to the site's AI worker
     (POST /cartoon, FLUX.2 [klein] 4B image editing) and the redrawn picture comes back; nothing is stored.
   - Private filter: the picture never leaves the browser; it is drawn on a canvas and passed to TBBCartoon.cartoon().
   Both show the result with a before/after slider. Settings (never the picture) live in the URL hash. If the AI is
   busy or today's allowance is used up, the private filter takes over so the visitor still gets a cartoon. */
(function () {
  'use strict';
  var X = window.TBBCartoon, A = window.TBBAi;
  var form = document.getElementById('cartoonForm');
  if (!X || !form) return;
  var ms = document.documentElement.lang === 'ms', lang = ms ? 'ms' : 'en';
  var api = form.getAttribute('data-api');
  var $ = function (id) { return document.getElementById(id); };
  var f = function (n) { return form.elements[n]; };
  var T = ms ? {
    working: 'Sedang melukis kartun…', done: function (ms2, w, h) { return 'Siap dalam ' + (ms2 / 1000).toFixed(1) + ' saat · ' + w + ' × ' + h + ' px. Gambar tidak dimuat naik.'; },
    bad: 'Fail ini bukan gambar yang boleh dibaca. Cuba JPG, PNG atau WebP.', file: 'kartun', colors: 'warna',
    aiReady: 'Pilih gaya AI, kemudian tekan "Hasilkan kartun AI".', aiWorking: 'AI sedang melukis semula gambar anda… (10 hingga 30 saat)',
    aiDone: function (s) { return 'Siap dalam ' + s + ' saat. Gambar tidak disimpan.'; }, fallback: ' Kartun penapis peribadi ditunjukkan sebagai ganti.'
  } : {
    working: 'Drawing your cartoon…', done: function (ms2, w, h) { return 'Done in ' + (ms2 / 1000).toFixed(1) + ' s · ' + w + ' × ' + h + ' px. Your picture was not uploaded.'; },
    bad: 'This file is not a picture the browser can read. Try JPG, PNG or WebP.', file: 'cartoon', colors: 'colours',
    aiReady: 'Pick an AI style, then press "Make my AI cartoon".', aiWorking: 'The AI is redrawing your photo… (10 to 30 seconds)',
    aiDone: function (s) { return 'Done in ' + s + ' s. Your picture was not stored.'; }, fallback: ' Showing the private filter cartoon instead.'
  };
  var src = null, srcW = 0, srcH = 0, name = 'photo', busy = 0, aiBusy = false;
  var cin = $('cIn'), cout = $('cOut'), aiGo = $('cAiGo');

  function engine() { var r = form.querySelector('input[name=engine]:checked'); return r && r.value === 'filter' ? 'filter' : 'ai'; }
  function aiStyle() { var r = form.querySelector('input[name=aistyle]:checked'); return r ? r.value : 'toon3d'; }
  function styleValue() { var r = form.querySelector('input[name=style]:checked'); return r ? r.value : 'classic'; }
  function setEngine(e) {
    var r = form.querySelector('input[name=engine][value="' + e + '"]'); if (r) r.checked = true;
    Array.prototype.forEach.call(form.querySelectorAll('[data-engine]'), function (el) { el.hidden = el.getAttribute('data-engine') !== e; });
    $('cPalette').hidden = true;
  }

  function syncOutputs() {
    ['colors', 'smooth', 'line', 'thick'].forEach(function (k) { var o = $('o_' + k); if (o) o.textContent = k === 'line' ? Math.round(f(k).value * 100) + '%' : f(k).value; });
    var sk = styleValue() === 'sketch';
    ['colors', 'smooth', 'line', 'thick'].forEach(function (k) { $('w_' + k).hidden = sk || engine() !== 'filter'; });
  }
  // Choosing a style loads its preset into the sliders.
  function applyPreset(style) {
    var s = X.STYLES[style];
    if (s.mode === 'sketch') return;
    f('colors').value = s.colors; f('smooth').value = s.smooth; f('line').value = s.line; f('thick').value = s.thick;
  }

  function hash() {
    if (engine() === 'ai') {
      history.replaceState(null, '', aiStyle() !== 'toon3d' ? '#ai=' + aiStyle() : location.pathname);
      return;
    }
    var parts = ['engine=filter', 'style=' + styleValue()], s = X.STYLES[styleValue()];
    ['colors', 'smooth', 'line', 'thick'].forEach(function (k) { if (s.mode !== 'sketch' && Number(f(k).value) !== s[k]) parts.push(k + '=' + f(k).value); });
    history.replaceState(null, '', '#' + parts.join('&'));
  }
  function fromHash() {
    if (location.hash.length < 2) return;
    var kv = {};
    location.hash.slice(1).split('&').forEach(function (p) { var i = p.indexOf('='); if (i > 0) kv[p.slice(0, i)] = decodeURIComponent(p.slice(i + 1)); });
    if (kv.ai) { var a = form.querySelector('input[name=aistyle][value="' + kv.ai + '"]'); if (a) a.checked = true; }
    // Links from before the AI engine (style=…) open the private filter.
    if (kv.engine === 'filter' || (kv.style && !kv.ai)) setEngine('filter');
    if (kv.style && X.STYLES[kv.style]) { var r = form.querySelector('input[name=style][value="' + kv.style + '"]'); if (r) { r.checked = true; applyPreset(kv.style); } }
    ['colors', 'smooth', 'line', 'thick'].forEach(function (k) { if (kv[k] !== undefined) f(k).value = kv[k]; });
  }

  function render() {
    if (!src) return;
    var job = ++busy;
    $('cStatus').textContent = T.working;
    $('cResult').setAttribute('aria-busy', 'true');
    // Let the status paint before the heavy work starts.
    setTimeout(function () {
      if (job !== busy) return;
      var t = performance.now();
      var r = X.cartoon(new Uint8ClampedArray(src.data), srcW, srcH, { style: styleValue(), colors: f('colors').value, smooth: f('smooth').value, line: f('line').value, thick: f('thick').value });
      cout.getContext('2d').putImageData(new ImageData(r.data, srcW, srcH), 0, 0);
      var sw = $('cPalette'); sw.textContent = '';
      r.palette.forEach(function (c) { var s = document.createElement('span'); s.style.background = 'rgb(' + c.join(',') + ')'; s.title = 'rgb(' + c.join(', ') + ')'; sw.appendChild(s); });
      sw.hidden = !r.palette.length;
      $('cStatus').textContent = T.done(performance.now() - t, srcW, srcH);
      $('cLive').textContent = T.done(performance.now() - t, srcW, srcH);
      $('cResult').removeAttribute('aria-busy');
      $('cDownload').disabled = false;
    }, 30);
  }

  // Shows the untouched photo on both sides until the AI result arrives.
  function showOriginal() {
    cout.getContext('2d').putImageData(src, 0, 0);
    $('cDownload').disabled = true;
    $('cStatus').textContent = T.aiReady;
  }

  function aiRun() {
    if (!src || aiBusy || !A) return;
    aiBusy = true; ++busy;
    var t0 = Date.now(), d = X.fit(srcW, srcH, 512), small = document.createElement('canvas');
    small.width = d.w; small.height = d.h;
    small.getContext('2d').drawImage(cin, 0, 0, d.w, d.h);
    var label = aiGo.textContent;
    aiGo.disabled = true; aiGo.textContent = T.aiWorking;
    $('cStatus').textContent = T.aiWorking; $('cResult').setAttribute('aria-busy', 'true');
    A.request(api, '/cartoon', { image: small.toDataURL('image/jpeg', 0.9), style: aiStyle(), w: d.w, h: d.h }, 90000).then(function (j) {
      return new Promise(function (resolve, reject) {
        var img = new Image();
        img.onload = function () {
          cout.getContext('2d').drawImage(img, 0, 0, srcW, srcH);
          var s = ((Date.now() - t0) / 1000).toFixed(1);
          $('cStatus').textContent = T.aiDone(s); $('cLive').textContent = T.aiDone(s);
          $('cDownload').disabled = false;
          resolve();
        };
        img.onerror = function () { reject(new Error('busy')); };
        img.src = 'data:' + A.mimeOf(j.image) + ';base64,' + j.image;
      });
    }).catch(function (e) {
      var msg = A.errorText(e.message, lang);
      // Busy or out of allowance: the private filter still gives a cartoon right away.
      if (/quota|busy|daily|offline|unset/.test(e.message)) { setEngine('filter'); syncOutputs(); hash(); render(); msg += T.fallback; setTimeout(function () { $('cStatus').textContent = msg; }, 60); }
      $('cStatus').textContent = msg;
    }).then(function () { aiBusy = false; aiGo.disabled = !src; aiGo.textContent = label; $('cResult').removeAttribute('aria-busy'); });
  }

  function load(file) {
    if (!file || !/^image\//.test(file.type)) { $('cStatus').textContent = T.bad; return; }
    name = (file.name || 'photo').replace(/\.[^.]+$/, '').replace(/[^\w-]+/g, '-').slice(0, 40) || 'photo';
    var url = URL.createObjectURL(file), img = new Image();
    img.onload = function () {
      var d = X.fit(img.naturalWidth, img.naturalHeight);
      srcW = d.w; srcH = d.h;
      [cin, cout].forEach(function (c) { c.width = srcW; c.height = srcH; });
      var ctx = cin.getContext('2d');
      ctx.drawImage(img, 0, 0, srcW, srcH);
      src = ctx.getImageData(0, 0, srcW, srcH);
      URL.revokeObjectURL(url);
      $('cStage').style.aspectRatio = srcW + ' / ' + srcH;
      $('cStage').hidden = false; $('cEmpty').hidden = true; $('cSplitWrap').hidden = false;
      $('cDropText').hidden = true;
      var prev = $('cPreview'); prev.src = cin.toDataURL('image/jpeg', 0.7); prev.hidden = false;
      aiGo.disabled = false;
      if (engine() === 'filter') render(); else showOriginal();
    };
    img.onerror = function () { $('cStatus').textContent = T.bad; URL.revokeObjectURL(url); };
    img.src = url;
  }

  $('cFile').addEventListener('change', function () { load(this.files[0]); });
  var drop = $('cDrop');
  ['dragenter', 'dragover'].forEach(function (e) { drop.addEventListener(e, function (ev) { ev.preventDefault(); drop.classList.add('over'); }); });
  ['dragleave', 'drop'].forEach(function (e) { drop.addEventListener(e, function (ev) { ev.preventDefault(); drop.classList.remove('over'); }); });
  drop.addEventListener('drop', function (ev) { if (ev.dataTransfer.files[0]) load(ev.dataTransfer.files[0]); });
  window.addEventListener('paste', function (ev) {
    var items = (ev.clipboardData || {}).items || [];
    for (var i = 0; i < items.length; i++) if (items[i].type.indexOf('image/') === 0) { load(items[i].getAsFile()); break; }
  });

  form.addEventListener('change', function (ev) {
    var n = ev.target.name;
    if (n === 'engine') { setEngine(engine()); syncOutputs(); hash(); if (src) { if (engine() === 'filter') render(); else showOriginal(); } return; }
    if (n === 'aistyle') { hash(); return; }
    if (n === 'style') applyPreset(ev.target.value);
    syncOutputs(); hash(); render();
  });
  form.addEventListener('input', function (ev) { if (ev.target.type === 'range') syncOutputs(); });
  form.addEventListener('submit', function (ev) { ev.preventDefault(); });
  aiGo.addEventListener('click', aiRun);

  var split = $('cSplit');
  function setSplit() { cin.style.clipPath = 'inset(0 ' + (100 - split.value) + '% 0 0)'; $('cHandle').style.left = split.value + '%'; }
  split.addEventListener('input', setSplit);

  $('cDownload').addEventListener('click', function () {
    var tag = engine() === 'ai' ? 'ai-' + aiStyle() : styleValue();
    cout.toBlob(function (b) {
      var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name + '-' + T.file + '-' + tag + '.png';
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
    }, 'image/png');
  });
  $('cReset').addEventListener('click', function () { applyPreset(styleValue()); syncOutputs(); hash(); render(); });

  setEngine(engine()); fromHash(); syncOutputs(); setSplit();
})();
