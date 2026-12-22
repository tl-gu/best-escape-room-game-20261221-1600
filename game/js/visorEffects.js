/* ABYSSAL VAULT - tri-spectrum visor.
   Normal / UV / Thermal. UV reveals fluorescent code plates and biofilm;
   Thermal reveals hot pipes and heated digit plates behind bulkheads.
   Implemented with fog + light recoloring + hidden emissive groups +
   a CSS overlay (scanlines / vignette), so it costs almost nothing. */
(function () {
  'use strict';
  var AV = window.AV = window.AV || {};

  var MODES = {
    normal: {
      label: 'NORMAL', fog: 0x0a1420, fogNear: 14, fogFar: 34,
      hemiSky: 0xcfe4ff, hemiGround: 0x33404f, hemiInt: 0.95,
      key: 0xffffff, keyInt: 0.85, bg: 0x060b13
    },
    uv: {
      label: 'UV', fog: 0x160a33, fogNear: 8, fogFar: 30,
      hemiSky: 0x7a5cff, hemiGround: 0x1c0f3d, hemiInt: 0.85,
      key: 0x9a6bff, keyInt: 0.55, bg: 0x0d0621
    },
    thermal: {
      label: 'THERMAL', fog: 0x2b0d04, fogNear: 8, fogFar: 30,
      hemiSky: 0xff9a4d, hemiGround: 0x3d1408, hemiInt: 0.9,
      key: 0xff7a2b, keyInt: 0.6, bg: 0x1c0803
    }
  };

  var current = 'normal';

  function apply(mode) {
    if (!MODES[mode]) mode = 'normal';
    current = mode;
    var m = MODES[mode];
    var S = AV.Scene3D;
    if (S && S.scene) {
      S.scene.background = new THREE.Color(m.bg);
      S.scene.fog = new THREE.Fog(m.fog, m.fogNear, m.fogFar);
      if (S.hemi) {
        S.hemi.color.setHex(m.hemiSky);
        S.hemi.groundColor.setHex(m.hemiGround);
        S.hemi.intensity = m.hemiInt;
      }
      if (S.keyLight) {
        S.keyLight.color.setHex(m.key);
        S.keyLight.intensity = m.keyInt;
      }
      if (S.uvGroup) S.uvGroup.visible = (mode === 'uv');
      if (S.thermalGroup) S.thermalGroup.visible = (mode === 'thermal');
      if (S.normalGroup) S.normalGroup.visible = (mode === 'normal');
    }
    var overlay = document.getElementById('visorOverlay');
    if (overlay) overlay.className = 'visor-' + mode;
    document.body.setAttribute('data-visor', mode);
    var btns = document.querySelectorAll('[data-visor-btn]');
    for (var i = 0; i < btns.length; i++) {
      btns[i].classList.toggle('active', btns[i].getAttribute('data-visor-btn') === mode);
    }
  }

  AV.Visor = {
    apply: apply,
    current: function () { return current; },
    modes: MODES
  };
})();
