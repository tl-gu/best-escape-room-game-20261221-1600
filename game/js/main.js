/* ABYSSAL VAULT - game orchestration.
   State, modes, timer, room/door gating, pickups, puzzle dispatch and
   rewards, crafting, logs, hints, achievements, endings, save/continue,
   and the ?shot=1..12 staged screenshot mode. */
(function () {
  'use strict';
  var AV = window.AV = window.AV || {};
  AV.errors = [];
  window.addEventListener('error', function (ev) {
    AV.errors.push(String(ev.message || ev.type));
  });

  var SAVE_KEY = 'abyssal-vault-save-v1';
  var state = null;
  var codes = {};
  var shotMode = 0;
  var timerId = null;
  var lastTick = 0;

  function $(id) { return document.getElementById(id); }
  function has(itemId) { return state.inventory.indexOf(itemId) !== -1; }
  function solvedCount() {
    return Object.keys(state.solved).filter(function (k) { return state.solved[k]; }).length;
  }

  function freshState(modeId) {
    var mode = AV.Data.MODES.filter(function (m) { return m.id === modeId; })[0] || AV.Data.MODES[0];
    var seed = mode.shuffle
      ? String(Math.floor(100000 + Math.random() * 900000))
      : 'standard-20261222';
    return {
      mode: mode.id, seed: seed, room: 'airlock', visor: 'normal',
      inventory: [], solved: {}, taken: {}, logsRead: [],
      hintsUsed: 0, hintsViewed: {}, achievements: [], seenItems: [],
      visorsUsed: ['normal'], o2Fitted: false, finished: false,
      timeLeft: mode.minutes ? mode.minutes * 60 : null,
      totalTime: mode.minutes ? mode.minutes * 60 : null,
      oxygen: 100, pressure: 58, objective: '', elapsed: 0,
      started: false
    };
  }

  /* ---------------- Achievements ---------------- */
  function unlock(id) {
    if (!state || state.achievements.indexOf(id) !== -1) return;
    state.achievements.push(id);
    var a = AV.Data.ACHIEVEMENTS.filter(function (x) { return x.id === id; })[0];
    if (a) AV.HUD.toast('Achievement: ' + a.name, a.desc, 'achievement');
    AV.Audio.play('success');
  }

  /* ---------------- Inventory ---------------- */
  function giveItem(itemId, silent) {
    if (!has(itemId)) state.inventory.push(itemId);
    if (state.seenItems.indexOf(itemId) === -1) state.seenItems.push(itemId);
    if (state.seenItems.length >= 10) unlock('collector');
    if (!silent) {
      var item = AV.Data.itemById(itemId);
      AV.HUD.toast('Acquired: ' + item.name, item.desc);
      AV.Audio.play('pickup');
    }
    refresh();
  }
  function consumeItem(itemId) {
    var i = state.inventory.indexOf(itemId);
    if (i !== -1) state.inventory.splice(i, 1);
  }

  /* ---------------- Objective + HUD refresh ---------------- */
  function currentObjective() {
    for (var i = 0; i < AV.Data.OBJECTIVES.length; i++) {
      var o = AV.Data.OBJECTIVES[i];
      if (!state.solved[o.puzzle]) return o;
    }
    return { puzzle: null, text: 'All systems green. Hit LAUNCH.' };
  }
  function refresh() {
    if (!state) return;
    state.objective = currentObjective().text;
    state.pressure = Math.min(100, 58 + solvedCount() * 2.7 + (state.o2Fitted ? 3 : 0));
    if (state.mode === 'explore') state.oxygen = 100;
    else if (state.totalTime) state.oxygen = Math.max(0, state.timeLeft / state.totalTime * 100);
    AV.HUD.update(state);
    refreshHotspots();
    save();
  }

  function doorLockedReason(target) {
    if (target === 'reactor' && state.room === 'airlock' && !state.solved.P1) {
      return 'The reactor door has no power. Restore emergency lighting first (fuse matrix).';
    }
    if (target === 'bio' && state.room === 'reactor' && !state.solved.P3) {
      return 'Steam pressure seals the bio bay door. Balance the coolant loop first.';
    }
    if (target === 'gantry' && state.room === 'bio') {
      var missing = [];
      if (!has('master_keycard')) missing.push('a Master Keycard (bond Keycard Blue + Red)');
      if (!state.solved.P6) missing.push('full station power (core bus matrix)');
      if (!state.solved.P11) missing.push('neutralizing foam on the biohazard seal');
      if (missing.length) return 'Gantry door refuses: needs ' + missing.join(', ') + '.';
    }
    return null;
  }

  function refreshHotspots() {
    if (!state) return;
    var defs = AV.Scene3D.hotspotDefs;
    Object.keys(defs).forEach(function (roomId) {
      defs[roomId].forEach(function (h) {
        var visible = true, cls = '';
        if (h.id.indexOf('pickup:') === 0) {
          var itemId = h.id.slice(7);
          visible = !state.taken[itemId] && !has(itemId);
        } else if (h.id.indexOf('puzzle:') === 0) {
          cls = state.solved[h.id.slice(7)] ? 'solved' : '';
        } else if (h.id.indexOf('door:') === 0) {
          cls = 'door' + (doorLockedReason(h.id.slice(5)) && roomId === state.room ? ' locked' : '');
        } else if (h.id === 'launch') {
          cls = launchReady() ? 'launch' : 'locked';
        } else if (h.id === 'pod_fit') {
          cls = state.o2Fitted ? 'solved' : '';
        } else if (h.id === 'seal') {
          cls = state.logsRead.length >= 12 ? '' : 'locked';
        }
        AV.Scene3D.setHotspot(roomId, h.id, visible, cls);
      });
    });
  }

  function launchReady() {
    return state && state.solved.P13 && state.solved.P14 && state.solved.P15 &&
      state.solved.P16 && state.o2Fitted;
  }

  /* ---------------- Visor / rooms ---------------- */
  function setVisor(mode) {
    if (!state || state.visor === mode) { AV.Visor.apply(mode); return; }
    state.visor = mode;
    if (state.visorsUsed.indexOf(mode) === -1) state.visorsUsed.push(mode);
    if (state.visorsUsed.length >= 3) unlock('spectrum');
    AV.Visor.apply(mode);
    AV.Audio.play('visor');
    var names = { normal: 'Normal spectrum', uv: 'UV spectrum - fluorescent marks visible', thermal: 'Thermal spectrum - hot pipes and plates visible' };
    AV.HUD.toast('Visor: ' + mode.toUpperCase(), names[mode]);
    refresh();
  }

  function goRoom(roomId) {
    state.room = roomId;
    AV.Scene3D.setRoom(roomId);
    AV.Scene3D.setAlarm(roomId === 'gantry' && (state.solved.P13 || (state.timeLeft !== null && state.timeLeft < 300)));
    AV.Audio.play('door');
    refresh();
  }

  /* ---------------- Hotspot actions ---------------- */
  var PICKUP_GATES = {
    valve_wheel: { test: function () { return has('insulated_gloves'); },
      msg: 'The valve wheel sits in a jet of steam. Bare hands are not an option - the crew locker holds insulated gloves (UV visor finds the code).' },
    coolant_canister: { test: function () { return !!state.solved.P3; },
      msg: 'Steam blocks the coolant rack. Balance the coolant loop manifold first.' },
    sonar_emitter: { test: function () { return !!state.solved.P8; },
      msg: 'The sonar emitter is under flooded deck water. Drain the bay at the drain manifold first.' }
  };

  function onHotspot(id) {
    if (!state || state.finished || AV.HUD.modalOpen()) return;
    if (id.indexOf('door:') === 0) {
      var target = id.slice(5);
      var reason = doorLockedReason(target);
      if (reason) {
        AV.Audio.play('error');
        AV.HUD.toast('Door sealed', reason, 'bad');
        return;
      }
      goRoom(target);
      AV.HUD.toast(AV.Data.roomById(target).name, AV.Data.roomById(target).desc);
      return;
    }
    if (id.indexOf('pickup:') === 0) {
      var itemId = id.slice(7);
      var gate = PICKUP_GATES[itemId];
      if (gate && !gate.test()) {
        AV.Audio.play('error');
        AV.HUD.toast('Cannot reach it', gate.msg, 'bad');
        return;
      }
      state.taken[itemId] = true;
      giveItem(itemId);
      return;
    }
    if (id.indexOf('puzzle:') === 0) { openPuzzle(id.slice(7)); return; }
    if (id.indexOf('log:') === 0) { openLogs(id.slice(4)); return; }
    if (id === 'bench') { openCraft(); return; }
    if (id === 'pod_fit') {
      if (state.o2Fitted) { AV.HUD.toast('Breathing loop', 'The O2 valve is fitted and holding pressure.'); return; }
      if (has('o2_valve')) {
        consumeItem('o2_valve');
        state.o2Fitted = true;
        AV.Audio.play('unlock');
        AV.HUD.toast('O2 valve fitted', 'The pod breathing loop seals with a satisfying hiss.');
        refresh();
      } else {
        AV.Audio.play('error');
        AV.HUD.toast('Empty valve socket', 'The pod needs an O2 Valve. Strip the oxygen tank from the pod locker (workbench, recipe: Strip O2 Tank).', 'bad');
      }
      return;
    }
    if (id === 'launch') {
      if (launchReady()) { finishEscape(); return; }
      var missing = [];
      if (!state.o2Fitted) missing.push('fit the O2 valve');
      if (!state.solved.P13) missing.push('arm the launch bus');
      if (!state.solved.P14) missing.push('equalize pod pressure');
      if (!state.solved.P15) missing.push('open the hatch dial');
      if (!state.solved.P16) missing.push('align docking sonar');
      AV.Audio.play('error');
      AV.HUD.toast('Launch interlock', 'Still to do: ' + missing.join(', ') + '.', 'bad');
      return;
    }
    if (id === 'seal') {
      if (state.logsRead.length < 12) {
        AV.Audio.play('error');
        AV.HUD.toast('Vault Seal Console', 'Dormant. Protocol 9 requires the full crew record - read all 12 logs (' +
          state.logsRead.length + '/12 read) before this console wakes.', 'bad');
        return;
      }
      var body = AV.HUD.openModal('Protocol 9 - Seal the Vault', {
        html: '<p class="puzzle-blurb">You read every log. You know what the vault was built to contain, ' +
          'and what the chief engineer meant by <b>the deep keeps our mistakes</b>.</p>' +
          '<p class="puzzle-blurb">Sealing the vault from inside ends the run here. There is no launch after this.</p>' +
          '<div class="puzzle-actions"><button class="btn primary" id="sealConfirm">Seal the vault</button>' +
          '<button class="btn" id="sealCancel">Step back</button></div>'
      });
      body.querySelector('#sealConfirm').addEventListener('click', function () {
        AV.HUD.closeModal();
        finishEnding('hidden');
      });
      body.querySelector('#sealCancel').addEventListener('click', function () { AV.HUD.closeModal(); });
    }
  }

  /* ---------------- Puzzles ---------------- */
  function puzzleGate(puzzle) {
    if (state.solved[puzzle.id]) return null;
    var req = puzzle.requires;
    if (req) {
      if (req.charAt(0) === 'P' && req.length <= 3) {
        if (!state.solved[req]) return 'Locked until ' + AV.Data.puzzleById(req).title + ' is solved. ' + puzzle.requiresText;
      } else if (!has(req)) {
        return 'Requires: ' + puzzle.requiresText + '.';
      }
    }
    if (puzzle.id === 'P13' && !state.o2Fitted) {
      return 'Fit the O2 Valve on the pod breathing loop before arming the launch bus.';
    }
    return null;
  }

  function openPuzzle(puzzleId) {
    var puzzle = AV.Data.puzzleById(puzzleId);
    var gate = puzzleGate(puzzle);
    var already = !!state.solved[puzzleId];
    var body = AV.HUD.openModal(puzzle.title, { wide: puzzle.engine === 'circuit' || puzzle.engine === 'sonar' });
    var head = document.createElement('div');
    head.innerHTML =
      '<div class="req-line' + (gate ? ' missing' : '') + '">' +
      (already ? 'Solved. ' + puzzle.reward + '.' : gate ? gate : 'Reward: ' + puzzle.reward + '.') +
      '</div><div class="puzzle-mount"></div>';
    body.appendChild(head);
    var mount = head.querySelector('.puzzle-mount');
    if (gate && !already) {
      mount.innerHTML = '<p class="puzzle-blurb">This station will not engage yet. ' +
        'Check the objective line, your inventory, and the crew logs.</p>';
    } else {
      var opts = {
        code: codes[puzzleId],
        onSolve: function () { onPuzzleSolved(puzzle); }
      };
      if (puzzle.engine === 'circuit') AV.CircuitEngine.render(mount, puzzle, opts);
      else if (puzzle.engine === 'valve') AV.ValveEngine.render(mount, puzzle, opts);
      else AV.FieldEngines.render(mount, puzzle, opts);
    }
    appendHints(body, puzzle);
  }

  function appendHints(body, puzzle) {
    var viewed = state.hintsViewed[puzzle.id] || 0;
    var box = document.createElement('div');
    box.className = 'hint-box';
    box.innerHTML = '<button class="btn small" data-hint-btn>Show hint (' + viewed + '/3 used)</button>' +
      '<div class="hint-lines"></div>';
    body.appendChild(box);
    var lines = box.querySelector('.hint-lines');
    function drawLines() {
      var v = state.hintsViewed[puzzle.id] || 0;
      lines.innerHTML = puzzle.hints.slice(0, v).map(function (h, i) {
        return '<div class="hint-line"><b>Hint ' + (i + 1) + ':</b> ' + h + '</div>';
      }).join('');
      box.querySelector('[data-hint-btn]').textContent =
        v >= 3 ? 'All hints shown (3/3)' : 'Show hint (' + v + '/3 used)';
    }
    box.querySelector('[data-hint-btn]').addEventListener('click', function () {
      var v = state.hintsViewed[puzzle.id] || 0;
      if (v >= 3) return;
      state.hintsViewed[puzzle.id] = v + 1;
      state.hintsUsed++;
      AV.Audio.play('click');
      drawLines();
      refresh();
    });
    drawLines();
  }

  function onPuzzleSolved(puzzle) {
    if (state.solved[puzzle.id]) return;
    state.solved[puzzle.id] = true;
    AV.Audio.play('unlock');
    if (!(state.hintsViewed[puzzle.id] > 0)) unlock('no_hint');
    var engineAch = { circuit: null, valve: 'plumber', dial: 'safecracker',
      tracking: 'tracker', sonar: 'sonar_song', chem: 'alchemist' };
    if (engineAch[puzzle.engine]) unlock(engineAch[puzzle.engine]);
    switch (puzzle.id) {
      case 'P1': consumeItem('powered_fuse'); unlock('first_circuit'); break;
      case 'P2': giveItem('insulated_gloves', true); break;
      case 'P3': AV.Scene3D.setFlag('steamCleared', true); break;
      case 'P4': giveItem('keycard_red', true); break;
      case 'P6': consumeItem('catalyst_serum'); break;
      case 'P7': giveItem('keycard_blue', true); break;
      case 'P8': AV.Scene3D.setFlag('drained', true); break;
      case 'P9': giveItem('reagent_gamma', true); break;
      case 'P12': giveItem('oxygen_tank', true); break;
      case 'P13': unlock('pod_ready'); AV.Scene3D.setAlarm(true); break;
      case 'P14': consumeItem('coolant_charge'); break;
      case 'P16': AV.Scene3D.setFlag('podReady', true); break;
    }
    AV.HUD.toast('Solved: ' + puzzle.title, puzzle.reward + '.');
    refresh();
    setTimeout(function () { AV.HUD.closeModal(); }, 1150);
  }

  /* ---------------- Panels ---------------- */
  function openCraft() {
    var body = AV.HUD.openModal('Workbench - Crafting', { wide: true });
    var html = '<p class="puzzle-blurb">8 recipes: combine, disassemble, assemble. ' +
      'Green rows are craftable with what you carry.</p><div class="recipe-list">';
    AV.Data.RECIPES.forEach(function (r) {
      var can = r.inputs.every(has);
      var outItem = AV.Data.itemById(r.outputs[0]);
      html += '<div class="recipe-row' + (can ? ' craftable' : '') + '">' +
        '<img alt="" src="' + AV.Tex.itemIcon(outItem) + '">' +
        '<div class="grow"><b>' + r.name + ' <span style="color:#c89aff">[' + r.type + ']</span></b>' +
        '<span>' + r.desc + '</span></div>' +
        '<button class="btn small' + (can ? ' primary' : '') + '" data-recipe="' + r.id + '"' +
        (can ? '' : ' disabled') + '>Craft</button></div>';
    });
    html += '</div>';
    body.innerHTML = html;
    body.querySelectorAll('[data-recipe]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var recipe = AV.Data.RECIPES.filter(function (r) { return r.id === btn.getAttribute('data-recipe'); })[0];
        if (!recipe.inputs.every(has)) return;
        recipe.inputs.forEach(consumeItem);
        recipe.outputs.forEach(function (id) { giveItem(id, true); });
        AV.Audio.play('craft');
        unlock('crafter');
        if (recipe.type === 'disassemble') unlock('salvage');
        AV.HUD.toast('Crafted: ' + recipe.outputs.map(function (id) {
          return AV.Data.itemById(id).name;
        }).join(' + '), recipe.desc);
        refresh();
        openCraft();
      });
    });
  }

  function fillLogCodes(text) {
    return text.replace(/\{\{(P\d+)\}\}/g, function (_, pid) { return codes[pid] || '????'; });
  }

  function openLogs(roomFilter) {
    var body = AV.HUD.openModal('Crew Logs (' + state.logsRead.length + '/12 read)', { wide: true });
    var html = '<p class="puzzle-blurb">Encrypted crew logs, decrypted by your visor. ' +
      'Codes inside always match the live run seed.</p><div class="log-list">';
    AV.Data.LOGS.forEach(function (log) {
      var read = state.logsRead.indexOf(log.id) !== -1;
      var room = AV.Data.roomById(log.room);
      html += '<button class="log-row" data-log="' + log.id + '"' +
        (roomFilter && log.room === roomFilter ? ' style="border-color:#ffd34d"' : '') + '>' +
        '<div class="grow"><b>' + log.title + (read ? ' <span style="color:#7ee08a">[read]</span>' : '') + '</b>' +
        '<span>' + room.name + ' - ' + log.time + ' - ' + log.crew + '</span></div>' +
        '<span class="award-badge">' + (read ? 'OK' : '?') + '</span></button>';
    });
    html += '</div>';
    body.innerHTML = html;
    body.querySelectorAll('[data-log]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        openLog(btn.getAttribute('data-log'));
      });
    });
  }

  function openLog(logId) {
    var log = AV.Data.LOGS.filter(function (l) { return l.id === logId; })[0];
    if (state.logsRead.indexOf(logId) === -1) {
      state.logsRead.push(logId);
      if (state.logsRead.length >= 6) unlock('archivist');
      if (state.logsRead.length >= 12) unlock('truth');
    }
    AV.Audio.play('click');
    var body = AV.HUD.openModal('Log: ' + log.title);
    body.innerHTML =
      '<div class="log-meta">' + log.time + ' - ' + log.crew + ' - ' +
      AV.Data.roomById(log.room).name.toUpperCase() + '</div>' +
      '<div class="log-body">' + fillLogCodes(log.body) + '</div>' +
      '<div class="puzzle-actions"><button class="btn" id="logBack">All logs</button></div>';
    body.querySelector('#logBack').addEventListener('click', function () { openLogs(log.room); });
    refresh();
  }

  function openHints() {
    var obj = currentObjective();
    if (!obj.puzzle) {
      AV.HUD.toast('Hints', 'Everything is solved. Launch the pod.');
      return;
    }
    var puzzle = AV.Data.puzzleById(obj.puzzle);
    var body = AV.HUD.openModal('Hints - ' + puzzle.title);
    body.innerHTML = '<p class="puzzle-blurb">Current objective: <b>' + obj.text + '</b><br>' +
      'Station: ' + puzzle.station + ' (' + AV.Data.roomById(puzzle.room).name + '). ' +
      'Total hints used this run: ' + state.hintsUsed + '.</p>';
    appendHints(body, puzzle);
  }

  function openMap(withSettings) {
    var body = AV.HUD.openModal('Vault Blueprint', { wide: true });
    var html = '<div class="map-grid">';
    AV.Data.ROOMS.forEach(function (room) {
      var puzzles = AV.Data.PUZZLES.filter(function (p) { return p.room === room.id; });
      html += '<div class="map-room" style="border-color:' + room.color + '">' +
        '<h3 style="color:' + room.color + '">' + room.name +
        (state.room === room.id ? ' <span style="color:#ffe97a">(you are here)</span>' : '') + '</h3>' +
        '<p>' + room.desc + '</p><div class="map-puzzles">' +
        puzzles.map(function (p) {
          return (state.solved[p.id] ? '[x] ' : '[ ] ') + p.title;
        }).join('<br>') + '</div></div>';
    });
    html += '</div>';
    if (withSettings) html += settingsHTML();
    body.innerHTML = html;
    if (withSettings) wireSettings(body);
  }

  function settingsHTML() {
    return '<div style="margin-top:18px"><h3 style="color:#ffe97a;margin-bottom:6px">Settings</h3>' +
      '<div class="settings-row"><div><b>Sound</b><span>Procedural Web Audio SFX (14 effects, no files)</span></div>' +
      '<button class="btn small" id="setSound">' + (AV.Audio.isMuted() ? 'Unmute' : 'Mute') + '</button></div>' +
      '<div class="settings-row"><div><b>Restart run</b><span>Same mode, fresh vault. Codes reshuffle in Hardcore.</span></div>' +
      '<button class="btn small" id="setRestart">Restart</button></div>' +
      '<div class="settings-row"><div><b>Main menu</b><span>Progress stays saved for Continue.</span></div>' +
      '<button class="btn small" id="setMenu">Menu</button></div>' +
      '<div class="settings-row"><div><b>Erase save</b><span>Deletes the local auto-save.</span></div>' +
      '<button class="btn small" id="setErase">Erase</button></div></div>';
  }
  function wireSettings(body) {
    var sound = body.querySelector('#setSound');
    if (sound) sound.addEventListener('click', function () {
      AV.Audio.setMuted(!AV.Audio.isMuted());
      sound.textContent = AV.Audio.isMuted() ? 'Unmute' : 'Mute';
      if (!AV.Audio.isMuted()) AV.Audio.play('click');
    });
    var restart = body.querySelector('#setRestart');
    if (restart) restart.addEventListener('click', function () {
      AV.HUD.closeModal();
      startRun(state.mode);
    });
    var menu = body.querySelector('#setMenu');
    if (menu) menu.addEventListener('click', function () {
      AV.HUD.closeModal();
      showMenu();
    });
    var erase = body.querySelector('#setErase');
    if (erase) erase.addEventListener('click', function () {
      try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* storage optional */ }
      AV.HUD.toast('Save erased', 'The vault forgets you. Continue is gone until the next auto-save.');
      updateContinueButton();
    });
  }
  function openSettings() {
    var body = AV.HUD.openModal('Settings');
    body.innerHTML = settingsHTML();
    wireSettings(body);
  }

  function openAwards() {
    var body = AV.HUD.openModal('Achievements (' + state.achievements.length + '/18)', { wide: true });
    var html = '<div class="award-list">';
    AV.Data.ACHIEVEMENTS.forEach(function (a) {
      var got = state.achievements.indexOf(a.id) !== -1;
      html += '<div class="award-row' + (got ? '' : ' locked') + '">' +
        '<span class="award-badge">' + (got ? '★' : '☆') + '</span>' +
        '<div class="grow"><b>' + a.name + '</b><span>' + a.desc + '</span></div></div>';
    });
    html += '</div>';
    body.innerHTML = html;
  }

  function openInspect(itemId) {
    var item = AV.Data.itemById(itemId);
    var usedIn = AV.Data.RECIPES.filter(function (r) { return r.inputs.indexOf(itemId) !== -1; });
    var body = AV.HUD.openModal(item.name);
    body.innerHTML =
      '<div class="item-inspect"><img alt="" src="' + AV.Tex.itemIcon(item) + '">' +
      '<div><div class="item-kind">' + (item.kind === 'crafted' ? 'CRAFTED ITEM' : 'FIELD ITEM') +
      ' - ' + (item.room === 'craft' ? 'WORKBENCH' : AV.Data.roomById(item.room).name.toUpperCase()) + '</div>' +
      '<p>' + item.desc + '</p>' +
      (usedIn.length
        ? '<p style="margin-top:10px;color:#ffe97a">Used in: ' + usedIn.map(function (r) { return r.desc; }).join('; ') + '</p>'
        : '<p style="margin-top:10px;color:#9fd8c8">Quest item - a station out there is waiting for this.</p>') +
      '</div></div>' +
      '<div class="puzzle-actions"><button class="btn primary" id="inspectCraft">Open workbench</button></div>';
    body.querySelector('#inspectCraft').addEventListener('click', openCraft);
    AV.Audio.play('click');
  }

  /* ---------------- Endings ---------------- */
  function finishEscape() {
    var timeFrac = state.totalTime ? state.timeLeft / state.totalTime : 0.5;
    var isS = state.hintsUsed <= 2 && state.logsRead.length >= 8 &&
      (state.mode === 'explore' || timeFrac >= 0.35);
    AV.Audio.play('launch');
    finishEnding(isS ? 's_rank' : 'standard');
  }

  function finishEnding(endingId) {
    if (state.finished) return;
    state.finished = true;
    var ending = AV.Data.ENDINGS.filter(function (e) { return e.id === endingId; })[0];
    if (endingId === 's_rank' || endingId === 'standard') {
      unlock('escape');
      if (endingId === 's_rank') unlock('s_rank');
      if (state.mode === 'hardcore') unlock('speedrun');
    }
    if (endingId === 'hidden') unlock('hidden');
    AV.Scene3D.setAlarm(endingId === 'failure');
    $('resultsKicker').textContent =
      endingId === 'failure' ? 'RUN TERMINATED' :
      endingId === 'hidden' ? 'HIDDEN ENDING' : 'ESCAPE COMPLETE';
    $('resultsRank').textContent = ending.rank;
    $('resultsRank').style.color =
      endingId === 'failure' ? '#ff6a55' : endingId === 'hidden' ? '#c89aff' : '#ffd34d';
    $('resultsTitle').textContent = ending.name;
    $('resultsDesc').textContent = ending.desc;
    var timeText = state.mode === 'explore'
      ? AV.HUD.fmtTime(state.elapsed)
      : AV.HUD.fmtTime(Math.max(0, state.timeLeft)) + ' left';
    $('resultsStats').innerHTML =
      '<div><b>' + solvedCount() + '/16</b><span>PUZZLES</span></div>' +
      '<div><b>' + state.logsRead.length + '/12</b><span>LOGS</span></div>' +
      '<div><b>' + state.hintsUsed + '</b><span>HINTS USED</span></div>' +
      '<div><b>' + timeText + '</b><span>' + (state.mode === 'explore' ? 'TIME' : 'OXYGEN') + '</span></div>' +
      '<div><b>' + state.achievements.length + '/18</b><span>ACHIEVEMENTS</span></div>' +
      '<div><b>' + state.mode.toUpperCase() + '</b><span>MODE - SEED ' + state.seed + '</span></div>';
    setTimeout(function () {
      $('resultsOverlay').classList.remove('hidden');
      $('hotspotLayer').style.display = 'none';
    }, endingId === 'failure' ? 400 : 1400);
    refresh();
  }

  /* ---------------- Save / load ---------------- */
  function save() {
    if (!state || shotMode) return;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (e) { /* storage optional */ }
  }
  function loadSave() {
    try {
      var raw = localStorage.getItem(SAVE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }
  function updateContinueButton() {
    var saved = loadSave();
    var btn = $('btnContinue');
    if (saved && !saved.finished && saved.started) {
      btn.classList.remove('hidden');
      btn.textContent = 'Continue saved run (' + saved.mode + ', ' +
        Object.keys(saved.solved || {}).length + '/16 puzzles)';
    } else {
      btn.classList.add('hidden');
    }
  }

  /* ---------------- Run lifecycle ---------------- */
  function applyStateToScene() {
    codes = AV.Data.codesFor(state.seed);
    AV.Scene3D.setCodes(codes);
    AV.Scene3D.setRoom(state.room);
    AV.Scene3D.setFlag('drained', !!state.solved.P8);
    AV.Scene3D.setFlag('steamCleared', !!state.solved.P3);
    AV.Scene3D.setFlag('podReady', !!state.solved.P16);
    AV.Visor.apply(state.visor);
  }

  function startRun(modeId, savedState) {
    state = savedState || freshState(modeId);
    state.started = true;
    state.finished = false;
    AV.CircuitEngine.resetAll();
    AV.ValveEngine.resetAll();
    AV.FieldEngines.resetAll();
    applyStateToScene();
    $('menuOverlay').classList.add('hidden');
    $('resultsOverlay').classList.add('hidden');
    $('hud').classList.remove('hidden');
    $('hotspotLayer').style.display = '';
    AV.Scene3D.setCinematic(false);
    AV.Audio.play('door');
    refresh();
    AV.HUD.toast('ABYSSAL VAULT',
      state.mode === 'explore'
        ? 'Free explore. No timer - read everything, solve everything.'
        : 'Oxygen window: ' + AV.HUD.fmtTime(state.timeLeft) + '. The pod is four rooms away.');
  }

  function showMenu() {
    $('menuOverlay').classList.remove('hidden');
    $('resultsOverlay').classList.add('hidden');
    $('hud').classList.add('hidden');
    $('hotspotLayer').style.display = 'none';
    AV.Scene3D.setCinematic(true);
    AV.Scene3D.setRoom('airlock');
    AV.Visor.apply('normal');
    updateContinueButton();
  }

  function tick(now) {
    var dt = Math.min(1, (now - lastTick) / 1000);
    lastTick = now;
    if (state && state.started && !state.finished && !shotMode &&
        $('menuOverlay').classList.contains('hidden')) {
      state.elapsed += dt;
      if (state.mode !== 'explore' && state.timeLeft !== null) {
        state.timeLeft -= dt;
        if (state.timeLeft <= 180 && state.timeLeft + dt > 180) {
          AV.Audio.play('alarm');
          AV.HUD.toast('Oxygen warning', 'Three minutes of escape window left.', 'bad');
          if (state.room === 'gantry') AV.Scene3D.setAlarm(true);
        }
        if (state.timeLeft <= 0) {
          state.timeLeft = 0;
          refresh();
          finishEnding('failure');
          return;
        }
      }
      refresh();
    }
  }

  /* ---------------- Screenshot staging (?shot=1..12) ---------------- */
  function applyShot(n) {
    shotMode = n;
    state = freshState('standard');
    state.started = true;
    codes = AV.Data.codesFor(state.seed);
    AV.Scene3D.setCodes(codes);
    function solveUpTo(ids) { ids.forEach(function (id) { state.solved[id] = true; }); }
    function kit(ids) { ids.forEach(function (id) { if (!has(id)) state.inventory.push(id); }); }

    if (n === 1) {
      $('menuOverlay').classList.remove('hidden');
      $('hud').classList.add('hidden');
      $('hotspotLayer').style.display = 'none';
      AV.Scene3D.setRoom('airlock');
      AV.Scene3D.setCinematic(true);
      AV.Visor.apply('normal');
      return;
    }
    $('menuOverlay').classList.add('hidden');
    $('hud').classList.remove('hidden');
    AV.Scene3D.setCinematic(false);

    if (n === 2) {
      kit(['prybar', 'fuse_cell', 'cable_spool']);
      state.taken = { prybar: true, fuse_cell: true, cable_spool: true };
      state.room = 'airlock'; state.visor = 'normal'; state.timeLeft = 22 * 60 + 41;
    } else if (n === 3) {
      kit(['prybar', 'powered_fuse']);
      state.taken = { prybar: true, fuse_cell: true, cable_spool: true };
      solveUpTo(['P1']);
      state.room = 'airlock'; state.visor = 'uv'; state.timeLeft = 21 * 60 + 5;
    } else if (n === 4) {
      kit(['insulated_gloves', 'valve_wheel', 'keycard_red']);
      solveUpTo(['P1', 'P2', 'P3', 'P4']);
      state.room = 'reactor'; state.visor = 'thermal'; state.timeLeft = 18 * 60 + 32;
    } else if (n === 5) {
      kit(['powered_fuse', 'prybar']);
      state.room = 'airlock'; state.visor = 'normal'; state.timeLeft = 23 * 60 + 12;
    } else if (n === 6) {
      kit(['insulated_gloves', 'valve_wheel']);
      solveUpTo(['P1', 'P2']);
      state.room = 'reactor'; state.visor = 'normal'; state.timeLeft = 20 * 60 + 3;
    } else if (n === 7) {
      kit(['sonar_array', 'keycard_blue', 'reagent_gamma']);
      solveUpTo(['P1', 'P2', 'P3', 'P4', 'P5', 'P7', 'P8', 'P9']);
      state.room = 'bio'; state.visor = 'normal'; state.timeLeft = 14 * 60 + 47;
    } else if (n === 8) {
      kit(['fuse_cell', 'cable_spool', 'prybar', 'reagent_alpha', 'reagent_beta', 'sample_vial']);
      solveUpTo(['P1', 'P2']);
      state.room = 'bio'; state.visor = 'normal'; state.timeLeft = 16 * 60 + 20;
    } else if (n === 9) {
      kit(['insulated_gloves', 'valve_wheel', 'battery_pack']);
      solveUpTo(['P1', 'P2', 'P3']);
      state.logsRead = ['L1', 'L2', 'L3', 'L4', 'L5'];
      state.room = 'reactor'; state.visor = 'normal'; state.timeLeft = 17 * 60 + 55;
    } else if (n === 10) {
      kit(['master_keycard', 'sonar_array', 'heat_shield', 'coolant_charge']);
      solveUpTo(['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8', 'P9', 'P10', 'P11', 'P12']);
      state.o2Fitted = true;
      state.room = 'gantry'; state.visor = 'normal'; state.timeLeft = 4 * 60 + 12;
    } else if (n === 11) {
      kit(['master_keycard', 'sonar_array', 'heat_shield']);
      solveUpTo(AV.Data.PUZZLES.map(function (p) { return p.id; }));
      state.o2Fitted = true;
      state.logsRead = AV.Data.LOGS.map(function (l) { return l.id; });
      state.hintsUsed = 1;
      state.achievements = AV.Data.ACHIEVEMENTS.slice(0, 15).map(function (a) { return a.id; });
      state.room = 'gantry'; state.visor = 'normal'; state.timeLeft = 11 * 60 + 8;
    } else if (n === 12) {
      kit(['insulated_gloves', 'keycard_blue', 'sonar_array', 'catalyst_serum']);
      solveUpTo(['P1', 'P2', 'P3', 'P4', 'P5', 'P7', 'P8', 'P9']);
      state.logsRead = ['L1', 'L2', 'L3', 'L4', 'L5', 'L6', 'L7'];
      state.room = 'bio'; state.visor = 'normal'; state.timeLeft = 13 * 60 + 26;
    }
    state.seenItems = state.inventory.slice();
    applyStateToScene();
    if (n === 10) AV.Scene3D.setAlarm(true);
    refresh();

    /* Panel staging after first paint so screenshots compose cleanly. */
    setTimeout(function () {
      if (n === 5) openPuzzle('P1');
      else if (n === 6) openPuzzle('P3');
      else if (n === 7) openPuzzle('P10');
      else if (n === 8) openInspect('powered_fuse');
      else if (n === 9) { openLog('L4'); appendHints($('modalBody'), AV.Data.puzzleById('P4')); }
      else if (n === 11) { state.finished = false; finishEnding('s_rank'); $('resultsOverlay').classList.remove('hidden'); }
      else if (n === 12) openMap(true);
      refresh();
    }, 60);
  }

  /* ---------------- Init ---------------- */
  function buildMenu() {
    var wrap = $('modeCards');
    wrap.innerHTML = AV.Data.MODES.map(function (m) {
      return '<button class="mode-card" data-mode="' + m.id + '"><b>' + m.name + '</b>' +
        '<span class="mode-time">' + (m.minutes ? m.minutes + ':00' : 'FREE') + '</span>' +
        '<span>' + m.desc + '</span></button>';
    }).join('');
    wrap.querySelectorAll('[data-mode]').forEach(function (btn) {
      btn.addEventListener('click', function () { startRun(btn.getAttribute('data-mode')); });
    });
    $('btnContinue').addEventListener('click', function () {
      var saved = loadSave();
      if (saved) startRun(saved.mode, saved);
    });
    $('btnAgain').addEventListener('click', function () { startRun(state ? state.mode : 'standard'); });
    $('btnMenu').addEventListener('click', showMenu);
  }

  function init() {
    buildMenu();
    AV.HUD.init({
      onItem: openInspect,
      onVisor: setVisor,
      onRefresh: refresh,
      onButton: function (id) {
        AV.Audio.play('click');
        if (id === 'btnCraft') openCraft();
        else if (id === 'btnLogs') openLogs(state.room);
        else if (id === 'btnHints') openHints();
        else if (id === 'btnMap') openMap(false);
        else if (id === 'btnAchieve') openAwards();
        else if (id === 'btnSettings') openSettings();
      }
    });
    var ok = AV.Scene3D.init($('gl'), $('hotspotLayer'), {
      onHotspot: onHotspot,
      onFail: function (msg) {
        $('fallbackMsg').textContent = msg + ' Try a recent browser with hardware acceleration enabled.';
        $('fallback').classList.remove('hidden');
        $('menuOverlay').classList.add('hidden');
      }
    });
    document.addEventListener('keydown', function (ev) {
      if (!state || !state.started || state.finished) return;
      if (ev.key === '1') setVisor('normal');
      else if (ev.key === '2') setVisor('uv');
      else if (ev.key === '3') setVisor('thermal');
      else if (ev.key === 'Escape') AV.HUD.closeModal();
      else if (!AV.HUD.modalOpen()) {
        var k = ev.key.toLowerCase();
        if (k === 'c') openCraft();
        else if (k === 'l') openLogs(state.room);
        else if (k === 'm') openMap(false);
        else if (k === 'h') openHints();
      }
    });
    lastTick = performance.now();
    timerId = setInterval(function () { tick(performance.now()); }, 250);

    var shotMatch = /[?&]shot=(\d{1,2})/.exec(window.location.search);
    if (shotMatch && ok) {
      applyShot(Math.max(1, Math.min(12, parseInt(shotMatch[1], 10))));
    } else {
      state = freshState('standard');
      codes = AV.Data.codesFor(state.seed);
      if (ok) {
        AV.Scene3D.setCodes(codes);
        showMenu();
      }
    }
  }

  AV.Game = {
    state: function () { return state; },
    codes: function () { return codes; },
    startRun: startRun,
    counts: function () {
      var c = AV.Data.counts();
      c.sfx = AV.Audio.sfxCount();
      return c;
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
