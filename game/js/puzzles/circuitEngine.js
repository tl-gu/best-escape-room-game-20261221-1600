/* ABYSSAL VAULT - circuit / fuse-matrix engine.
   Grid of rotatable conductor tiles. A connectivity graph (BFS over tile
   edge ports) decides power flow from the left bus bar to the right one.
   Puzzles are data-driven: each config lists a solution path; the engine
   derives tile shapes from it, adds decoy tiles, and scrambles rotations. */
(function () {
  'use strict';
  var AV = window.AV = window.AV || {};
  var N = 1, E = 2, S = 4, W = 8;
  var stateCache = {};

  function rotateMask(mask, turns) {
    var m = mask;
    for (var i = 0; i < turns; i++) {
      m = ((m & N) ? E : 0) | ((m & E) ? S : 0) | ((m & S) ? W : 0) | ((m & W) ? N : 0);
    }
    return m;
  }
  function dirBetween(a, b) {
    if (b[0] === a[0] + 1) return E;
    if (b[0] === a[0] - 1) return W;
    if (b[1] === a[1] + 1) return S;
    return N;
  }
  function opposite(d) { return d === N ? S : d === S ? N : d === E ? W : E; }

  function buildState(puzzle) {
    var size = puzzle.config.size, path = puzzle.config.path;
    var base = [], rot = [], x, y;
    for (y = 0; y < size; y++) { base.push([]); rot.push([]); }
    var onPath = {};
    path.forEach(function (cell, i) {
      var mask = 0;
      if (i === 0) mask |= W;
      else mask |= dirBetween(cell, path[i - 1]);
      if (i === path.length - 1) mask |= E;
      else mask |= dirBetween(cell, path[i + 1]);
      base[cell[1]][cell[0]] = mask;
      onPath[cell[0] + ',' + cell[1]] = true;
    });
    var decoys = [N | S, E | W, N | E, E | S, S | W, W | N, N | E | S, E | S | W];
    for (y = 0; y < size; y++) for (x = 0; x < size; x++) {
      if (!onPath[x + ',' + y]) base[y][x] = decoys[Math.floor(Math.random() * decoys.length)];
      rot[y][x] = Math.floor(Math.random() * 4);
    }
    var st = { size: size, base: base, rot: rot, path: path, moves: 0, solved: false };
    /* Guarantee the scrambled board is not already solved. */
    var guard = 0;
    while (isPowered(st) && guard++ < 40) {
      var cell = path[Math.floor(Math.random() * path.length)];
      rot[cell[1]][cell[0]] = (rot[cell[1]][cell[0]] + 1) % 4;
    }
    return st;
  }

  function maskAt(st, x, y) { return rotateMask(st.base[y][x], st.rot[y][x]); }

  function poweredSet(st) {
    var seen = {}, queue = [];
    var start = st.path[0];
    if (maskAt(st, start[0], start[1]) & W) {
      seen[start[0] + ',' + start[1]] = true;
      queue.push(start);
    }
    var dirs = [[N, 0, -1], [E, 1, 0], [S, 0, 1], [W, -1, 0]];
    while (queue.length) {
      var cur = queue.shift();
      var m = maskAt(st, cur[0], cur[1]);
      dirs.forEach(function (d) {
        if (!(m & d[0])) return;
        var nx = cur[0] + d[1], ny = cur[1] + d[2];
        if (nx < 0 || ny < 0 || nx >= st.size || ny >= st.size) return;
        if (seen[nx + ',' + ny]) return;
        if (!(maskAt(st, nx, ny) & opposite(d[0]))) return;
        seen[nx + ',' + ny] = true;
        queue.push([nx, ny]);
      });
    }
    return seen;
  }
  function isPowered(st) {
    var last = st.path[st.path.length - 1];
    var seen = poweredSet(st);
    return !!seen[last[0] + ',' + last[1]] && !!(maskAt(st, last[0], last[1]) & E);
  }

  function render(container, puzzle, opts) {
    var st = stateCache[puzzle.id] || (stateCache[puzzle.id] = buildState(puzzle));
    container.innerHTML =
      '<p class="puzzle-blurb">Route power from the <b>left bus bar</b> to the <b>right bus bar</b>. ' +
      'Click a tile to rotate it 90&deg;. Lit tiles are carrying current.</p>' +
      '<div class="circuit-wrap"><canvas class="circuit-canvas" width="520" height="520"></canvas></div>' +
      '<div class="puzzle-status"></div>' +
      '<div class="puzzle-actions"><button class="btn" data-act="reset">Rescramble</button>' +
      '<span class="moves"></span></div>';
    var canvas = container.querySelector('.circuit-canvas');
    var status = container.querySelector('.puzzle-status');
    var movesEl = container.querySelector('.moves');
    var ctx = canvas.getContext('2d');

    function draw() {
      var size = st.size, pad = 46;
      var cell = (520 - pad * 2) / size;
      var seen = poweredSet(st);
      ctx.clearRect(0, 0, 520, 520);
      ctx.fillStyle = '#0b1220'; ctx.fillRect(0, 0, 520, 520);
      /* bus bars */
      var startY = pad + (st.path[0][1] + 0.5) * cell;
      var endY = pad + (st.path[st.path.length - 1][1] + 0.5) * cell;
      ctx.fillStyle = '#ffd34d';
      ctx.fillRect(8, startY - 26, 22, 52);
      ctx.fillStyle = isPowered(st) ? '#7ee08a' : '#5a6a80';
      ctx.fillRect(490, endY - 26, 22, 52);
      ctx.font = 'bold 13px monospace'; ctx.fillStyle = '#cfe0f5';
      ctx.fillText('IN', 10, startY - 34);
      ctx.fillText('OUT', 486, endY - 34);
      for (var y = 0; y < size; y++) for (var x = 0; x < size; x++) {
        var cx = pad + (x + 0.5) * cell, cy = pad + (y + 0.5) * cell;
        var powered = !!seen[x + ',' + y];
        ctx.fillStyle = powered ? '#1d3a2a' : '#16202f';
        ctx.strokeStyle = powered ? '#7ee08a' : '#33506e';
        ctx.lineWidth = 2;
        var r = cell / 2 - 5;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(cx - r, cy - r, r * 2, r * 2, 10); else ctx.rect(cx - r, cy - r, r * 2, r * 2);
        ctx.fill(); ctx.stroke();
        var m = maskAt(st, x, y);
        ctx.strokeStyle = powered ? '#ffe97a' : '#8fb6d9';
        ctx.lineWidth = Math.max(6, cell * 0.14);
        ctx.lineCap = 'round';
        if (powered) { ctx.shadowColor = '#ffd34d'; ctx.shadowBlur = 14; }
        [[N, 0, -1], [E, 1, 0], [S, 0, 1], [W, -1, 0]].forEach(function (d) {
          if (!(m & d[0])) return;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + d[1] * (r + 4), cy + d[2] * (r + 4));
          ctx.stroke();
        });
        ctx.shadowBlur = 0;
        ctx.fillStyle = powered ? '#fff3b0' : '#a8c4e0';
        ctx.beginPath(); ctx.arc(cx, cy, Math.max(5, cell * 0.1), 0, 6.29); ctx.fill();
      }
      movesEl.textContent = 'Rotations: ' + st.moves;
      if (st.solved) {
        status.innerHTML = '<span class="ok">Circuit complete. Power is flowing.</span>';
      } else {
        var lit = Object.keys(seen).length;
        status.innerHTML = lit
          ? 'Current reaches <b>' + lit + '</b> tile' + (lit === 1 ? '' : 's') + '. Keep routing.'
          : 'No current yet. The first tile must face the IN bus bar.';
      }
    }

    canvas.addEventListener('click', function (ev) {
      if (st.solved) return;
      var rect = canvas.getBoundingClientRect();
      var px = (ev.clientX - rect.left) * (520 / rect.width);
      var py = (ev.clientY - rect.top) * (520 / rect.height);
      var pad = 46, cell = (520 - pad * 2) / st.size;
      var x = Math.floor((px - pad) / cell), y = Math.floor((py - pad) / cell);
      if (x < 0 || y < 0 || x >= st.size || y >= st.size) return;
      st.rot[y][x] = (st.rot[y][x] + 1) % 4;
      st.moves++;
      AV.Audio.play('dialTick');
      draw();
      if (isPowered(st)) {
        st.solved = true;
        draw();
        AV.Audio.play('success');
        if (opts && opts.onSolve) opts.onSolve(puzzle);
      }
    });
    container.querySelector('[data-act="reset"]').addEventListener('click', function () {
      if (st.solved) return;
      stateCache[puzzle.id] = st = buildState(puzzle);
      AV.Audio.play('click');
      draw();
    });
    draw();
    if (st.solved && opts && opts.onAlreadySolved) opts.onAlreadySolved(puzzle);
    return { state: st };
  }

  AV.CircuitEngine = {
    render: render,
    resetAll: function () { stateCache = {}; },
    markSolved: function (id) { if (stateCache[id]) stateCache[id].solved = true; }
  };
})();
