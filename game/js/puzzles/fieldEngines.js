/* ABYSSAL VAULT - field puzzle engines.
   Four data-driven engines in one module:
   - dial:     multi-ring combination lock (code from logs / thermal plates)
   - tracking: cross-room code entry (code seen in another spectrum/room)
   - sonar:    waveform matching (frequency / amplitude / phase)
   - chem:     reagent ratio mixing (coupled outputs, target bands) */
(function () {
  'use strict';
  var AV = window.AV = window.AV || {};
  var stateCache = {};

  function statusEl(container) { return container.querySelector('.puzzle-status'); }

  /* ---------------- Dial ---------------- */
  function renderDial(container, puzzle, opts) {
    var len = puzzle.config.codeLen;
    var st = stateCache[puzzle.id] || (stateCache[puzzle.id] = {
      digits: Array.apply(null, Array(len)).map(function () { return 0; }), solved: false, tries: 0
    });
    var html = '<p class="puzzle-blurb">Three brass rings. Set each digit, top ring first, then pull the handle. ' +
      'The code lives in a crew log - and on a thermal plate, if you know where to look.</p><div class="dial-rings">';
    for (var i = 0; i < len; i++) {
      html += '<div class="dial-ring"><button class="btn dial-btn" data-ring="' + i + '" data-dir="1">+</button>' +
        '<div class="dial-digit" data-digit="' + i + '">0</div>' +
        '<button class="btn dial-btn" data-ring="' + i + '" data-dir="-1">-</button>' +
        '<span class="dial-label">RING ' + (i + 1) + '</span></div>';
    }
    html += '</div><div class="puzzle-status"></div>' +
      '<div class="puzzle-actions"><button class="btn primary" data-act="try">Pull handle</button></div>';
    container.innerHTML = html;
    var status = statusEl(container);
    function draw() {
      st.digits.forEach(function (d, i) {
        container.querySelector('[data-digit="' + i + '"]').textContent = d;
      });
      if (st.solved) status.innerHTML = '<span class="ok">The rings align. Something heavy clicks open.</span>';
    }
    container.querySelectorAll('.dial-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (st.solved) return;
        var i = parseInt(btn.getAttribute('data-ring'), 10);
        var dir = parseInt(btn.getAttribute('data-dir'), 10);
        st.digits[i] = (st.digits[i] + dir + 10) % 10;
        AV.Audio.play('dialTick');
        draw();
      });
    });
    container.querySelector('[data-act="try"]').addEventListener('click', function () {
      if (st.solved) return;
      st.tries++;
      if (st.digits.join('') === opts.code) {
        st.solved = true;
        AV.Audio.play('unlock');
        draw();
        if (opts.onSolve) opts.onSolve(puzzle);
      } else {
        AV.Audio.play('error');
        status.innerHTML = '<span class="bad">The handle refuses. Wrong combination (' + st.tries + ' attempt' +
          (st.tries === 1 ? '' : 's') + '). Check the log again.</span>';
      }
    });
    draw();
    return { state: st };
  }

  /* ---------------- Tracking (cross-spectrum code) ---------------- */
  function renderTracking(container, puzzle, opts) {
    var len = puzzle.config.codeLen;
    var st = stateCache[puzzle.id] || (stateCache[puzzle.id] = { entry: '', solved: false, tries: 0 });
    var clueRoom = AV.Data.roomById(puzzle.config.clueRoom);
    var visorName = puzzle.config.clueVisor === 'uv' ? 'UV' : 'Thermal';
    var html = '<p class="puzzle-blurb">A ' + len + '-digit keypad. The code is not here - it is written in ' +
      '<b>' + visorName + '</b> light in the <b>' + clueRoom.name + '</b>. Find it with your visor, carry it back in your head.</p>' +
      '<div class="keypad-display"></div><div class="keypad">';
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 'C', 0, 'E'].forEach(function (k) {
      html += '<button class="btn key" data-key="' + k + '">' + (k === 'E' ? 'ENTER' : k) + '</button>';
    });
    html += '</div><div class="puzzle-status"></div>';
    container.innerHTML = html;
    var display = container.querySelector('.keypad-display');
    var status = statusEl(container);
    function draw() {
      var shown = st.solved ? opts.code : (st.entry + '____').slice(0, len);
      display.textContent = shown.split('').join(' ');
      if (st.solved) status.innerHTML = '<span class="ok">Code accepted. The mechanism cycles open.</span>';
    }
    container.querySelectorAll('.key').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (st.solved) return;
        var k = btn.getAttribute('data-key');
        AV.Audio.play('click');
        if (k === 'C') st.entry = '';
        else if (k === 'E') {
          st.tries++;
          if (st.entry === opts.code) {
            st.solved = true;
            AV.Audio.play('unlock');
            draw();
            if (opts.onSolve) opts.onSolve(puzzle);
            return;
          }
          AV.Audio.play('error');
          status.innerHTML = '<span class="bad">Rejected. The ' + visorName + ' clue in the ' +
            clueRoom.name + ' holds the real digits.</span>';
          st.entry = '';
        } else if (st.entry.length < len) st.entry += k;
        draw();
      });
    });
    draw();
    return { state: st };
  }

  /* ---------------- Sonar waveform matching ---------------- */
  function sonarMatch(target, cur) {
    var df = Math.abs(target.freq - cur.freq);
    var da = Math.abs(target.amp - cur.amp);
    var dp = Math.abs(target.phase - cur.phase) % 360;
    if (dp > 180) dp = 360 - dp;
    return Math.max(0, Math.min(100, 100 - (df * 0.85 + da * 0.65 + dp * 0.22)));
  }
  function renderSonar(container, puzzle, opts) {
    var target = puzzle.config.target;
    var st = stateCache[puzzle.id] || (stateCache[puzzle.id] = {
      cur: { freq: 30, amp: 30, phase: 0 }, solved: false
    });
    container.innerHTML =
      '<p class="puzzle-blurb">Match your ping (bright) to the ghost echo (faint). ' +
      'Frequency, amplitude and phase all count. Lock at <b>95% match</b> or better.</p>' +
      '<canvas class="sonar-canvas" width="560" height="220"></canvas>' +
      '<div class="slider-list">' +
      sliderRow('freq', 'Frequency', 10, 100) +
      sliderRow('amp', 'Amplitude', 5, 100) +
      sliderRow('phase', 'Phase', 0, 359) +
      '</div><div class="puzzle-status"></div>' +
      '<div class="puzzle-actions"><button class="btn" data-act="ping">Send ping</button>' +
      '<button class="btn primary" data-act="lock">Lock echo</button></div>';
    function sliderRow(id, label, min, max) {
      return '<div class="slider-row"><label>' + label + '</label>' +
        '<input type="range" min="' + min + '" max="' + max + '" step="1" data-sonar="' + id + '">' +
        '<span class="slider-val" data-sonar-val="' + id + '"></span></div>';
    }
    var canvas = container.querySelector('.sonar-canvas');
    var ctx = canvas.getContext('2d');
    var status = statusEl(container);
    var t0 = performance.now();
    var raf = null;
    function wave(params, t, style, width) {
      ctx.strokeStyle = style; ctx.lineWidth = width;
      ctx.beginPath();
      for (var px = 0; px <= 560; px += 3) {
        var u = px / 560;
        var y = 110 + Math.sin(u * params.freq * 0.55 + params.phase * Math.PI / 180 + t) *
          (params.amp * 0.85) * Math.sin(u * Math.PI);
        if (px === 0) ctx.moveTo(px, y); else ctx.lineTo(px, y);
      }
      ctx.stroke();
    }
    function draw() {
      var t = (performance.now() - t0) / 900;
      ctx.fillStyle = '#06121a'; ctx.fillRect(0, 0, 560, 220);
      ctx.strokeStyle = 'rgba(90,160,190,0.25)'; ctx.lineWidth = 1;
      for (var gx = 0; gx <= 560; gx += 56) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, 220); ctx.stroke(); }
      for (var gy = 0; gy <= 220; gy += 44) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(560, gy); ctx.stroke(); }
      wave(target, 0, 'rgba(140,220,255,0.4)', 3);
      wave(st.cur, t * 0.0, '#7af2ff', 3);
      var m = sonarMatch(target, st.cur);
      status.innerHTML = st.solved
        ? '<span class="ok">Echo locked at ' + m.toFixed(1) + '%. The pattern is yours.</span>'
        : 'Match: <b>' + m.toFixed(1) + '%</b>' + (m >= 95 ? ' <span class="ok">- lock it!</span>' : '');
      container.querySelectorAll('[data-sonar]').forEach(function (s) {
        var id = s.getAttribute('data-sonar');
        s.value = st.cur[id];
        s.disabled = st.solved;
        container.querySelector('[data-sonar-val="' + id + '"]').textContent =
          st.cur[id] + (id === 'phase' ? ' deg' : '');
      });
    }
    container.querySelectorAll('[data-sonar]').forEach(function (s) {
      s.addEventListener('input', function () {
        st.cur[s.getAttribute('data-sonar')] = parseInt(s.value, 10);
        draw();
      });
    });
    container.querySelector('[data-act="ping"]').addEventListener('click', function () {
      AV.Audio.play('sonarPing');
      draw();
    });
    container.querySelector('[data-act="lock"]').addEventListener('click', function () {
      if (st.solved) return;
      var m = sonarMatch(target, st.cur);
      if (m >= 95) {
        st.solved = true;
        AV.Audio.play('sonarPing');
        setTimeout(function () { AV.Audio.play('success'); }, 260);
        draw();
        if (opts.onSolve) opts.onSolve(puzzle);
      } else {
        AV.Audio.play('error');
        status.innerHTML = '<span class="bad">Echo too weak at ' + m.toFixed(1) + '%. Keep tuning.</span>';
      }
    });
    draw();
    return { state: st, destroy: function () { if (raf) cancelAnimationFrame(raf); } };
  }

  /* ---------------- Chemical ratio mixing ---------------- */
  function chemOutputs(cfg, amounts) {
    return cfg.outputs.map(function (_, oi) {
      var v = cfg.base[oi];
      amounts.forEach(function (amt, ri) { v += cfg.matrix[oi][ri] * amt; });
      return v;
    });
  }
  function renderChem(container, puzzle, opts) {
    var cfg = puzzle.config;
    var st = stateCache[puzzle.id] || (stateCache[puzzle.id] = { amounts: [10, 10, 10], solved: false });
    var colors = ['#e08ad0', '#8ab6e0', '#8ae0b0'];
    var html = '<p class="puzzle-blurb">Station reservoirs, measured in ml. Every reagent moves every readout. ' +
      'Bring all three readouts into their green bands, then run the mix.</p><div class="gauge-list">';
    cfg.outputs.forEach(function (name) {
      html += '<div class="gauge-row"><span class="gauge-name">' + name + '</span>' +
        '<div class="gauge-track"><div class="gauge-band"></div><div class="gauge-fill"></div>' +
        '<div class="gauge-needle"></div></div><span class="gauge-val"></span></div>';
    });
    html += '</div><div class="slider-list">';
    cfg.reagents.forEach(function (name, i) {
      html += '<div class="slider-row"><label><span class="reagent-dot" style="background:' + colors[i] +
        '"></span>Reagent ' + name + '</label>' +
        '<input type="range" min="0" max="60" step="1" data-chem="' + i + '">' +
        '<span class="slider-val" data-chem-val="' + i + '"></span></div>';
    });
    html += '</div><div class="puzzle-status"></div>' +
      '<div class="puzzle-actions"><button class="btn primary" data-act="mix">Run mix</button></div>';
    container.innerHTML = html;
    var status = statusEl(container);
    var rows = container.querySelectorAll('.gauge-row');
    /* Per-output display scale from target band position. */
    var scales = cfg.targets.map(function (t) { return t[1] * 1.7; });
    function draw() {
      var outs = chemOutputs(cfg, st.amounts);
      outs.forEach(function (v, i) {
        var row = rows[i], scale = scales[i];
        row.querySelector('.gauge-band').style.left = (cfg.targets[i][0] / scale * 100) + '%';
        row.querySelector('.gauge-band').style.width = ((cfg.targets[i][1] - cfg.targets[i][0]) / scale * 100) + '%';
        var pct = Math.max(0, Math.min(100, v / scale * 100));
        row.querySelector('.gauge-fill').style.width = pct + '%';
        row.querySelector('.gauge-needle').style.left = pct + '%';
        var ok = v >= cfg.targets[i][0] && v <= cfg.targets[i][1];
        row.classList.toggle('ok', ok);
        row.querySelector('.gauge-val').textContent =
          v.toFixed(cfg.outputs[i] === 'pH' ? 2 : 0) + (cfg.units[i] || '') + (ok ? ' OK' : '');
      });
      container.querySelectorAll('[data-chem]').forEach(function (s, i) {
        s.value = st.amounts[i];
        s.disabled = st.solved;
        container.querySelector('[data-chem-val="' + i + '"]').textContent = st.amounts[i] + ' ml';
      });
      var allOk = outs.every(function (v, i) { return v >= cfg.targets[i][0] && v <= cfg.targets[i][1]; });
      if (st.solved) status.innerHTML = '<span class="ok">Mixture stable and in spec. The bench cycles happily.</span>';
      else if (allOk) status.innerHTML = '<span class="ok">All readouts in band - run the mix!</span>';
      else status.textContent = 'Readouts coupled. Adjust one reagent at a time and watch all three.';
      return allOk;
    }
    container.querySelectorAll('[data-chem]').forEach(function (s, i) {
      s.addEventListener('input', function () {
        st.amounts[i] = parseInt(s.value, 10);
        draw();
      });
    });
    container.querySelector('[data-act="mix"]').addEventListener('click', function () {
      if (st.solved) return;
      AV.Audio.play('chemBubble');
      if (draw()) {
        st.solved = true;
        setTimeout(function () { AV.Audio.play('success'); }, 320);
        draw();
        if (opts.onSolve) opts.onSolve(puzzle);
      } else {
        status.innerHTML = '<span class="bad">The mix fizzes, sulks, and drains away. A readout is out of band.</span>';
      }
    });
    draw();
    return { state: st };
  }

  AV.FieldEngines = {
    render: function (container, puzzle, opts) {
      if (puzzle.engine === 'dial') return renderDial(container, puzzle, opts);
      if (puzzle.engine === 'tracking') return renderTracking(container, puzzle, opts);
      if (puzzle.engine === 'sonar') return renderSonar(container, puzzle, opts);
      if (puzzle.engine === 'chem') return renderChem(container, puzzle, opts);
      container.innerHTML = '<p>Unknown engine.</p>';
      return {};
    },
    chemOutputs: chemOutputs,
    sonarMatch: sonarMatch,
    resetAll: function () { stateCache = {}; }
  };
})();
