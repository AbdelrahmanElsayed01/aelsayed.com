(function () {
  'use strict';
  var SLIDES = ['Intro', 'Side projects', 'Internships', 'Education', 'Contact'];
  var HASHES = ['intro', 'projects', 'internships', 'education', 'contact'];
  var STEPS = [
    { n: '01', t: 'Read the sheet', d: 'Reads the hour-booking spreadsheet from OneDrive through the Microsoft Graph API.' },
    { n: '02', t: 'Check availability', d: 'One bulk AFAS GetConnector call fetches existing bookings, so each engineer’s free hours are known up front.' },
    { n: '03', t: 'Schedule hours', d: 'The scheduling algorithm distributes the worked hours by each engineer according to a pre-defined set of rules.' },
    { n: '04', t: 'Book in AFAS', d: 'Each scheduled task is booked through the AFAS PtRealization UpdateConnector.' },
    { n: '05', t: 'Report status', d: 'Report the final status of each booking made' }
  ];
  var LAYERS = [
    { n: '01', t: 'Onboard machines', d: 'Azure Arc brings on-premises and non-Azure VMs into Azure, so every IAM server is monitored the same way as Azure VMs.' },
    { n: '02', t: 'Collect data', d: 'The Azure Monitor Agent, driven by Data Collection Rules, gathers performance counters, Windows event logs and service status.' },
    { n: '03', t: 'Store & query', d: 'All data lands in one Log Analytics workspace and is analysed with KQL.' },
    { n: '04', t: 'Visualise', d: 'Azure dashboards for performance, events and a dedicated Microsoft Identity Manager (MIM) view, plus VM Insights.' },
    { n: '05', t: 'Alert', d: 'Log search alert rules with action groups notify the team as soon as something goes wrong.' }
  ];

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var stage = $('#stage');
  var slides = $$('.slide');
  var cur = Math.max(0, HASHES.indexOf(location.hash.slice(1)));

  /* ---------- navigation ---------- */
  var navTop = $('#navtop'), dots = $('#dots');
  SLIDES.forEach(function (label, i) {
    if (i > 0) {
      var b = document.createElement('button');
      b.type = 'button'; b.textContent = label; b.dataset.go = i;
      navTop.appendChild(b);
    }
    var d = document.createElement('button');
    d.type = 'button'; d.dataset.go = i; d.setAttribute('aria-label', 'Go to ' + label);
    d.appendChild(document.createElement('span'));
    dots.appendChild(d);
  });

  function render() {
    slides.forEach(function (s, i) {
      s.classList.toggle('on', i === cur);
      s.classList.toggle('past', i < cur);
      s.setAttribute('aria-hidden', i === cur ? 'false' : 'true');
      if ('inert' in s) s.inert = i !== cur;
    });
    $$('[data-go]', navTop).concat($$('[data-go]', dots)).forEach(function (b) {
      b.setAttribute('aria-current', +b.dataset.go === cur ? 'true' : 'false');
    });
    $('#count').textContent = '0' + (cur + 1);
    $('#curLabel').textContent = SLIDES[cur];
    $('#prev').disabled = cur === 0;
    $('#next').disabled = cur === SLIDES.length - 1;
    $('#floor').style.backgroundPosition = '0 ' + cur * 216 + 'px';
    $('#glyphs').style.transform = 'translateY(' + cur * -90 + 'px)';
  }
  function go(i) {
    var n = Math.max(0, Math.min(SLIDES.length - 1, i));
    if (n === cur) return;
    cur = n; render();
    try { history.replaceState(null, '', '#' + HASHES[n]); } catch (e) {}
  }
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-go]');
    if (t) { go(+t.dataset.go); stage.focus({ preventScroll: true }); }
  });
  $('#prev').addEventListener('click', function () { go(cur - 1); });
  $('#next').addEventListener('click', function () { go(cur + 1); });
  $('.skip').addEventListener('click', function (e) { e.preventDefault(); go(4); });

  function canLeave(target, dir) {
    if (target && target.closest && target.closest('[data-drag]')) return false;
    var sc = target && target.closest ? target.closest('[data-scroll]') : null;
    if (!sc || sc.scrollHeight <= sc.clientHeight + 2) return true;
    if (dir > 0) return sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 2;
    return sc.scrollTop <= 2;
  }
  var last = 0;
  stage.addEventListener('wheel', function (e) {
    if (cvOpen) return;
    if (Math.abs(e.deltaY) < 14) return;
    var dir = e.deltaY > 0 ? 1 : -1;
    if (!canLeave(e.target, dir)) return;
    var now = Date.now();
    if (now - last < 1000) return;
    last = now; go(cur + dir);
  }, { passive: true });
  stage.addEventListener('keydown', function (e) {
    if (cvOpen) { if (e.key === 'Escape') closeCv(); return; }
    if (e.target.closest('input,textarea')) return;
    var k = e.key;
    if (k === 'ArrowDown' || k === 'PageDown' || k === 'ArrowRight') { e.preventDefault(); go(cur + 1); }
    else if (k === 'ArrowUp' || k === 'PageUp' || k === 'ArrowLeft') { e.preventDefault(); go(cur - 1); }
    else if (k === 'Home') { e.preventDefault(); go(0); }
    else if (k === 'End') { e.preventDefault(); go(SLIDES.length - 1); }
  });
  var ty = null;
  stage.addEventListener('touchstart', function (e) {
    var t = e.touches[0]; ty = t ? { x: t.clientX, y: t.clientY, target: e.target } : null;
  }, { passive: true });
  stage.addEventListener('touchend', function (e) {
    if (!ty || cvOpen) return;
    var t = e.changedTouches[0]; if (!t) return;
    var dy = ty.y - t.clientY, dx = ty.x - t.clientX, target = ty.target;
    ty = null;
    if (Math.abs(dy) < 60 || Math.abs(dy) < Math.abs(dx)) return;
    var dir = dy > 0 ? 1 : -1;
    if (canLeave(target, dir)) go(cur + dir);
  }, { passive: true });

  /* ---------- mouse parallax ---------- */
  var mx = 0, my = 0, raf = 0;
  var parallax = $('#parallax'), stack = $('#stack'), layersEl = $('#layers');
  function applyParallax() {
    raf = 0;
    parallax.style.transform = 'rotateX(' + (-my * 22).toFixed(2) + 'deg) rotateY(' + (mx * 28).toFixed(2) + 'deg)';
    var iso = 'rotateX(' + (-my * 8).toFixed(2) + 'deg) rotateZ(' + (mx * 10).toFixed(2) + 'deg)';
    stack.style.transform = 'rotateX(56deg) rotateZ(-36deg) ' + iso;
    layersEl.style.transform = 'rotateX(58deg) rotateZ(-40deg) ' + iso;
  }
  stage.addEventListener('mousemove', function (e) {
    mx = e.clientX / (window.innerWidth || 1) - 0.5;
    my = e.clientY / (window.innerHeight || 1) - 0.5;
    if (!raf) raf = requestAnimationFrame(applyParallax);
  });

  /* ---------- cube ---------- */
  var cube = $('#cube'), zone = $('#cubeZone');
  var rot = { x: -24, y: 0 }, vel = { x: 0, y: 0 }, drag = null;
  function applyCube() { cube.style.transform = 'rotateX(' + rot.x.toFixed(2) + 'deg) rotateY(' + rot.y.toFixed(2) + 'deg)'; }
  (function tick() {
    if (!drag) {
      rot.x += vel.x; rot.y += vel.y; vel.x *= 0.965; vel.y *= 0.965;
      var sp = Math.abs(vel.x) + Math.abs(vel.y);
      if (sp < 0.3 && !reduce) rot.y += 0.3 - sp;
    }
    applyCube();
    requestAnimationFrame(tick);
  })();
  zone.addEventListener('pointerdown', function (e) {
    drag = { x: e.clientX, y: e.clientY, t: performance.now() }; vel = { x: 0, y: 0 };
    try { zone.setPointerCapture(e.pointerId); } catch (err) {}
    zone.style.cursor = 'grabbing';
  });
  zone.addEventListener('pointermove', function (e) {
    if (!drag) return;
    var now = performance.now(), dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    var k = 16 / Math.max(1, now - drag.t);
    rot.y += dx * 0.7; rot.x -= dy * 0.7;
    vel = { x: -dy * 0.7 * k, y: dx * 0.7 * k };
    drag = { x: e.clientX, y: e.clientY, t: now };
    applyCube();
  });
  function spinUp() {
    if (!drag) return;
    if (performance.now() - drag.t > 90) vel = { x: 0, y: 0 };
    drag = null;
    var c = function (v) { return Math.max(-45, Math.min(45, v * 1.5)); };
    vel = { x: c(vel.x), y: c(vel.y) };
    zone.style.cursor = 'grab';
  }
  zone.addEventListener('pointerup', spinUp);
  zone.addEventListener('pointercancel', spinUp);

  /* ---------- tilt cards ---------- */
  $$('[data-tilt]').forEach(function (el) {
    var hx = el.classList.contains('diploma') ? 1 : 1;
    el.addEventListener('mousemove', function (e) {
      var r = el.getBoundingClientRect();
      var x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      el.style.transform = 'rotateX(' + (-y * 14 * hx).toFixed(2) + 'deg) rotateY(' + (x * 18 * hx).toFixed(2) + 'deg)';
    });
    el.addEventListener('mouseleave', function () { el.style.transform = 'rotateX(0deg) rotateY(0deg)'; });
  });

  /* ---------- flip ---------- */
  $$('[data-flip]').forEach(function (b) {
    b.addEventListener('click', function () {
      var f = b.closest('.flipper');
      var flipped = f.classList.toggle('flipped');
      $('.front', f).setAttribute('aria-hidden', flipped ? 'true' : 'false');
      $('.back', f).setAttribute('aria-hidden', flipped ? 'false' : 'true');
      if ('inert' in f) { $('.front', f).inert = flipped; $('.back', f).inert = !flipped; }
    });
  });
  $$('.back').forEach(function (b) { if ('inert' in b) b.inert = true; });

  /* ---------- internships ---------- */
  var step = 0, layer = 0;
  STEPS.forEach(function (s, i) {
    var b = document.createElement('button');
    b.type = 'button'; b.setAttribute('aria-label', 'Step ' + s.n + ': ' + s.t);
    b.innerHTML = '<span class="n"></span><span class="t"></span>';
    b.firstChild.textContent = s.n; b.lastChild.textContent = s.t;
    b.addEventListener('click', function () { step = i; renderSteps(); });
    b.addEventListener('pointerdown', function () { step = i; renderSteps(); });
    stack.appendChild(b);
  });
  LAYERS.forEach(function (l, i) {
    var b = document.createElement('button');
    b.type = 'button'; b.textContent = l.t;
    b.addEventListener('click', function () { layer = i; renderSteps(); });
    layersEl.appendChild(b);
  });
  function renderSteps() {
    $$('button', stack).forEach(function (b, i) { b.setAttribute('aria-pressed', i === step ? 'true' : 'false'); });
    $$('button', layersEl).forEach(function (b, i) {
      b.setAttribute('aria-pressed', i === layer ? 'true' : 'false');
      b.style.transform = 'translateZ(' + (i * 64 + (i === layer ? 24 : 0)) + 'px)';
    });
    $('#stepHead').textContent = 'STEP ' + STEPS[step].n + ' — ' + STEPS[step].t;
    $('#stepBody').textContent = STEPS[step].d;
    $('#layerHead').textContent = 'STEP ' + LAYERS[layer].n + ' — ' + LAYERS[layer].t;
    $('#layerBody').textContent = LAYERS[layer].d;
  }
  $$('[data-tab]').forEach(function (t) {
    t.addEventListener('click', function () {
      var id = t.dataset.tab;
      $$('[data-tab]').forEach(function (o) { o.setAttribute('aria-selected', o === t ? 'true' : 'false'); });
      $$('[data-panel]').forEach(function (p) { p.hidden = p.dataset.panel !== id; });
      $('#internDate').textContent = id === 'hours' ? 'GRADUATION INTERNSHIP · FEBRUARY – JULY 2026' : 'SEPTEMBER 2024 – JANUARY 2025';
    });
  });

  /* ---------- CV viewer ---------- */
  var cvOpen = false, cvModal = $('#cvModal'), cvFrame = $('#cvFrame'), cvView = $('#cvView');
  function openCv() {
    if (window.innerWidth < 760) { window.open('Abdelrahman%20Elsayed%27s%20CV.pdf', '_blank', 'noopener'); return; }
    if (!cvFrame.getAttribute('src')) cvFrame.setAttribute('src', 'Abdelrahman%20Elsayed%27s%20CV.pdf');
    cvModal.hidden = false; cvOpen = true; $('#cvClose').focus();
  }
  function closeCv() { cvModal.hidden = true; cvOpen = false; cvView.focus(); }
  cvView.addEventListener('click', openCv);
  $('#cvClose').addEventListener('click', closeCv);
  cvModal.addEventListener('click', function (e) { if (e.target === cvModal) closeCv(); });

  renderSteps();
  applyParallax();
  render();
})();
