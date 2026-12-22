/* ABYSSAL VAULT - hydraulic valve-balancing engine.
   Three valves feed three gauges through a coupling matrix: every valve
   moves every gauge. The player hunts the equilibrium where all gauges
   sit inside their green bands at once, then locks it in. */
(function () {
  'use strict';
  var AV = window.AV = window.AV || {};
  var stateCache = {};

  function gaugesFor(cfg, valves) {
    return cfg.gauges.map(function (_, gi) {
      var v = cfg.base[gi];
      valves.forEach(function (val, vi) { v += cfg.matrix[gi][vi] * val; });
      return v;
    });
  }
  function inBand(cfg, gauges) {
    return gauges.every(function (g, i) { return g >= cfg.targets[i][0] && g <= cfg.targets[i][1]; });
  }

  function render(container, puzzle, opts) {
    var cfg = puzzle.config;
    var st = stateCache[puzzle.id] || (stateCache[puzzle.id] = { valves: [15, 15, 15], solved: false, locks: 0 });
    var html = '<p class="puzzle-blurb">Every valve moves <b>all three gauges</b>. ' +
      'Bring each gauge into its green band at the same time, then lock the manifold.</p>';
    html += '<div class="gauge-list">';
    cfg.gauges.forEach(function (name, i) {
      html += '<div class="gauge-row"><span class="gauge-name">' + name + '</span>' +
        '<div class="gauge-track"><div class="gauge-band"></div><div class="gauge-fill"></div>' +
        '<div class="gauge-needle"></div></div><span class="gauge-val"></span></div>';
    });
    html += '</div><div class="valve-list">';
    cfg.valves.forEach(function (name, i) {
      html += '<div class="valve-row"><span class="valve-wheel" data-wheel="' + i + '"></span>' +
        '<label>' + name + ' valve</label>' +
        '<input type="range" min="0" max="100" step="1" value="' + st.valves[i] + '" data-valve="' + i + '">' +
        '<span class="valve-val"></span></div>';
    });
    html += '</div><div class="puzzle-status"></div>' +
      '<div class="puzzle-actions"><button class="btn primary" data-act="lock">Lock manifold</button></div>';
    container.innerHTML = html;

    var status = container.querySelector('.puzzle-status');
    var gaugeRows = container.querySelectorAll('.gauge-row');
    var sliders = container.querySelectorAll('[data-valve]');

    /* Gauge display scale: 0..120 covers every config's reachable range. */
    var SCALE = 120;
    function draw() {
      var gauges = gaugesFor(cfg, st.valves);
      gauges.forEach(function (g, i) {
        var row = gaugeRows[i];
        var band = row.querySelector('.gauge-band');
        var fill = row.querySelector('.gauge-fill');
        var needle = row.querySelector('.gauge-needle');
        var val = row.querySelector('.gauge-val');
        band.style.left = (cfg.targets[i][0] / SCALE * 100) + '%';
        band.style.width = ((cfg.targets[i][1] - cfg.targets[i][0]) / SCALE * 100) + '%';
        var pct = Math.max(0, Math.min(100, g / SCALE * 100));
        fill.style.width = pct + '%';
        needle.style.left = pct + '%';
        var ok = g >= cfg.targets[i][0] && g <= cfg.targets[i][1];
        row.classList.toggle('ok', ok);
        val.textContent = g.toFixed(0) + (ok ? ' OK' : '');
      });
      sliders.forEach(function (s, i) {
        s.value = st.valves[i];
        s.disabled = st.solved;
        container.querySelectorAll('.valve-val')[i].textContent = st.valves[i] + '%';
        container.querySelector('[data-wheel="' + i + '"]').style.transform =
          'rotate(' + (st.valves[i] * 3.6) + 'deg)';
      });
      if (st.solved) {
        status.innerHTML = '<span class="ok">Manifold locked. Pressures holding in the green.</span>';
      } else if (inBand(cfg, gauges)) {
        status.innerHTML = '<span class="ok">All gauges in the green - lock it in!</span>';
      } else {
        var okCount = gauges.filter(function (g, i) {
          return g >= cfg.targets[i][0] && g <= cfg.targets[i][1];
        }).length;
        status.textContent = okCount + ' of 3 gauges in band. Small turns; everything is coupled.';
      }
    }

    sliders.forEach(function (s, i) {
      s.addEventListener('input', function () {
        st.valves[i] = parseInt(s.value, 10);
        draw();
      });
      s.addEventListener('change', function () { AV.Audio.play('valve'); });
    });
    container.querySelector('[data-act="lock"]').addEventListener('click', function () {
      if (st.solved) return;
      st.locks++;
      if (inBand(cfg, gaugesFor(cfg, st.valves))) {
        st.solved = true;
        AV.Audio.play('unlock');
        draw();
        if (opts && opts.onSolve) opts.onSolve(puzzle);
      } else {
        AV.Audio.play('error');
        status.innerHTML = '<span class="bad">The manifold shudders and rejects the lock. A gauge is out of band.</span>';
      }
    });
    draw();
    return { state: st };
  }

  AV.ValveEngine = {
    render: render,
    gaugesFor: gaugesFor,
    inBand: inBand,
    resetAll: function () { stateCache = {}; }
  };
})();
