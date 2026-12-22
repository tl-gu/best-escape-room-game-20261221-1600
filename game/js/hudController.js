/* ABYSSAL VAULT - HUD controller.
   Oxygen/pressure bars, countdown, objective line, tri-spectrum switcher,
   mini blueprint, 8-slot paged inventory, data capsule strip, toasts and
   the shared modal shell every puzzle/panel renders into. */
(function () {
  'use strict';
  var AV = window.AV = window.AV || {};
  var handlers = {};
  var invPage = 0;
  var modalOnClose = null;

  function el(id) { return document.getElementById(id); }

  function fmtTime(sec) {
    if (sec === null || sec === undefined) return '--:--';
    sec = Math.max(0, Math.ceil(sec));
    var m = Math.floor(sec / 60), s = sec % 60;
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }

  function toast(title, msg, kind) {
    var layer = el('toastLayer');
    if (!layer) return;
    var t = document.createElement('div');
    t.className = 'toast' + (kind ? ' toast-' + kind : '');
    t.innerHTML = '<b></b><span></span>';
    t.querySelector('b').textContent = title;
    t.querySelector('span').textContent = msg;
    layer.appendChild(t);
    setTimeout(function () { t.classList.add('show'); }, 30);
    setTimeout(function () {
      t.classList.remove('show');
      setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 350);
    }, 4200);
    while (layer.children.length > 4) layer.removeChild(layer.firstChild);
  }

  function openModal(title, opts) {
    opts = opts || {};
    var root = el('modalRoot');
    el('modalTitle').textContent = title;
    var body = el('modalBody');
    body.innerHTML = '';
    if (opts.html) body.innerHTML = opts.html;
    el('modalCard').className = 'modal-card' + (opts.wide ? ' wide' : '');
    root.classList.add('open');
    modalOnClose = opts.onClose || null;
    return body;
  }
  function closeModal() {
    el('modalRoot').classList.remove('open');
    if (modalOnClose) { var f = modalOnClose; modalOnClose = null; f(); }
  }
  function modalOpen() { return el('modalRoot').classList.contains('open'); }

  function renderBlueprint(state) {
    var svg = el('miniMap');
    if (!svg) return;
    var rooms = AV.Data.ROOMS;
    var solvedByRoom = {};
    AV.Data.PUZZLES.forEach(function (p) {
      if (state.solved[p.id]) solvedByRoom[p.room] = (solvedByRoom[p.room] || 0) + 1;
    });
    var totalByRoom = {};
    AV.Data.PUZZLES.forEach(function (p) { totalByRoom[p.room] = (totalByRoom[p.room] || 0) + 1; });
    var html = '';
    rooms.forEach(function (room, i) {
      var x = 6 + i * 62;
      var cur = state.room === room.id;
      html += '<g data-room="' + room.id + '">' +
        '<rect x="' + x + '" y="14" width="54" height="40" rx="5" fill="' +
        (cur ? room.color : 'rgba(30,42,60,0.9)') + '" stroke="' + room.color + '" stroke-width="' + (cur ? 3 : 1.5) + '"/>' +
        '<text x="' + (x + 27) + '" y="32" text-anchor="middle" font-size="9.5" font-weight="bold" fill="' +
        (cur ? '#0b1220' : '#d6e4f5') + '">' + room.short + '</text>' +
        '<text x="' + (x + 27) + '" y="47" text-anchor="middle" font-size="9" fill="' +
        (cur ? '#0b1220' : '#8fb6d9') + '">' + (solvedByRoom[room.id] || 0) + '/' + totalByRoom[room.id] + '</text></g>';
      if (i < rooms.length - 1) {
        html += '<line x1="' + (x + 54) + '" y1="34" x2="' + (x + 62) + '" y2="34" stroke="#5a7a9e" stroke-width="3"/>';
      }
    });
    svg.innerHTML = html;
    el('roomName').textContent = AV.Data.roomById(state.room).name;
  }

  function renderInventory(state) {
    var bar = el('inventory');
    if (!bar) return;
    var items = state.inventory;
    var pages = Math.max(1, Math.ceil(items.length / 8));
    if (invPage >= pages) invPage = pages - 1;
    if (invPage < 0) invPage = 0;
    var html = '';
    for (var i = 0; i < 8; i++) {
      var itemId = items[invPage * 8 + i];
      if (itemId) {
        var item = AV.Data.itemById(itemId);
        html += '<button class="inv-slot filled" data-item="' + itemId + '" title="' + item.name + '">' +
          '<img alt="" src="' + AV.Tex.itemIcon(item) + '"><span>' + item.name + '</span></button>';
      } else {
        html += '<div class="inv-slot empty"></div>';
      }
    }
    bar.innerHTML = html;
    el('invPageLabel').textContent = items.length ? (invPage + 1) + '/' + pages : '0';
    bar.querySelectorAll('[data-item]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (handlers.onItem) handlers.onItem(btn.getAttribute('data-item'));
      });
    });
  }

  function update(state) {
    var o2 = el('o2Fill'), pr = el('prFill');
    if (o2) {
      o2.style.width = Math.max(0, Math.min(100, state.oxygen)) + '%';
      o2.className = 'bar-fill o2' + (state.oxygen < 25 ? ' danger' : state.oxygen < 50 ? ' warn' : '');
      el('o2Text').textContent = Math.round(state.oxygen) + '%';
    }
    if (pr) {
      pr.style.width = Math.max(0, Math.min(100, state.pressure)) + '%';
      el('prText').textContent = Math.round(state.pressure) + '%';
    }
    var cd = el('countdown');
    if (cd) {
      cd.textContent = state.mode === 'explore' ? 'FREE' : fmtTime(state.timeLeft);
      cd.className = 'countdown' + (state.timeLeft !== null && state.timeLeft < 180 && state.mode !== 'explore' ? ' danger' : '');
    }
    var obj = el('objectiveText');
    if (obj) obj.textContent = state.objective || '';
    var solvedCount = Object.keys(state.solved).filter(function (k) { return state.solved[k]; }).length;
    el('capsuleStrip').innerHTML =
      '<span>DEPTH 4,000 m</span><span>HULL ' + Math.round(state.pressure) + '%</span>' +
      '<span>PUZZLES ' + solvedCount + '/16</span><span>LOGS ' + state.logsRead.length + '/12</span>' +
      '<span>SEED ' + state.seed + '</span><span>' + state.mode.toUpperCase() + '</span>';
    renderBlueprint(state);
    renderInventory(state);
  }

  function init(h) {
    handlers = h || {};
    el('invPrev').addEventListener('click', function () { invPage--; if (handlers.onRefresh) handlers.onRefresh(); });
    el('invNext').addEventListener('click', function () { invPage++; if (handlers.onRefresh) handlers.onRefresh(); });
    el('modalClose').addEventListener('click', function () { AV.Audio.play('click'); closeModal(); });
    el('modalRoot').addEventListener('click', function (ev) {
      if (ev.target === el('modalRoot')) closeModal();
    });
    document.querySelectorAll('[data-visor-btn]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (handlers.onVisor) handlers.onVisor(btn.getAttribute('data-visor-btn'));
      });
    });
    ['btnCraft', 'btnLogs', 'btnHints', 'btnMap', 'btnSettings', 'btnAchieve'].forEach(function (id) {
      var b = el(id);
      if (b) b.addEventListener('click', function () {
        if (handlers.onButton) handlers.onButton(id);
      });
    });
  }

  AV.HUD = {
    init: init, update: update, toast: toast,
    openModal: openModal, closeModal: closeModal, modalOpen: modalOpen,
    fmtTime: fmtTime
  };
})();
