/* ABYSSAL VAULT - Three.js scene renderer.
   Four primitive-built pressure-vault rooms with procedural Canvas2D
   textures, projected HTML hotspot labels, drag-look camera, animated
   fans / core / steam / alarm lights, and UV + thermal hidden layers.
   Plain script + vendored UMD three.min.js: works from file:// offline. */
(function () {
  'use strict';
  var AV = window.AV = window.AV || {};

  var renderer = null, scene = null, camera = null;
  var hemi = null, keyLight = null, accentLight = null;
  var roomGroups = {}, uvGroup = null, thermalGroup = null, normalGroup = null;
  var currentRoom = 'airlock';
  var yaw = 0, pitch = 0, targetYaw = 0, targetPitch = 0;
  var cinematic = true, alarmOn = false;
  var anim = { fans: [], core: null, steam: [], alarmLights: [], specimen: null, flood: null, podLight: null, dust: null };
  var hotspots = {};       /* id -> {id,label,room,pos:Vector3,el,visible} */
  var codePlates = {};     /* puzzleId -> mesh */
  var onHotspot = null;
  var clockStart = performance.now();

  /* Hotspot anchors per room: id, label, position. Behavior lives in main.js. */
  var HOTSPOTS = {
    airlock: [
      { id: 'puzzle:P1', label: 'Fuse Matrix', pos: [-3.4, 2.0, -4.55] },
      { id: 'puzzle:P2', label: 'Crew Locker', pos: [3.6, 1.9, -4.55] },
      { id: 'pickup:fuse_cell', label: 'Fuse Cell', pos: [-5.2, 1.05, -3.4] },
      { id: 'pickup:cable_spool', label: 'Cable Spool', pos: [-4.3, 1.05, -3.9] },
      { id: 'pickup:prybar', label: 'Pry Bar', pos: [5.3, 1.15, -3.2] },
      { id: 'bench', label: 'Workbench', pos: [1.6, 1.35, -4.4] },
      { id: 'log:airlock', label: 'Log Terminal', pos: [-1.2, 1.8, -4.6] },
      { id: 'door:reactor', label: 'Door: Reactor', pos: [0.2, 2.5, -4.7] }
    ],
    reactor: [
      { id: 'puzzle:P3', label: 'Coolant Manifold', pos: [-3.8, 1.9, -4.55] },
      { id: 'puzzle:P4', label: 'Wall Safe', pos: [3.9, 2.2, -4.6] },
      { id: 'puzzle:P6', label: 'Core Bus Panel', pos: [0.9, 1.7, -4.35] },
      { id: 'pickup:valve_wheel', label: 'Valve Wheel', pos: [-5.4, 1.5, -3.1] },
      { id: 'pickup:coolant_canister', label: 'Coolant Canister', pos: [-2.1, 1.05, -3.8] },
      { id: 'pickup:battery_pack', label: 'Battery Pack', pos: [5.4, 1.15, -3.3] },
      { id: 'bench', label: 'Workbench', pos: [2.4, 1.3, -4.4] },
      { id: 'log:reactor', label: 'Log Terminal', pos: [-1.0, 1.8, -4.6] },
      { id: 'door:airlock', label: 'Door: Airlock', pos: [-6.1, 2.4, -1.5] },
      { id: 'door:bio', label: 'Door: Bio Bay', pos: [6.1, 2.4, -1.5] }
    ],
    bio: [
      { id: 'puzzle:P5', label: 'Mixing Bench', pos: [-3.9, 1.7, -4.5] },
      { id: 'puzzle:P7', label: 'Keycard Cabinet', pos: [4.1, 2.1, -4.6] },
      { id: 'puzzle:P8', label: 'Drain Manifold', pos: [-1.4, 1.8, -4.55] },
      { id: 'puzzle:P9', label: 'Cold Box', pos: [2.2, 1.6, -4.45] },
      { id: 'puzzle:P10', label: 'Tank 3 Sonar', pos: [0.4, 2.3, -4.3] },
      { id: 'puzzle:P11', label: 'Foam Synthesizer', pos: [-5.5, 1.8, -3.6] },
      { id: 'pickup:sample_vial', label: 'Sample Vial', pos: [-3.0, 1.15, -3.9] },
      { id: 'pickup:reagent_alpha', label: 'Reagent Alpha', pos: [3.2, 1.2, -3.9] },
      { id: 'pickup:reagent_beta', label: 'Reagent Beta', pos: [3.9, 1.2, -3.9] },
      { id: 'pickup:sonar_emitter', label: 'Sonar Emitter', pos: [1.3, 0.75, -3.2] },
      { id: 'bench', label: 'Workbench', pos: [-2.2, 1.3, -4.35] },
      { id: 'log:bio', label: 'Log Terminal', pos: [5.5, 1.8, -3.4] },
      { id: 'door:reactor', label: 'Door: Reactor', pos: [-6.1, 2.4, -1.5] },
      { id: 'door:gantry', label: 'Door: Gantry', pos: [6.1, 2.4, -1.5] }
    ],
    gantry: [
      { id: 'puzzle:P12', label: 'Pod Locker', pos: [-4.2, 1.9, -4.55] },
      { id: 'puzzle:P13', label: 'Launch Bus', pos: [-2.2, 1.8, -4.5] },
      { id: 'puzzle:P14', label: 'Equalizer', pos: [4.4, 1.8, -4.5] },
      { id: 'puzzle:P15', label: 'Pod Hatch Dial', pos: [1.15, 2.1, -3.55] },
      { id: 'puzzle:P16', label: 'Docking Sonar', pos: [5.6, 2.2, -3.4] },
      { id: 'pod_fit', label: 'Pod Breathing Loop', pos: [2.3, 1.35, -3.5] },
      { id: 'launch', label: 'LAUNCH', pos: [0.1, 1.5, -4.35] },
      { id: 'seal', label: 'Vault Seal Console', pos: [-5.6, 1.7, -3.4] },
      { id: 'bench', label: 'Workbench', pos: [-3.2, 1.3, -4.35] },
      { id: 'log:gantry', label: 'Log Terminal', pos: [3.3, 1.8, -4.55] },
      { id: 'door:bio', label: 'Door: Bio Bay', pos: [-6.1, 2.4, -1.5] }
    ]
  };

  function mat(color, opts) {
    opts = opts || {};
    return new THREE.MeshStandardMaterial({
      color: color,
      roughness: opts.rough !== undefined ? opts.rough : 0.62,
      metalness: opts.metal !== undefined ? opts.metal : 0.35,
      map: opts.map || null,
      emissive: opts.emissive || 0x000000,
      emissiveIntensity: opts.emissiveIntensity !== undefined ? opts.emissiveIntensity : 1,
      transparent: !!opts.transparent,
      opacity: opts.opacity !== undefined ? opts.opacity : 1,
      side: opts.side || THREE.FrontSide
    });
  }
  function box(parent, w, h, d, x, y, z, material) {
    var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }
  function cyl(parent, r1, r2, h, x, y, z, material, seg) {
    var m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg || 24), material);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }
  function plane(parent, w, h, x, y, z, material) {
    var m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }
  function glowStrip(parent, w, x, y, z, color) {
    var m = box(parent, w, 0.09, 0.06, x, y, z,
      new THREE.MeshBasicMaterial({ color: color }));
    return m;
  }

  function buildShell(group, room) {
    var accentCss = room.color;
    var wallMat = mat(0xffffff, { map: AV.Tex.steel(accentCss), rough: 0.7, metal: 0.3 });
    var floorMat = mat(0xffffff, { map: AV.Tex.floor(accentCss), rough: 0.85, metal: 0.2 });
    var floor = plane(group, 13.4, 10.4, 0, 0, 0, floorMat);
    floor.rotation.x = -Math.PI / 2;
    var ceil = plane(group, 13.4, 10.4, 0, 5, 0, mat(0x2a3342, { rough: 0.9 }));
    ceil.rotation.x = Math.PI / 2;
    plane(group, 13.4, 5, 0, 2.5, -5, wallMat);
    var left = plane(group, 10.4, 5, -6.7, 2.5, 0, wallMat);
    left.rotation.y = Math.PI / 2;
    var right = plane(group, 10.4, 5, 6.7, 2.5, 0, wallMat);
    right.rotation.y = -Math.PI / 2;
    /* ceiling light strips + accent trim: guarantees a bright first frame */
    [-3.6, 0, 3.6].forEach(function (x) {
      glowStrip(group, 2.6, x, 4.92, -1.6, 0xf2f7ff);
      glowStrip(group, 2.6, x, 4.92, 1.8, 0xdfeaff);
    });
    glowStrip(group, 13.2, 0, 4.55, -4.94, room.accent);
    glowStrip(group, 13.2, 0, 0.32, -4.94, room.accent);
    /* wall pipes */
    var pipeMat = mat(0x8a97a8, { rough: 0.35, metal: 0.8 });
    [4.38, 4.14].forEach(function (y, i) {
      var p = cyl(group, 0.09 - i * 0.025, 0.09 - i * 0.025, 13.2, 0, y, -4.82, pipeMat, 14);
      p.rotation.z = Math.PI / 2;
    });
    /* room name plate */
    plane(group, 3.2, 0.56, 0, 3.68, -4.92,
      new THREE.MeshBasicMaterial({ map: AV.Tex.labelPlate(room.name.toUpperCase(), accentCss) }));
    /* ventilation fan */
    var fan = new THREE.Group();
    fan.position.set(-5.6, 3.7, -4.9);
    var ring = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.07, 10, 28), mat(0x5a6a80, { metal: 0.7, rough: 0.4 }));
    fan.add(ring);
    var blades = new THREE.Group();
    for (var i = 0; i < 5; i++) {
      var blade = box(blades, 0.16, 0.44, 0.03, 0, 0.26, 0, mat(0xaebdd2, { metal: 0.6, rough: 0.4 }));
      var holder = new THREE.Group();
      holder.rotation.z = i * (Math.PI * 2 / 5);
      blades.remove(blade);
      holder.add(blade);
      blades.add(holder);
    }
    fan.add(blades);
    group.add(fan);
    anim.fans.push(blades);
  }

  function buildDoor(group, x, z, rotY, accent) {
    var door = new THREE.Group();
    door.position.set(x, 0, z);
    door.rotation.y = rotY;
    box(door, 1.7, 3.3, 0.18, 0, 1.65, 0, mat(0x39465c, { metal: 0.6, rough: 0.45 }));
    box(door, 1.34, 2.94, 0.1, 0, 1.55, 0.08, mat(0x222d3f, { metal: 0.55, rough: 0.5 }));
    var hz = plane(door, 1.34, 0.34, 0, 0.32, 0.14,
      new THREE.MeshBasicMaterial({ map: AV.Tex.hazard() }));
    hz.position.z = 0.14;
    glowStrip(door, 1.34, 0, 2.86, 0.14, accent);
    var port = cyl(door, 0.3, 0.3, 0.08, 0, 2.25, 0.12, mat(0x10161f, { metal: 0.7, rough: 0.3 }), 24);
    port.rotation.x = Math.PI / 2;
    var glass = cyl(door, 0.24, 0.24, 0.09, 0, 2.25, 0.12,
      mat(0x1d5f7a, { emissive: 0x0d3550, emissiveIntensity: 0.9, rough: 0.2 }), 24);
    glass.rotation.x = Math.PI / 2;
    group.add(door);
    return door;
  }

  function buildConsole(group, x, z, title, lines, accentCss, rotY) {
    var g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY || 0;
    box(g, 1.5, 1.05, 0.62, 0, 0.53, 0, mat(0x2c384c, { metal: 0.55, rough: 0.5 }));
    var desk = box(g, 1.5, 0.1, 0.72, 0, 1.08, 0.04, mat(0x46587a, { metal: 0.5, rough: 0.45 }));
    desk.rotation.x = -0.18;
    var scr = plane(g, 1.34, 0.84, 0, 1.72, -0.1,
      new THREE.MeshBasicMaterial({ map: AV.Tex.screen(title, lines, accentCss) }));
    scr.rotation.x = -0.1;
    box(g, 1.44, 0.94, 0.07, 0, 1.72, -0.16, mat(0x1a2231, { metal: 0.6, rough: 0.4 }));
    glowStrip(g, 1.3, 0, 1.16, 0.36, 0x7ee08a);
    group.add(g);
    return g;
  }

  function buildTank(group, x, z, liquidColor, r, h) {
    var g = new THREE.Group();
    g.position.set(x, 0, z);
    cyl(g, r + 0.1, r + 0.16, 0.3, 0, 0.15, 0, mat(0x39465c, { metal: 0.65, rough: 0.4 }));
    var liquid = cyl(g, r, r, h, 0, 0.3 + h / 2, 0,
      mat(liquidColor, { emissive: liquidColor, emissiveIntensity: 0.55, transparent: true, opacity: 0.82, rough: 0.25 }));
    cyl(g, r + 0.05, r + 0.05, h + 0.5, 0, 0.3 + (h + 0.5) / 2, 0,
      mat(0xbfe8ff, { transparent: true, opacity: 0.16, rough: 0.1, metal: 0.1 }));
    cyl(g, r + 0.12, r + 0.12, 0.24, 0, h + 0.92, 0, mat(0x39465c, { metal: 0.65, rough: 0.4 }));
    glowStrip(g, r * 1.6, 0, h + 0.78, r + 0.06, liquidColor);
    group.add(g);
    return { group: g, liquid: liquid };
  }

  function codePlateMesh(parent, puzzleId, style, w, h, x, y, z) {
    var m = plane(parent, w, h, x, y, z,
      new THREE.MeshBasicMaterial({ map: AV.Tex.codePlate('0000', style), transparent: false }));
    codePlates[puzzleId] = { mesh: m, style: style };
    return m;
  }
  function thermalPipes(parent, x, y, z, len) {
    var g = new THREE.Group();
    g.position.set(x, y, z);
    var hot = new THREE.MeshBasicMaterial({ color: 0xf25400 });
    var hotter = new THREE.MeshBasicMaterial({ color: 0xff9500 });
    [0, 0.34, -0.34].forEach(function (dy, i) {
      var p = cyl(g, 0.11, 0.11, len, 0, dy, 0, i === 1 ? hotter : hot, 14);
      p.rotation.z = Math.PI / 2;
    });
    for (var i = 0; i < 5; i++) {
      cyl(g, 0.09, 0.09, 0.9, -len / 2 + 0.5 + i * (len - 1) / 4, 0, 0, hot, 12);
    }
    parent.add(g);
    return g;
  }
  function uvScribbles(parent, x, y, z) {
    var g = new THREE.Group();
    g.position.set(x, y, z);
    var m = new THREE.MeshBasicMaterial({ color: 0xe04dff });
    for (var i = 0; i < 7; i++) {
      var s = box(g, 0.5 + Math.random() * 0.9, 0.045, 0.02,
        (Math.random() - 0.5) * 1.6, (Math.random() - 0.5) * 1.1, 0, m);
      s.rotation.z = (Math.random() - 0.5) * 0.5;
    }
    parent.add(g);
    return g;
  }

  function buildAirlock(group, room) {
    buildShell(group, room);
    buildDoor(group, 0.2, -4.9, 0, room.accent);
    /* fuse matrix panel */
    box(group, 1.5, 1.9, 0.24, -3.4, 1.95, -4.78, mat(0x2c384c, { metal: 0.6, rough: 0.45 }));
    for (var i = 0; i < 4; i++) for (var j = 0; j < 4; j++) {
      glowStrip(group, 0.2, -3.85 + i * 0.3, 1.45 + j * 0.32, -4.64, (i + j) % 3 ? 0x3d7bd6 : 0xffd34d);
    }
    /* crew locker */
    box(group, 1.3, 2.5, 0.55, 3.6, 1.25, -4.65, mat(0x33507a, { metal: 0.55, rough: 0.5 }));
    box(group, 1.05, 2.2, 0.08, 3.6, 1.3, -4.35, mat(0x243a5c, { metal: 0.5, rough: 0.5 }));
    glowStrip(group, 0.08, 4.02, 1.3, -4.29, 0xffd34d);
    /* crates + suit rack */
    box(group, 1.15, 1.0, 1.0, -5.0, 0.5, -3.6, mat(0x4a5a44, { rough: 0.8, metal: 0.15 }));
    box(group, 0.95, 0.8, 0.9, -4.0, 0.4, -4.0, mat(0x5a6a52, { rough: 0.8, metal: 0.15 }));
    box(group, 1.0, 0.75, 0.9, 5.4, 0.38, -3.5, mat(0x4a5a44, { rough: 0.8, metal: 0.15 }));
    var suit = cyl(group, 0.34, 0.42, 1.7, 5.5, 1.35, -4.55, mat(0xe8b91c, { rough: 0.7, metal: 0.1 }), 16);
    suit.scale.z = 0.7;
    var helmet = new THREE.Mesh(new THREE.SphereGeometry(0.3, 20, 14),
      mat(0xbfe8ff, { transparent: true, opacity: 0.5, rough: 0.15 }));
    helmet.position.set(5.5, 2.45, -4.55);
    group.add(helmet);
    /* porthole on left wall */
    var port = cyl(group, 0.95, 0.95, 0.14, -6.6, 2.7, -2.2, mat(0x5a6a80, { metal: 0.75, rough: 0.35 }), 32);
    port.rotation.z = Math.PI / 2;
    var sea = new THREE.Mesh(new THREE.CircleGeometry(0.86, 36),
      new THREE.MeshBasicMaterial({ map: AV.Tex.porthole() }));
    sea.position.set(-6.5, 2.7, -2.2);
    sea.rotation.y = Math.PI / 2;
    group.add(sea);
    buildConsole(group, -1.2, -4.35, 'AIRLOCK LOG', ['PRESSURE 101.2 kPa', 'O2 20.9 %', 'DEPTH 4000 m', 'CREW 1 / 6'], '#3d7bd6');
    buildConsole(group, 1.6, -4.35, 'WORKBENCH', ['FABRICATOR READY', 'RECIPES 8 LOADED', ''], '#7ee08a');
    /* UV layer: locker code + scribbles */
    codePlateMesh(uvGroup, 'P2', 'uv', 2.3, 1.15, 3.55, 3.35, -4.9);
    uvScribbles(uvGroup, -3.4, 3.3, -4.9);
    uvScribbles(uvGroup, 0.2, 3.6, -4.9);
  }

  function buildReactor(group, room) {
    buildShell(group, room);
    buildDoor(group, -6.55, -1.5, Math.PI / 2, room.accent);
    buildDoor(group, 6.55, -1.5, -Math.PI / 2, room.accent);
    /* reactor core */
    var coreBase = cyl(group, 1.05, 1.3, 0.7, 0.9, 0.35, -4.1, mat(0x39465c, { metal: 0.65, rough: 0.4 }));
    coreBase.position.z = -4.0;
    anim.core = cyl(group, 0.62, 0.62, 2.5, 0.9, 1.95, -4.0,
      mat(0xff9a2b, { emissive: 0xff7a00, emissiveIntensity: 1.15, rough: 0.3 }));
    cyl(group, 0.85, 0.85, 2.7, 0.9, 1.95, -4.0,
      mat(0xffd9a0, { transparent: true, opacity: 0.18, rough: 0.1 }));
    cyl(group, 1.0, 0.8, 0.5, 0.9, 3.45, -4.0, mat(0x39465c, { metal: 0.65, rough: 0.4 }));
    for (var i = 0; i < 6; i++) {
      var a = i * Math.PI / 3;
      cyl(group, 0.07, 0.07, 2.6, 0.9 + Math.cos(a) * 0.95, 1.95, -4.0 + Math.sin(a) * 0.95,
        mat(0x8a97a8, { metal: 0.8, rough: 0.35 }), 10);
    }
    /* coolant manifold with valve wheels */
    box(group, 1.9, 2.1, 0.5, -3.8, 1.55, -4.65, mat(0x4a3a28, { metal: 0.55, rough: 0.5 }));
    [-4.35, -3.8, -3.25].forEach(function (x, i) {
      var wheel = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.05, 10, 24),
        mat(0xd94f3d, { metal: 0.5, rough: 0.45 }));
      wheel.position.set(x, 1.95, -4.32);
      group.add(wheel);
      cyl(group, 0.06, 0.06, 0.3, x, 1.95, -4.45, mat(0x8a97a8, { metal: 0.8, rough: 0.35 }), 10)
        .rotation.x = Math.PI / 2;
      glowStrip(group, 0.34, x, 1.38, -4.38, [0x4db8e0, 0xffd34d, 0x7ee08a][i]);
    });
    /* wall safe */
    box(group, 1.15, 1.15, 0.5, 3.9, 2.2, -4.7, mat(0x2c384c, { metal: 0.7, rough: 0.35 }));
    var dial = cyl(group, 0.3, 0.3, 0.14, 3.9, 2.2, -4.4, mat(0xc8ccd4, { metal: 0.85, rough: 0.25 }), 28);
    dial.rotation.x = Math.PI / 2;
    glowStrip(group, 0.7, 3.9, 2.62, -4.44, 0xe09a2b);
    /* steam vent column (hidden once coolant balanced) */
    var steamMat = mat(0xdfeaff, { transparent: true, opacity: 0.28, rough: 1, metal: 0 });
    for (var s = 0; s < 6; s++) {
      var puff = new THREE.Mesh(new THREE.SphereGeometry(0.34 + s * 0.07, 14, 10), steamMat);
      puff.position.set(-5.35 + Math.sin(s * 2.1) * 0.16, 0.8 + s * 0.52, -3.35);
      group.add(puff);
      anim.steam.push(puff);
    }
    cyl(group, 0.16, 0.2, 0.9, -5.35, 0.45, -3.35, mat(0x8a97a8, { metal: 0.8, rough: 0.35 }), 14);
    buildConsole(group, -1.0, -4.35, 'REACTOR LOG', ['CORE 612 C', 'LOOP UNBALANCED', 'BIOFILM DETECTED', 'SAFE: CHIEF ONLY'], '#e09a2b');
    buildConsole(group, 2.4, -4.35, 'WORKBENCH', ['FABRICATOR READY', 'RECIPES 8 LOADED', ''], '#7ee08a');
    /* charging rack + canister silhouette */
    box(group, 0.9, 1.5, 0.5, 5.4, 0.95, -4.2, mat(0x2c384c, { metal: 0.6, rough: 0.45 }));
    glowStrip(group, 0.6, 5.4, 1.45, -3.93, 0x7ee08a);
    cyl(group, 0.26, 0.26, 0.95, -2.1, 0.55, -3.9, mat(0x4db8e0, { metal: 0.5, rough: 0.4, emissive: 0x1a4a66, emissiveIntensity: 0.7 }), 18);
    /* thermal layer: hot pipes + safe code plate */
    thermalPipes(thermalGroup, -1.6, 3.35, -4.86, 7.5);
    thermalPipes(thermalGroup, 3.9, 1.15, -4.86, 2.2);
    codePlateMesh(thermalGroup, 'P4', 'thermal', 1.9, 0.95, 3.9, 3.35, -4.9);
    uvScribbles(uvGroup, -3.8, 3.2, -4.9);
  }

  function buildBio(group, room) {
    buildShell(group, room);
    buildDoor(group, -6.55, -1.5, Math.PI / 2, room.accent);
    buildDoor(group, 6.55, -1.5, -Math.PI / 2, room.accent);
    /* specimen tanks */
    buildTank(group, -5.5, -4.15, 0x1fae9c, 0.52, 1.9);
    var t3 = buildTank(group, 0.4, -4.2, 0x2bd9c7, 0.62, 2.2);
    buildTank(group, 5.5, -4.15, 0x1f7aae, 0.52, 1.9);
    anim.specimen = new THREE.Mesh(new THREE.SphereGeometry(0.34, 18, 14),
      mat(0x0d4a42, { emissive: 0x1fae9c, emissiveIntensity: 0.8, rough: 0.4 }));
    anim.specimen.position.set(0.4, 1.7, -4.2);
    anim.specimen.scale.set(1.25, 0.8, 0.8);
    group.add(anim.specimen);
    var eye = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0xffe97a }));
    eye.position.set(0.62, 1.82, -3.92);
    group.add(eye);
    /* flooded deck (drained by P8) */
    anim.flood = plane(group, 9.5, 4.6, 0.6, 0.045, -2.6,
      mat(0x1f8aae, { transparent: true, opacity: 0.5, emissive: 0x0d4a66, emissiveIntensity: 0.7, rough: 0.15 }));
    anim.flood.rotation.x = -Math.PI / 2;
    /* mixing bench + foam synthesizer */
    buildConsole(group, -3.9, -4.3, 'MIXING BENCH', ['ALPHA / BETA / GAMMA', 'RESERVOIRS FULL', 'pH TARGET 7.1'], '#1fae9c');
    buildConsole(group, -2.2, -4.3, 'WORKBENCH', ['FABRICATOR READY', 'RECIPES 8 LOADED', ''], '#7ee08a');
    box(group, 1.1, 2.0, 0.6, -5.5, 1.35, -3.0, mat(0x274a44, { metal: 0.55, rough: 0.5 }));
    glowStrip(group, 0.8, -5.5, 2.1, -2.68, 0xe08ad0);
    /* drain manifold */
    box(group, 1.5, 1.9, 0.45, -1.4, 1.5, -4.68, mat(0x274a44, { metal: 0.55, rough: 0.5 }));
    [-1.75, -1.4, -1.05].forEach(function (x) {
      var wheel = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.045, 10, 22),
        mat(0x1fae9c, { metal: 0.5, rough: 0.45 }));
      wheel.position.set(x, 1.85, -4.4);
      group.add(wheel);
    });
    /* cold box + keycard cabinet */
    box(group, 1.25, 1.7, 0.7, 2.2, 1.05, -4.5, mat(0x9fc4d8, { metal: 0.4, rough: 0.4, emissive: 0x1a3a4a, emissiveIntensity: 0.6 }));
    glowStrip(group, 0.9, 2.2, 1.72, -4.13, 0x7ad4ff);
    box(group, 1.15, 1.5, 0.45, 4.1, 2.0, -4.7, mat(0x2c4a5c, { metal: 0.6, rough: 0.45 }));
    glowStrip(group, 0.7, 4.1, 2.45, -4.46, 0x3d7bd6);
    /* reagent shelf */
    box(group, 1.7, 0.09, 0.5, 3.55, 1.02, -4.45, mat(0x39465c, { metal: 0.6, rough: 0.45 }));
    [0xe08ad0, 0x8ab6e0, 0x8ae0b0].forEach(function (c, i) {
      cyl(group, 0.13, 0.16, 0.52, 3.05 + i * 0.5, 1.33, -4.45,
        mat(c, { emissive: c, emissiveIntensity: 0.45, transparent: true, opacity: 0.9, rough: 0.3 }), 14);
    });
    buildConsole(group, 5.5, -3.1, 'BIO LOG', ['TANK 3: RESPONSIVE', 'DECK FLOODED', 'GAMMA IN COLD BOX', ''], '#1fae9c');
    /* visor layers: UV codes above tank + cold box, thermal capacitor code */
    codePlateMesh(uvGroup, 'P12', 'uv', 2.3, 1.15, 0.4, 3.85, -4.9);
    codePlateMesh(uvGroup, 'P9', 'uv', 1.5, 0.75, 2.2, 2.55, -4.9);
    uvScribbles(uvGroup, -3.9, 3.2, -4.9);
    thermalPipes(thermalGroup, -2.6, 3.4, -4.86, 5.5);
    codePlateMesh(thermalGroup, 'P7', 'thermal', 2.1, 1.05, 4.1, 3.55, -4.9);
  }

  function buildGantry(group, room) {
    buildShell(group, room);
    buildDoor(group, -6.55, -1.5, Math.PI / 2, room.accent);
    /* escape pod */
    var pod = new THREE.Group();
    pod.position.set(1.7, 0, -3.9);
    var hullMat = mat(0xd8dee8, { metal: 0.55, rough: 0.35 });
    cyl(pod, 0.95, 1.15, 2.6, 0, 1.85, 0, hullMat, 28);
    var nose = new THREE.Mesh(new THREE.SphereGeometry(0.95, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2), hullMat);
    nose.position.y = 3.15;
    pod.add(nose);
    cyl(pod, 1.2, 0.85, 0.7, 0, 0.35, 0, mat(0x8a3a2b, { metal: 0.6, rough: 0.45 }), 28);
    var win = cyl(pod, 0.42, 0.42, 0.12, 0, 2.55, 0.92,
      mat(0x1d5f7a, { emissive: 0x2b8ab0, emissiveIntensity: 1.0, rough: 0.15 }), 24);
    win.rotation.x = Math.PI / 2 - 0.25;
    var stripe = cyl(pod, 1.02, 1.06, 0.34, 0, 1.55, 0, mat(0xe03a2b, { metal: 0.4, rough: 0.45 }), 28);
    stripe.scale.z = 1.0;
    [-1, 1].forEach(function (s) {
      var fin = box(pod, 0.12, 1.1, 0.7, s * 1.25, 0.75, 0, mat(0xe03a2b, { metal: 0.45, rough: 0.45 }));
      fin.rotation.z = s * -0.22;
    });
    anim.podLight = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10),
      new THREE.MeshBasicMaterial({ color: 0xffb04d }));
    anim.podLight.position.set(0, 4.18, 0);
    pod.add(anim.podLight);
    group.add(pod);
    /* launch rails + hazard apron */
    [-0.8, 0.8].forEach(function (dx) {
      box(group, 0.22, 0.16, 5.4, 1.7 + dx, 0.08, -1.4, mat(0x8a97a8, { metal: 0.8, rough: 0.35 }));
    });
    var apron = plane(group, 4.6, 1.1, 1.7, 0.03, -1.15,
      new THREE.MeshBasicMaterial({ map: AV.Tex.hazard() }));
    apron.rotation.x = -Math.PI / 2;
    /* locker, launch bus, equalizer, seal console */
    box(group, 1.3, 2.5, 0.55, -4.2, 1.25, -4.65, mat(0x6a2b24, { metal: 0.55, rough: 0.5 }));
    glowStrip(group, 0.08, -3.78, 1.3, -4.36, 0xffd34d);
    box(group, 1.5, 1.9, 0.28, -2.2, 1.8, -4.72, mat(0x3a2c2c, { metal: 0.6, rough: 0.45 }));
    for (var i = 0; i < 5; i++) for (var j = 0; j < 5; j++) {
      glowStrip(group, 0.16, -2.68 + i * 0.24, 1.28 + j * 0.27, -4.56, (i * j) % 4 ? 0xe03a2b : 0xffd34d);
    }
    /* vent beside launch bus */
    for (var v = 0; v < 5; v++) {
      box(group, 0.7, 0.09, 0.08, -1.15, 1.15 + v * 0.3, -4.8, mat(0x8a5a3a, { emissive: 0x662200, emissiveIntensity: 0.8, metal: 0.5, rough: 0.5 }));
    }
    box(group, 1.6, 2.0, 0.5, 4.4, 1.5, -4.65, mat(0x4a3230, { metal: 0.55, rough: 0.5 }));
    [4.0, 4.4, 4.8].forEach(function (x) {
      var wheel = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.045, 10, 22),
        mat(0xe03a2b, { metal: 0.5, rough: 0.45 }));
      wheel.position.set(x, 1.85, -4.36);
      group.add(wheel);
    });
    buildConsole(group, 0.1, -4.3, 'LAUNCH CONTROL', ['POD: STANDBY', 'BUS: UNARMED', 'WINDOW: PENDING', ''], '#e03a2b');
    buildConsole(group, 3.3, -4.3, 'GANTRY LOG', ['HATCH CODE: LAST LOG', 'SEAL: PROTOCOL 9', ''], '#e03a2b');
    buildConsole(group, -3.2, -4.3, 'WORKBENCH', ['FABRICATOR READY', 'RECIPES 8 LOADED', ''], '#7ee08a');
    box(group, 1.1, 1.8, 0.55, -5.6, 1.2, -3.6, mat(0x2c2233, { metal: 0.6, rough: 0.45, emissive: 0x2a0a3d, emissiveIntensity: 0.7 }));
    glowStrip(group, 0.7, -5.6, 1.85, -3.3, 0xc89aff);
    /* docking sonar dish */
    var dish = new THREE.Mesh(new THREE.SphereGeometry(0.75, 24, 12, 0, Math.PI * 2, 0, Math.PI / 3),
      mat(0xaebdd2, { metal: 0.7, rough: 0.35, side: THREE.DoubleSide }));
    dish.position.set(5.6, 2.5, -3.9);
    dish.rotation.x = Math.PI * 0.78;
    group.add(dish);
    cyl(group, 0.09, 0.13, 1.9, 5.6, 0.95, -4.1, mat(0x5a6a80, { metal: 0.7, rough: 0.4 }), 12);
    /* alarm beacons */
    [-4.5, 4.5].forEach(function (x) {
      var beacon = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10),
        new THREE.MeshBasicMaterial({ color: 0x661111 }));
      beacon.position.set(x, 4.35, -4.8);
      group.add(beacon);
      anim.alarmLights.push(beacon);
    });
    /* visor layers */
    codePlateMesh(thermalGroup, 'P15', 'thermal', 1.9, 0.95, 1.7, 3.9, -4.9);
    thermalPipes(thermalGroup, 4.4, 3.3, -4.86, 3.4);
    uvScribbles(uvGroup, -4.2, 3.3, -4.9);
    uvScribbles(uvGroup, 1.7, 0.9, -4.9);
  }

  function buildDust() {
    var count = 260;
    var geo = new THREE.BufferGeometry();
    var pos = new Float32Array(count * 3);
    for (var i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 12;
      pos[i * 3 + 1] = Math.random() * 4.6 + 0.2;
      pos[i * 3 + 2] = -4.6 + Math.random() * 8.4;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    anim.dust = new THREE.Points(geo, new THREE.PointsMaterial({
      color: 0xaac8e8, size: 0.035, transparent: true, opacity: 0.55
    }));
    scene.add(anim.dust);
  }

  function createHotspotEls(layer) {
    Object.keys(HOTSPOTS).forEach(function (roomId) {
      HOTSPOTS[roomId].forEach(function (h) {
        var el = document.createElement('button');
        el.className = 'hotspot';
        el.setAttribute('data-hotspot', h.id);
        el.innerHTML = '<span class="hotspot-dot"></span><span class="hotspot-label">' + h.label + '</span>';
        el.addEventListener('click', function (ev) {
          ev.stopPropagation();
          if (onHotspot) onHotspot(h.id);
        });
        layer.appendChild(el);
        hotspots[roomId + '|' + h.id] = {
          id: h.id, room: roomId, label: h.label,
          pos: new THREE.Vector3(h.pos[0], h.pos[1], h.pos[2]),
          el: el, visible: true, state: ''
        };
      });
    });
  }

  var tmpV = null;
  function projectHotspots() {
    if (!camera || !renderer) return;
    var w = renderer.domElement.clientWidth, hgt = renderer.domElement.clientHeight;
    Object.keys(hotspots).forEach(function (key) {
      var hs = hotspots[key];
      if (hs.room !== currentRoom || !hs.visible) {
        hs.el.style.display = 'none';
        return;
      }
      tmpV.copy(hs.pos).project(camera);
      if (tmpV.z > 1 || tmpV.x < -1.05 || tmpV.x > 1.05 || tmpV.y < -1.05 || tmpV.y > 1.05) {
        hs.el.style.display = 'none';
        return;
      }
      hs.el.style.display = 'flex';
      hs.el.style.left = ((tmpV.x * 0.5 + 0.5) * w) + 'px';
      hs.el.style.top = ((-tmpV.y * 0.5 + 0.5) * hgt) + 'px';
    });
  }

  function animate() {
    requestAnimationFrame(animate);
    var t = (performance.now() - clockStart) / 1000;
    if (cinematic) {
      targetYaw = Math.sin(t * 0.16) * 0.34;
      targetPitch = Math.sin(t * 0.11) * 0.07;
    }
    yaw += (targetYaw - yaw) * 0.06;
    pitch += (targetPitch - pitch) * 0.06;
    if (camera) {
      camera.position.set(Math.sin(yaw) * 0.7, 2.05 + pitch * 0.6, 4.9);
      camera.lookAt(Math.sin(yaw) * 6.5, 1.95 + pitch * 4.2, -5);
    }
    anim.fans.forEach(function (f) { f.rotation.z = t * 2.4; });
    if (anim.core) anim.core.material.emissiveIntensity = 1.05 + Math.sin(t * 2.6) * 0.3;
    anim.steam.forEach(function (p, i) {
      if (!p.visible) return;
      p.position.y = 0.8 + ((t * 0.55 + i * 0.52) % 3.1);
      p.material.opacity = 0.3;
      var s = 0.8 + Math.sin(t * 2 + i) * 0.16;
      p.scale.set(s, s, s);
    });
    if (anim.specimen) {
      anim.specimen.position.y = 1.7 + Math.sin(t * 1.3) * 0.22;
      anim.specimen.rotation.y = Math.sin(t * 0.7) * 0.5;
    }
    if (anim.flood && anim.flood.visible) {
      anim.flood.material.opacity = 0.44 + Math.sin(t * 1.8) * 0.08;
    }
    var alarmPulse = alarmOn ? (Math.sin(t * 6) > 0 ? 0xff2222 : 0x661111) : 0x661111;
    anim.alarmLights.forEach(function (b) { b.material.color.setHex(alarmPulse); });
    if (anim.dust) anim.dust.rotation.y = Math.sin(t * 0.05) * 0.02;
    if (renderer && scene && camera) renderer.render(scene, camera);
    projectHotspots();
  }

  function init(container, hotspotLayer, opts) {
    opts = opts || {};
    onHotspot = opts.onHotspot || null;
    if (typeof THREE === 'undefined') {
      if (opts.onFail) opts.onFail('Three.js failed to load.');
      return false;
    }
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch (e) {
      if (opts.onFail) opts.onFail('WebGL is not available in this browser.');
      return false;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    container.appendChild(renderer.domElement);
    renderer.domElement.id = 'glCanvas';

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060b13);
    scene.fog = new THREE.Fog(0x0a1420, 14, 34);
    camera = new THREE.PerspectiveCamera(62, 1, 0.1, 80);
    tmpV = new THREE.Vector3();

    hemi = new THREE.HemisphereLight(0xcfe4ff, 0x33404f, 0.95);
    scene.add(hemi);
    keyLight = new THREE.DirectionalLight(0xffffff, 0.85);
    keyLight.position.set(4, 7, 6);
    scene.add(keyLight);
    accentLight = new THREE.PointLight(0x3d7bd6, 1.15, 22);
    accentLight.position.set(0, 4.2, -1.5);
    scene.add(accentLight);
    var fill = new THREE.PointLight(0xbfd8ff, 0.55, 18);
    fill.position.set(0, 2.4, 4.2);
    scene.add(fill);

    uvGroup = new THREE.Group();
    thermalGroup = new THREE.Group();
    normalGroup = new THREE.Group();
    uvGroup.visible = false;
    thermalGroup.visible = false;

    var builders = { airlock: buildAirlock, reactor: buildReactor, bio: buildBio, gantry: buildGantry };
    AV.Data.ROOMS.forEach(function (room) {
      var g = new THREE.Group();
      var uvBefore = uvGroup.children.length;
      var thBefore = thermalGroup.children.length;
      builders[room.id](g, room);
      uvGroup.children.slice(uvBefore).forEach(function (c) { c.userData.room = room.id; });
      thermalGroup.children.slice(thBefore).forEach(function (c) { c.userData.room = room.id; });
      g.visible = room.id === currentRoom;
      scene.add(g);
      roomGroups[room.id] = g;
    });
    scene.add(uvGroup);
    scene.add(thermalGroup);
    scene.add(normalGroup);
    buildDust();
    createHotspotEls(hotspotLayer);

    function resize() {
      var w = container.clientWidth || window.innerWidth;
      var h = container.clientHeight || window.innerHeight;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.fov = camera.aspect < 1.25 ? 76 : 62;
      camera.updateProjectionMatrix();
    }
    window.addEventListener('resize', resize);
    resize();

    /* Drag to look around; a click without drag falls through to labels. */
    var dragging = false, lastX = 0, lastY = 0, moved = 0;
    var el = renderer.domElement;
    el.addEventListener('pointerdown', function (ev) {
      dragging = true; moved = 0; lastX = ev.clientX; lastY = ev.clientY;
    });
    window.addEventListener('pointermove', function (ev) {
      if (!dragging || cinematic) return;
      var dx = ev.clientX - lastX, dy = ev.clientY - lastY;
      lastX = ev.clientX; lastY = ev.clientY;
      moved += Math.abs(dx) + Math.abs(dy);
      targetYaw = Math.max(-0.62, Math.min(0.62, targetYaw - dx * 0.0022));
      targetPitch = Math.max(-0.3, Math.min(0.3, targetPitch - dy * 0.0016));
    });
    window.addEventListener('pointerup', function () { dragging = false; });

    animate();
    return true;
  }

  AV.Scene3D = {
    init: init,
    get scene() { return scene; },
    get hemi() { return hemi; },
    get keyLight() { return keyLight; },
    get uvGroup() { return uvGroup; },
    get thermalGroup() { return thermalGroup; },
    get normalGroup() { return normalGroup; },
    setRoom: function (roomId) {
      currentRoom = roomId;
      Object.keys(roomGroups).forEach(function (id) {
        roomGroups[id].visible = id === roomId;
      });
      var room = AV.Data.roomById(roomId);
      if (accentLight && room) accentLight.color.setHex(room.accent);
      [uvGroup, thermalGroup].forEach(function (grp) {
        if (!grp) return;
        grp.children.forEach(function (c) { c.visible = !c.userData.room || c.userData.room === roomId; });
      });
      targetYaw = 0; targetPitch = 0;
    },
    room: function () { return currentRoom; },
    setCinematic: function (on) { cinematic = !!on; },
    setAlarm: function (on) { alarmOn = !!on; },
    setCodes: function (codes) {
      Object.keys(codePlates).forEach(function (pid) {
        var entry = codePlates[pid];
        if (codes[pid]) {
          entry.mesh.material.map = AV.Tex.codePlate(codes[pid], entry.style);
          entry.mesh.material.needsUpdate = true;
        }
      });
    },
    setFlag: function (name, value) {
      if (name === 'drained' && anim.flood) anim.flood.visible = !value;
      if (name === 'steamCleared') anim.steam.forEach(function (p) { p.visible = !value; });
      if (name === 'podReady' && anim.podLight) {
        anim.podLight.material.color.setHex(value ? 0x7ee08a : 0xffb04d);
      }
    },
    setHotspot: function (roomId, id, visible, stateClass) {
      var hs = hotspots[roomId + '|' + id];
      if (!hs) return;
      hs.visible = visible !== false;
      hs.el.className = 'hotspot' + (stateClass ? ' ' + stateClass : '');
    },
    hotspotDefs: HOTSPOTS
  };
})();
