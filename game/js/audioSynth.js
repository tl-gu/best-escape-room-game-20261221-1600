/* ABYSSAL VAULT - procedural Web Audio SFX.
   14 synthesized effects, zero audio files. Context is created lazily on the
   first user gesture so browsers never block or warn. */
(function () {
  'use strict';
  var AV = window.AV = window.AV || {};
  var ctx = null, master = null, muted = false;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
    } catch (e) { return false; }
    return true;
  }

  function tone(freq, dur, type, vol, slideTo, delay) {
    if (!ensure() || muted) return;
    var t0 = ctx.currentTime + (delay || 0);
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(vol || 0.2, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(master);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, filterFreq, delay) {
    if (!ensure() || muted) return;
    var t0 = ctx.currentTime + (delay || 0);
    var len = Math.floor(ctx.sampleRate * dur);
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = ctx.createBufferSource(); src.buffer = buf;
    var f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = filterFreq || 900;
    var g = ctx.createGain(); g.gain.value = vol || 0.25;
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t0);
  }

  /* The 14 named effects. Counted for the README from this registry. */
  var SFX = {
    click:    function () { tone(880, 0.06, 'square', 0.08); },
    pickup:   function () { tone(660, 0.1, 'sine', 0.2); tone(990, 0.14, 'sine', 0.18, null, 0.07); },
    craft:    function () { noise(0.16, 0.22, 2400); tone(520, 0.12, 'triangle', 0.2, 780, 0.05); tone(1040, 0.16, 'sine', 0.16, null, 0.16); },
    unlock:   function () { tone(392, 0.12, 'triangle', 0.22); tone(587, 0.12, 'triangle', 0.22, null, 0.11); tone(784, 0.24, 'triangle', 0.24, null, 0.22); },
    error:    function () { tone(196, 0.22, 'sawtooth', 0.16, 147); },
    success:  function () { [523, 659, 784, 1046].forEach(function (f, i) { tone(f, 0.2, 'triangle', 0.2, null, i * 0.1); }); },
    visor:    function () { tone(320, 0.24, 'sine', 0.16, 1280); noise(0.18, 0.06, 5200); },
    door:     function () { noise(0.7, 0.3, 420); tone(72, 0.7, 'sine', 0.3, 48); },
    valve:    function () { noise(0.4, 0.2, 1600); tone(240, 0.35, 'sine', 0.1, 360); },
    dialTick: function () { tone(1240, 0.04, 'square', 0.07); },
    sonarPing:function () { tone(1560, 0.5, 'sine', 0.2, 1420); tone(1560, 0.4, 'sine', 0.08, 1420, 0.55); },
    chemBubble:function () { for (var i = 0; i < 6; i++) tone(300 + Math.random() * 700, 0.09, 'sine', 0.1, 900, i * 0.07); },
    alarm:    function () { tone(740, 0.3, 'square', 0.1, 520); tone(740, 0.3, 'square', 0.1, 520, 0.36); },
    launch:   function () { noise(2.2, 0.5, 300); tone(55, 2.2, 'sine', 0.5, 110); tone(880, 1.4, 'sine', 0.08, 1760, 0.4); }
  };

  AV.Audio = {
    play: function (name) { if (SFX[name]) { try { SFX[name](); } catch (e) { /* audio is optional */ } } },
    setMuted: function (m) { muted = !!m; },
    isMuted: function () { return muted; },
    sfxNames: function () { return Object.keys(SFX); },
    sfxCount: function () { return Object.keys(SFX).length; }
  };
})();
