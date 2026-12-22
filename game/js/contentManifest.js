/* ABYSSAL VAULT - content manifest.
   Single source of truth for every countable piece of content in the game:
   rooms, puzzles, items, recipes, logs, modes, endings, hints, achievements.
   README numbers are counted from this file. */
(function () {
  'use strict';
  var AV = window.AV = window.AV || {};

  /* Deterministic code derivation: standard mode uses a fixed seed so the
     printed clues are stable; hardcore shuffles every code from a random seed.
     Clues (UV wall paint, thermal plates, crew logs) always render the live
     code, so a shuffled run stays solvable. */
  function hashSeed(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }
  function deriveCode(seed, puzzleId, len) {
    var h = hashSeed(seed + ':' + puzzleId);
    var out = '';
    for (var i = 0; i < len; i++) {
      h = Math.imul(h ^ (h >>> 13), 1103515245) + 12345;
      out += String(Math.abs(h >> 8) % 10);
    }
    return out;
  }

  var ROOMS = [
    { id: 'airlock', name: 'Airlock Antechamber', short: 'AIRLOCK', color: '#3d7bd6', accent: 0x3d7bd6,
      desc: 'Pressure-rated entry chamber. Emergency lighting, suit rack, and a locker somebody painted in fluorescent ink.' },
    { id: 'reactor', name: 'Reactor Control', short: 'REACTOR', color: '#e09a2b', accent: 0xe09a2b,
      desc: 'Amber-lit control gallery around the vault reactor. Steam, hot pipes, and a safe the chief engineer trusted too much.' },
    { id: 'bio', name: 'Bio-Sampling Bay', short: 'BIO BAY', color: '#1fae9c', accent: 0x1fae9c,
      desc: 'Teal specimen bay. Flooded deck plates, reagent shelves, and something in tank 3 that hums back at sonar.' },
    { id: 'gantry', name: 'Escape Pod Gantry', short: 'GANTRY', color: '#e03a2b', accent: 0xe03a2b,
      desc: 'Emergency-red launch gantry. One pod, one launch bus, and a hatch that only opens for people who did the homework.' }
  ];

  /* 16 puzzles, 6 engines. Canonical order = intended dependency chain. */
  var PUZZLES = [
    { id: 'P1', room: 'airlock', engine: 'circuit', title: 'Emergency Lighting Fuse Matrix',
      station: 'Fuse Matrix', requires: 'powered_fuse', requiresText: 'Insert a Powered Fuse (craft: Fuse Cell + Cable Spool)',
      reward: 'Reactor door powered',
      config: { size: 4, path: [[0, 1], [1, 1], [1, 2], [2, 2], [2, 3], [3, 3]] },
      hints: ['The matrix only needs one unbroken path from the left bus bar to the right bus bar.',
              'Click a tile to rotate it 90 degrees. Straight tiles and elbow tiles behave differently.',
              'Route: right, down, right, down, right. Ignore every tile off that path.'] },
    { id: 'P2', room: 'airlock', engine: 'tracking', title: 'UV Locker Keypad',
      station: 'Crew Locker', requires: null, requiresText: 'Read the fluorescent code with the UV visor',
      reward: 'Insulated Gloves',
      config: { codeLen: 4, clueVisor: 'uv', clueRoom: 'airlock' },
      hints: ['Somebody wrote on the airlock wall in ink your eyes cannot see. Your visor can.',
              'Switch to the UV visor (key 2) and look at the wall beside the locker.',
              'The four glowing digits on the wall are the locker code, left to right.'] },
    { id: 'P3', room: 'reactor', engine: 'valve', title: 'Coolant Loop Pressure Balance',
      station: 'Coolant Manifold', requires: 'valve_wheel', requiresText: 'Fit the Valve Wheel (grab it wearing Insulated Gloves)',
      reward: 'Steam cleared, Bio Bay door unsealed',
      config: { valves: ['Feed', 'Return', 'Bypass'],
                gauges: ['Loop Pressure', 'Core Delta', 'Vent Margin'],
                matrix: [[0.9, 0.4, -0.3], [0.5, -0.7, 0.6], [-0.4, 0.8, 0.5]],
                base: [18, 42, 30], targets: [[52, 66], [30, 44], [44, 58]] },
      hints: ['Every valve moves all three gauges. Small turns, then re-read the dials.',
              'Feed raises loop pressure most. Bypass mostly moves Core Delta.',
              'Aim for the middle of each green band, not the edge. The loop must hold, not spike.'] },
    { id: 'P4', room: 'reactor', engine: 'dial', title: 'Chief Engineer Safe',
      station: 'Wall Safe', requires: null, requiresText: 'Code is in the reactor crew log; thermal visor confirms the hot digits',
      reward: 'Keycard Red',
      config: { codeLen: 3, clueVisor: 'thermal', clueRoom: 'reactor' },
      hints: ['The chief wrote the safe code in her log and trusted the thermal plate to remember it.',
              'Read the reactor terminal log, or switch to Thermal (key 3) and look at the safe.',
              'Three digits, top ring first. The log entry spells them out in order.'] },
    { id: 'P5', room: 'bio', engine: 'chem', title: 'Specimen Preservative Mixing',
      station: 'Mixing Bench', requires: null, requiresText: 'Station reservoirs only - your carried reagents stay untouched',
      reward: 'Cold-box coolant released',
      config: { reagents: ['Alpha', 'Beta', 'Gamma'],
                outputs: ['pH', 'Temp C', 'Viscosity'],
                matrix: [[0.045, -0.06, 0.02], [0.32, 0.18, -0.42], [0.5, 0.9, -0.25]],
                base: [5.6, 6, 18], targets: [[6.8, 7.4], [16, 24], [52, 68]], units: ['', '', ' cP'] },
      hints: ['Beta is the strong base here: it pushes pH down fast. Alpha nudges it back up.',
              'Gamma cools the mix hard. Balance Beta heat against Gamma chill.',
              'Hit pH first, then fix temperature with Gamma, then viscosity with Beta.'] },
    { id: 'P6', room: 'reactor', engine: 'circuit', title: 'Reactor Core Bus Matrix',
      station: 'Core Bus Panel', requires: 'catalyst_serum', requiresText: 'Inject Catalyst Serum to dissolve biofilm on the contacts',
      reward: 'Full station power, gantry door energized',
      config: { size: 5, path: [[0, 2], [1, 2], [1, 1], [2, 1], [2, 2], [2, 3], [3, 3], [3, 2], [4, 2]] },
      hints: ['Biofilm first, wiring second. The serum is crafted, not found.',
              'The path snakes: it doubles back on itself once. Elbows do the doubling.',
              'Trace from the left bus: right, up, right, down twice, right, up, right.'] },
    { id: 'P7', room: 'bio', engine: 'tracking', title: 'Thermal Capacitor Cabinet',
      station: 'Keycard Cabinet', requires: null, requiresText: 'Hot capacitors behind the bio bay wall spell the code in Thermal',
      reward: 'Keycard Blue',
      config: { codeLen: 4, clueVisor: 'thermal', clueRoom: 'bio' },
      hints: ['The cabinet code is not written anywhere. It is heated into the wall.',
              'Thermal visor (key 3), bio bay, look at the capacitor bank.',
              'Four hot digits glow through the bulkhead. Type them in reading order.'] },
    { id: 'P8', room: 'bio', engine: 'valve', title: 'Irrigation Drain Balance',
      station: 'Drain Manifold', requires: null, requiresText: 'Drain the flooded deck to reach the sonar emitter',
      reward: 'Deck drained, Sonar Emitter reachable',
      config: { valves: ['Intake', 'Drain', 'Recycle'],
                gauges: ['Deck Level', 'Tank Pressure', 'Filter Load'],
                matrix: [[0.8, -0.9, 0.3], [0.6, 0.2, -0.5], [-0.3, 0.35, 0.45]],
                base: [44, 52, 12], targets: [[8, 22], [38, 52], [44, 58]] },
      hints: ['Deck Level must fall, but Tank Pressure must not. Drain alone starves the tank.',
              'Recycle feeds the filter and props up tank pressure while Drain does the work.',
              'High Drain, high Recycle, low Intake. Then trim in small steps.'] },
    { id: 'P9', room: 'bio', engine: 'dial', title: 'Reagent Cold-Box Dial',
      station: 'Cold Box', requires: 'P5', requiresText: 'Preservative mixed first (P5), code in the bio bay log',
      reward: 'Reagent Gamma',
      config: { codeLen: 3, clueVisor: 'uv', clueRoom: 'bio' },
      hints: ['The cold box only unlocks once its coolant circuit is fed. Mix the preservative first.',
              'A bio bay log records the dial code. UV paint on the box confirms it.',
              'Three digits from the log, top ring first.'] },
    { id: 'P10', room: 'bio', engine: 'sonar', title: 'Specimen Sonar Scan',
      station: 'Tank 3 Sonar', requires: 'sonar_array', requiresText: 'Craft the Sonar Array (Battery Pack + Sonar Emitter)',
      reward: 'Specimen echo reveals the gantry locker code pattern',
      config: { target: { freq: 62, amp: 55, phase: 130 } },
      hints: ['Match the ghost waveform, not the loudest one. All three sliders matter.',
              'Frequency sets the wiggle count, amplitude the height, phase the sideways shift.',
              'Get frequency close first, then amplitude, then nudge phase last.'] },
    { id: 'P11', room: 'bio', engine: 'chem', title: 'Neutralizing Foam Synthesis',
      station: 'Foam Synthesizer', requires: null, requiresText: 'Station reservoirs; foam clears the biohazard seal on the gantry corridor',
      reward: 'Biohazard seal dissolved',
      config: { reagents: ['Alpha', 'Beta', 'Gamma'],
                outputs: ['pH', 'Temp C', 'Foam Density'],
                matrix: [[-0.05, 0.07, 0.015], [0.22, 0.4, -0.3], [1.0, -0.35, 0.55]],
                base: [7.3, 4, 12], targets: [[6.2, 6.9], [20, 28], [58, 74]], units: ['', '', ' %'] },
      hints: ['This foam wants to be slightly acidic and warm. Alpha does both.',
              'Beta fights you on pH here. Use as little as the density allows.',
              'Alpha and Gamma carry the density. Beta is only a trim tab.'] },
    { id: 'P12', room: 'gantry', engine: 'tracking', title: 'Pod Locker Keypad',
      station: 'Pod Locker', requires: 'P10', requiresText: 'Code pattern comes from the Tank 3 sonar echo; UV paint in the bio bay holds the digits',
      reward: 'Oxygen Tank',
      config: { codeLen: 4, clueVisor: 'uv', clueRoom: 'bio' },
      hints: ['The sonar echo told you where to look. The digits themselves are painted in the bio bay.',
              'UV visor, bio bay, above Tank 3. Four fluorescent digits.',
              'Type the UV digits into the gantry locker keypad in order.'] },
    { id: 'P13', room: 'gantry', engine: 'circuit', title: 'Launch Bus Matrix',
      station: 'Launch Bus', requires: 'heat_shield', requiresText: 'Reach the panel behind the vent with a Heat Shield; fit the O2 Valve on the pod first',
      reward: 'Launch bus armed',
      config: { size: 5, path: [[0, 0], [1, 0], [1, 1], [1, 2], [2, 2], [2, 3], [2, 4], [3, 4], [3, 3], [3, 2], [3, 1], [4, 1]] },
      hints: ['The vent will cook your arm without the shield. Craft it from the tank shell and gloves.',
              'This path dives to the bottom row before climbing back. Follow the elbows.',
              'Right, down twice, right, down twice, right, up three times, right.'] },
    { id: 'P14', room: 'gantry', engine: 'valve', title: 'Pod Pressure Equalization',
      station: 'Equalizer Manifold', requires: 'coolant_charge', requiresText: 'Inject a Coolant Charge (Coolant Canister + Sample Vial)',
      reward: 'Pod pressure equalized',
      config: { valves: ['Hull', 'Pod', 'Vent'],
                gauges: ['Cabin kPa', 'Hull Delta', 'Seal Load'],
                matrix: [[0.7, 0.8, -0.6], [0.9, -0.5, 0.4], [-0.5, 0.6, 0.7]],
                base: [22, 48, 26], targets: [[78, 92], [34, 48], [46, 60]] },
      hints: ['Cabin pressure must climb near hull pressure without overloading the seal.',
              'Hull and Pod valves both raise cabin pressure; Vent bleeds seal load.',
              'Raise Hull and Pod together, then trim Seal Load with Vent.'] },
    { id: 'P15', room: 'gantry', engine: 'dial', title: 'Pod Hatch Combination',
      station: 'Pod Hatch', requires: null, requiresText: 'Final log entry holds the hatch code; thermal plate on the hatch confirms it',
      reward: 'Hatch open',
      config: { codeLen: 3, clueVisor: 'thermal', clueRoom: 'gantry' },
      hints: ['The last crew log is basically a goodbye note with a code in it.',
              'Thermal visor on the hatch shows three hot digits.',
              'Top ring first, exactly as the log lists them.'] },
    { id: 'P16', room: 'gantry', engine: 'sonar', title: 'Docking Sonar Alignment',
      station: 'Docking Sonar', requires: 'sonar_array', requiresText: 'Sonar Array must still be in your kit',
      reward: 'Launch window locked - pod ready',
      config: { target: { freq: 38, amp: 72, phase: 255 } },
      hints: ['The docking beacon is slower and stronger than the specimen echo.',
              'Low frequency, high amplitude. Phase is the fiddly one.',
              'Match the ghost, hold above 95 percent, and the window locks itself.'] }
  ];

  /* 24 items: 16 field pickups/salvage + 8 crafted. icon = [shape, color] drawn
     procedurally on canvas; no image files. */
  var ITEMS = [
    { id: 'prybar', name: 'Pry Bar', kind: 'pickup', room: 'airlock', icon: ['bar', '#c8ccd4'],
      desc: 'Titanium pry bar. Opens crates, argues with stuck panels, wins both arguments.' },
    { id: 'fuse_cell', name: 'Fuse Cell', kind: 'pickup', room: 'airlock', icon: ['cell', '#ffd34d'],
      desc: 'A charged fuse cell, still warm. Needs leads before it can power anything.' },
    { id: 'cable_spool', name: 'Cable Spool', kind: 'pickup', room: 'airlock', icon: ['coil', '#e07b39'],
      desc: 'Braided copper cable, 4 meters. The universal adapter of the deep sea.' },
    { id: 'insulated_gloves', name: 'Insulated Gloves', kind: 'pickup', room: 'airlock', icon: ['glove', '#e0b13c'],
      desc: 'Heat-rated gauntlets from the crew locker. Steam becomes a suggestion.' },
    { id: 'valve_wheel', name: 'Valve Wheel', kind: 'pickup', room: 'reactor', icon: ['wheel', '#d94f3d'],
      desc: 'A manifold valve wheel, removed by somebody who clearly left in a hurry.' },
    { id: 'coolant_canister', name: 'Coolant Canister', kind: 'pickup', room: 'reactor', icon: ['can', '#4db8e0'],
      desc: 'Pressurized coolant, frost on the seams. Decant it into something smaller to use it.' },
    { id: 'battery_pack', name: 'Battery Pack', kind: 'pickup', room: 'reactor', icon: ['battery', '#7ee08a'],
      desc: 'Charging-rack battery pack at 98 percent. The other 2 percent is optimism.' },
    { id: 'keycard_red', name: 'Keycard Red', kind: 'pickup', room: 'reactor', icon: ['card', '#e03a2b'],
      desc: 'Chief engineer keycard, red stripe. Half of the gantry door handshake.' },
    { id: 'sample_vial', name: 'Sample Vial', kind: 'pickup', room: 'bio', icon: ['vial', '#bfe8ff'],
      desc: 'Sterile sample vial with a pressure cap. Anything liquid becomes portable.' },
    { id: 'reagent_alpha', name: 'Reagent Alpha', kind: 'pickup', room: 'bio', icon: ['flask', '#e08ad0'],
      desc: 'Alpha reagent: acidic, warming, smells faintly of almonds and bad decisions.' },
    { id: 'reagent_beta', name: 'Reagent Beta', kind: 'pickup', room: 'bio', icon: ['flask', '#8ab6e0'],
      desc: 'Beta reagent: a strong base that neutralizes Alpha on contact.' },
    { id: 'reagent_gamma', name: 'Reagent Gamma', kind: 'pickup', room: 'bio', icon: ['flask', '#8ae0b0'],
      desc: 'Gamma reagent from the cold box. The catalyst everything else was waiting for.' },
    { id: 'sonar_emitter', name: 'Sonar Emitter', kind: 'pickup', room: 'bio', icon: ['sonar', '#4dd0e0'],
      desc: 'Handheld sonar emitter head. Needs a battery before it can sing.' },
    { id: 'keycard_blue', name: 'Keycard Blue', kind: 'pickup', room: 'bio', icon: ['card', '#3d7bd6'],
      desc: 'Bio bay keycard, blue stripe. The other half of the gantry handshake.' },
    { id: 'oxygen_tank', name: 'Oxygen Tank', kind: 'pickup', room: 'gantry', icon: ['tank', '#cfd8e3'],
      desc: 'Full O2 tank from the pod locker. Strip it for parts or breathe it: your call.' },
    { id: 'tank_shell', name: 'Tank Shell', kind: 'pickup', room: 'gantry', icon: ['shell', '#9fb2c8'],
      desc: 'Curved pressure shell left after stripping the O2 tank. A shield waiting to happen.' },
    { id: 'powered_fuse', name: 'Powered Fuse', kind: 'crafted', room: 'craft', icon: ['cell', '#ffe97a'],
      desc: 'Fuse cell wired with copper leads. Ready to wake the emergency lighting.' },
    { id: 'coolant_charge', name: 'Coolant Charge', kind: 'crafted', room: 'craft', icon: ['vial', '#7ad4ff'],
      desc: 'A measured coolant charge in a pressure vial. Pod equalizer food.' },
    { id: 'neutralizer', name: 'Neutralizer', kind: 'crafted', room: 'craft', icon: ['flask', '#d8c8ff'],
      desc: 'Alpha and Beta, neutralized into a stable carrier fluid.' },
    { id: 'catalyst_serum', name: 'Catalyst Serum', kind: 'crafted', room: 'craft', icon: ['flask', '#a8ffb0'],
      desc: 'Neutralizer plus Gamma. Dissolves reactor biofilm on contact.' },
    { id: 'sonar_array', name: 'Sonar Array', kind: 'crafted', room: 'craft', icon: ['sonar', '#7af2ff'],
      desc: 'Emitter head married to a battery pack. It pings, therefore it is.' },
    { id: 'master_keycard', name: 'Master Keycard', kind: 'crafted', room: 'craft', icon: ['card', '#c89aff'],
      desc: 'Red and blue keycards bonded back to back. The gantry door accepts no substitutes.' },
    { id: 'o2_valve', name: 'O2 Valve', kind: 'crafted', room: 'craft', icon: ['wheel', '#bfe8ff'],
      desc: 'Regulator valve stripped from the O2 tank. The pod breathing loop wants this.' },
    { id: 'heat_shield', name: 'Heat Shield', kind: 'crafted', room: 'craft', icon: ['shield', '#ffb04d'],
      desc: 'Tank shell lined with insulated gloves. Reach through vents like you mean it.' }
  ];

  /* 8 recipes: 6 combine, 1 disassembly (1 -> 2), 1 shield assembly. */
  var RECIPES = [
    { id: 'R1', name: 'Wire the Fuse', type: 'combine', inputs: ['fuse_cell', 'cable_spool'], outputs: ['powered_fuse'],
      desc: 'Fuse Cell + Cable Spool -> Powered Fuse' },
    { id: 'R2', name: 'Decant Coolant', type: 'combine', inputs: ['coolant_canister', 'sample_vial'], outputs: ['coolant_charge'],
      desc: 'Coolant Canister + Sample Vial -> Coolant Charge' },
    { id: 'R3', name: 'Neutralize Reagents', type: 'combine', inputs: ['reagent_alpha', 'reagent_beta'], outputs: ['neutralizer'],
      desc: 'Reagent Alpha + Reagent Beta -> Neutralizer' },
    { id: 'R4', name: 'Catalyze Serum', type: 'combine', inputs: ['neutralizer', 'reagent_gamma'], outputs: ['catalyst_serum'],
      desc: 'Neutralizer + Reagent Gamma -> Catalyst Serum' },
    { id: 'R5', name: 'Build Sonar Array', type: 'combine', inputs: ['battery_pack', 'sonar_emitter'], outputs: ['sonar_array'],
      desc: 'Battery Pack + Sonar Emitter -> Sonar Array' },
    { id: 'R6', name: 'Bond Keycards', type: 'combine', inputs: ['keycard_blue', 'keycard_red'], outputs: ['master_keycard'],
      desc: 'Keycard Blue + Keycard Red -> Master Keycard' },
    { id: 'R7', name: 'Strip O2 Tank', type: 'disassemble', inputs: ['oxygen_tank'], outputs: ['o2_valve', 'tank_shell'],
      desc: 'Oxygen Tank -> O2 Valve + Tank Shell' },
    { id: 'R8', name: 'Line the Shield', type: 'combine', inputs: ['tank_shell', 'insulated_gloves'], outputs: ['heat_shield'],
      desc: 'Tank Shell + Insulated Gloves -> Heat Shield' }
  ];

  /* 12 crew logs. {{P4}} style tokens are replaced with the live code. */
  var LOGS = [
    { id: 'L1', room: 'airlock', title: 'Shift Handover', time: 'Day 41 - 06:12', crew: 'M. OKAFOR / DIVE LEAD',
      body: 'Vault pressure holding at 4,000 meters. Emergency lighting fuse blew again - spare cell and cable are in the airlock crates. Wire a powered fuse and the matrix will take it from there.' },
    { id: 'L2', room: 'airlock', title: 'Locker Note', time: 'Day 41 - 07:40', crew: 'J. LINDQVIST / TECH',
      body: 'I painted the locker code on the wall in fluorescent ink so the new kid could find the gloves. Normal light shows nothing. UV visor shows everything. That is the whole trick of this station, honestly.' },
    { id: 'L3', room: 'airlock', title: 'Visor Calibration', time: 'Day 41 - 09:03', crew: 'M. OKAFOR / DIVE LEAD',
      body: 'Tri-spectrum visors calibrated: Normal for walking, UV for ink and biofilm, Thermal for pipes and hot plates. Half our codes are written in heat or light instead of numbers. Learn the visor or stay locked in.' },
    { id: 'L4', room: 'reactor', title: 'Safe Code', time: 'Day 42 - 02:17', crew: 'R. VASQUEZ / CHIEF ENGINEER',
      body: 'Moved the red keycard into my wall safe. Combination is {{P4}}, top ring first, same digits I burned into the thermal plate. If you are reading this because I am gone: take it, and do not apologize to the reactor.' },
    { id: 'L5', room: 'reactor', title: 'Steam Leak', time: 'Day 42 - 03:55', crew: 'R. VASQUEZ / CHIEF ENGINEER',
      body: 'Coolant loop is venting steam across the manifold and somebody took the valve wheel off. Gloves on, wheel on, balance Feed, Return and Bypass until all three gauges sit in the green. Then the bio bay door will unseal.' },
    { id: 'L6', room: 'reactor', title: 'Biofilm', time: 'Day 42 - 05:31', crew: 'T. NGUYEN / SYSTEMS',
      body: 'Biofilm is growing over the core bus contacts. Nothing electrical works until it dissolves. Bio bay recipe: neutralize Alpha with Beta, catalyze with Gamma, inject the serum. Then re-route the bus matrix.' },
    { id: 'L7', room: 'bio', title: 'Cold Box', time: 'Day 42 - 08:14', crew: 'S. HADDAD / BIOLOGIST',
      body: 'Gamma reagent is locked in the cold box, dial code {{P9}}. The box will not open until the preservative mix is right - pH near neutral, warm, thick. Mixing bench reservoirs are labeled. Do not use your carried reagents for the bench.' },
    { id: 'L8', room: 'bio', title: 'Tank 3', time: 'Day 42 - 11:47', crew: 'S. HADDAD / BIOLOGIST',
      body: 'The specimen in Tank 3 answers sonar. Match its echo exactly and it pulses back a pattern - the same pattern I painted in UV above the tank. That pattern is the pod locker code. Science is just eavesdropping with extra steps.' },
    { id: 'L9', room: 'bio', title: 'Flooded Deck', time: 'Day 42 - 13:20', crew: 'J. LINDQVIST / TECH',
      body: 'Irrigation line burst and flooded the deck over the sonar emitter. Drain manifold: high Drain, high Recycle, low Intake. Watch tank pressure or the whole bay sulks. Blue keycard is in the thermal cabinet, by the way.' },
    { id: 'L10', room: 'gantry', title: 'Pod Checklist', time: 'Day 42 - 16:02', crew: 'M. OKAFOR / DIVE LEAD',
      body: 'Pod launch order, no shortcuts: strip the O2 tank, fit the valve, shield your arm for the launch bus, inject coolant and equalize pressure, hatch code, docking sonar. Skip a step and the pod skips you.' },
    { id: 'L11', room: 'gantry', title: 'The Seal', time: 'Day 42 - 17:38', crew: 'R. VASQUEZ / CHIEF ENGINEER',
      body: 'If the vault is compromised, protocol says seal it from inside and let the deep keep our mistakes. There is a seal console by the pod. Only someone who read every log would even know. I hope nobody has to.' },
    { id: 'L12', room: 'gantry', title: 'Last Entry', time: 'Day 42 - 18:59', crew: 'M. OKAFOR / DIVE LEAD',
      body: 'Hatch combination is {{P15}}. Thermal plate on the hatch shows the same digits if the log terminal dies. Whoever reads this: the pod seats one, the surface is 4,000 meters up, and we are rooting for you. Go.' }
  ];

  var MODES = [
    { id: 'standard', name: 'Standard', minutes: 25, shuffle: false,
      desc: '25-minute oxygen timer. Fixed codes, full story.' },
    { id: 'explore', name: 'Free Explore', minutes: 0, shuffle: false,
      desc: 'No timer. Wander, read every log, solve at your pace.' },
    { id: 'hardcore', name: 'Hardcore Speedrun', minutes: 15, shuffle: true,
      desc: '15 minutes and every code shuffled by seed. Clues always show the live code.' }
  ];

  var ENDINGS = [
    { id: 's_rank', name: 'RANK S - Textbook Escape', rank: 'S',
      desc: 'Fast, clean, barely a hint touched. The surface crew will frame this telemetry.' },
    { id: 'standard', name: 'Escape', rank: 'A',
      desc: 'The pod breaks the surface at dawn. You are alive, and that was the whole assignment.' },
    { id: 'hidden', name: 'The Seal', rank: '???',
      desc: 'You read every log, learned what the vault was hiding, and sealed it from inside. The deep keeps its secret. So do you.' },
    { id: 'failure', name: 'Oxygen Depleted', rank: 'F',
      desc: 'The visor dims to a single amber dot, then nothing. The vault keeps another keeper.' }
  ];

  var ACHIEVEMENTS = [
    { id: 'spectrum', name: 'Full Spectrum', desc: 'Use all three visor modes' },
    { id: 'first_circuit', name: 'Let There Be Light', desc: 'Solve the emergency lighting matrix' },
    { id: 'plumber', name: 'Pressure Whisperer', desc: 'Balance any valve manifold' },
    { id: 'safecracker', name: 'Safecracker', desc: 'Open any combination dial' },
    { id: 'tracker', name: 'Code Hunter', desc: 'Enter a code found in another spectrum' },
    { id: 'sonar_song', name: 'Echo Location', desc: 'Match a sonar waveform' },
    { id: 'alchemist', name: 'Bench Alchemist', desc: 'Mix a station formula to spec' },
    { id: 'crafter', name: 'Field Engineer', desc: 'Craft your first item' },
    { id: 'salvage', name: 'Salvage Rights', desc: 'Disassemble the oxygen tank' },
    { id: 'archivist', name: 'Archivist', desc: 'Read 6 crew logs' },
    { id: 'truth', name: 'The Whole Truth', desc: 'Read all 12 crew logs' },
    { id: 'no_hint', name: 'Unaided', desc: 'Solve a puzzle without opening its hints' },
    { id: 'collector', name: 'Full Kit', desc: 'Hold 10 different items over one run' },
    { id: 'pod_ready', name: 'Bus Armed', desc: 'Arm the launch bus matrix' },
    { id: 'escape', name: 'Surface', desc: 'Escape the vault' },
    { id: 's_rank', name: 'Textbook', desc: 'Earn the RANK S ending' },
    { id: 'hidden', name: 'Keeper of Secrets', desc: 'Find the hidden ending' },
    { id: 'speedrun', name: 'Against the Deep', desc: 'Finish Hardcore Speedrun' }
  ];

  /* Canonical objective chain shown in the HUD. */
  var OBJECTIVES = [
    { puzzle: 'P1', text: 'Restore emergency lighting (craft a Powered Fuse, solve the fuse matrix)' },
    { puzzle: 'P2', text: 'Open the crew locker - UV visor reveals the code' },
    { puzzle: 'P3', text: 'Balance the coolant loop in Reactor Control' },
    { puzzle: 'P4', text: 'Open the chief engineer safe for Keycard Red' },
    { puzzle: 'P5', text: 'Mix specimen preservative in the Bio Bay' },
    { puzzle: 'P7', text: 'Thermal-scan the capacitor cabinet for Keycard Blue' },
    { puzzle: 'P8', text: 'Drain the flooded bio bay deck' },
    { puzzle: 'P9', text: 'Open the cold box for Reagent Gamma' },
    { puzzle: 'P10', text: 'Sonar-scan Tank 3 (craft the Sonar Array)' },
    { puzzle: 'P11', text: 'Synthesize neutralizing foam' },
    { puzzle: 'P6', text: 'Inject Catalyst Serum and re-route the core bus' },
    { puzzle: 'P12', text: 'Bond the keycards, enter the gantry, open the pod locker' },
    { puzzle: 'P13', text: 'Strip the O2 tank, shield up, arm the launch bus' },
    { puzzle: 'P14', text: 'Equalize pod pressure with a Coolant Charge' },
    { puzzle: 'P15', text: 'Open the pod hatch' },
    { puzzle: 'P16', text: 'Align docking sonar and launch' }
  ];

  AV.Data = {
    ROOMS: ROOMS, PUZZLES: PUZZLES, ITEMS: ITEMS, RECIPES: RECIPES, LOGS: LOGS,
    MODES: MODES, ENDINGS: ENDINGS, ACHIEVEMENTS: ACHIEVEMENTS, OBJECTIVES: OBJECTIVES,
    deriveCode: deriveCode,
    roomById: function (id) { return ROOMS.filter(function (r) { return r.id === id; })[0]; },
    puzzleById: function (id) { return PUZZLES.filter(function (p) { return p.id === id; })[0]; },
    itemById: function (id) { return ITEMS.filter(function (i) { return i.id === id; })[0]; },
    codesFor: function (seed) {
      var codes = {};
      PUZZLES.forEach(function (p) {
        if (p.config && p.config.codeLen) codes[p.id] = deriveCode(seed, p.id, p.config.codeLen);
      });
      return codes;
    },
    counts: function () {
      var byEngine = {};
      PUZZLES.forEach(function (p) { byEngine[p.engine] = (byEngine[p.engine] || 0) + 1; });
      return {
        rooms: ROOMS.length, puzzles: PUZZLES.length, byEngine: byEngine,
        items: ITEMS.length,
        pickups: ITEMS.filter(function (i) { return i.kind === 'pickup'; }).length,
        crafted: ITEMS.filter(function (i) { return i.kind === 'crafted'; }).length,
        recipes: RECIPES.length, logs: LOGS.length, modes: MODES.length,
        endings: ENDINGS.length,
        hints: PUZZLES.reduce(function (n, p) { return n + p.hints.length; }, 0),
        achievements: ACHIEVEMENTS.length
      };
    }
  };
})();
