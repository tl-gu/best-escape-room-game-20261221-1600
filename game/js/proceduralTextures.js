/* ABYSSAL VAULT - procedural textures.
   Every surface and icon is painted on Canvas2D at runtime. No image files,
   no web fonts, nothing fetched. */
(function () {
  'use strict';
  var AV = window.AV = window.AV || {};
  var cache = {};

  function makeCanvas(w, h) {
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }
  function toTex(canvas, repeatX, repeatY) {
    var t = new THREE.CanvasTexture(canvas);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (repeatX) t.repeat.set(repeatX, repeatY || repeatX);
    t.anisotropy = 4;
    return t;
  }
  function shade(hex, f) {
    var n = parseInt(hex.slice(1), 16);
    var r = Math.min(255, Math.max(0, Math.round(((n >> 16) & 255) * f)));
    var g = Math.min(255, Math.max(0, Math.round(((n >> 8) & 255) * f)));
    var b = Math.min(255, Math.max(0, Math.round((n & 255) * f)));
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }

  /* Riveted steel wall panel in a room accent color. */
  function steel(accent) {
    var key = 'steel' + accent;
    if (cache[key]) return cache[key];
    var c = makeCanvas(512, 512), x = c.getContext('2d');
    var grad = x.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, shade(accent, 0.55));
    grad.addColorStop(0.5, shade(accent, 0.38));
    grad.addColorStop(1, shade(accent, 0.28));
    x.fillStyle = grad; x.fillRect(0, 0, 512, 512);
    x.strokeStyle = 'rgba(0,0,0,0.45)'; x.lineWidth = 3;
    for (var i = 0; i <= 2; i++) {
      x.beginPath(); x.moveTo(i * 256, 0); x.lineTo(i * 256, 512); x.stroke();
      x.beginPath(); x.moveTo(0, i * 256); x.lineTo(512, i * 256); x.stroke();
    }
    x.fillStyle = 'rgba(255,255,255,0.16)';
    for (var px = 0; px < 2; px++) for (var py = 0; py < 2; py++) {
      var ox = px * 256, oy = py * 256;
      [[18, 18], [238, 18], [18, 238], [238, 238], [128, 18], [128, 238]].forEach(function (p) {
        x.beginPath(); x.arc(ox + p[0], oy + p[1], 6, 0, 6.29); x.fill();
        x.fillStyle = 'rgba(0,0,0,0.35)';
        x.beginPath(); x.arc(ox + p[0] + 2, oy + p[1] + 2, 3, 0, 6.29); x.fill();
        x.fillStyle = 'rgba(255,255,255,0.16)';
      });
    }
    x.fillStyle = 'rgba(255,255,255,0.07)';
    x.fillRect(0, 236, 512, 10);
    for (var s = 0; s < 260; s++) {
      x.fillStyle = 'rgba(' + (Math.random() > 0.5 ? '255,255,255' : '0,0,0') + ',' + (Math.random() * 0.05) + ')';
      x.fillRect(Math.random() * 512, Math.random() * 512, 2 + Math.random() * 22, 1.5);
    }
    cache[key] = toTex(c, 2, 1);
    return cache[key];
  }

  function floor(accent) {
    var key = 'floor' + accent;
    if (cache[key]) return cache[key];
    var c = makeCanvas(512, 512), x = c.getContext('2d');
    x.fillStyle = shade(accent, 0.22); x.fillRect(0, 0, 512, 512);
    x.strokeStyle = 'rgba(0,0,0,0.55)'; x.lineWidth = 4;
    for (var i = 0; i <= 4; i++) {
      x.beginPath(); x.moveTo(i * 128, 0); x.lineTo(i * 128, 512); x.stroke();
      x.beginPath(); x.moveTo(0, i * 128); x.lineTo(512, i * 128); x.stroke();
    }
    x.fillStyle = 'rgba(255,255,255,0.10)';
    for (var a = 0; a < 4; a++) for (var b = 0; b < 4; b++) {
      for (var d = 0; d < 5; d++) {
        x.save();
        x.translate(a * 128 + 24 + d * 20, b * 128 + 64);
        x.rotate(0.7); x.fillRect(-11, -3, 22, 6); x.restore();
      }
    }
    cache[key] = toTex(c, 3, 3);
    return cache[key];
  }

  function hazard() {
    if (cache.hazard) return cache.hazard;
    var c = makeCanvas(256, 64), x = c.getContext('2d');
    x.fillStyle = '#e8b91c'; x.fillRect(0, 0, 256, 64);
    x.fillStyle = '#16181d';
    for (var i = -2; i < 10; i++) {
      x.beginPath();
      x.moveTo(i * 36, 64); x.lineTo(i * 36 + 18, 64); x.lineTo(i * 36 + 50, 0); x.lineTo(i * 36 + 32, 0);
      x.closePath(); x.fill();
    }
    cache.hazard = toTex(c, 3, 1);
    return cache.hazard;
  }

  /* Live console screen: title, data lines, bar graph. Redrawn per room. */
  function screen(title, lines, accent) {
    var c = makeCanvas(512, 320), x = c.getContext('2d');
    x.fillStyle = '#0a1210'; x.fillRect(0, 0, 512, 320);
    x.strokeStyle = accent; x.lineWidth = 4; x.strokeRect(8, 8, 496, 304);
    x.fillStyle = accent;
    x.font = 'bold 30px monospace';
    x.fillText(title, 28, 52);
    x.fillRect(28, 66, 456, 3);
    x.font = '21px monospace';
    lines.forEach(function (ln, i) {
      x.fillStyle = i % 2 ? '#9fd8c8' : '#d6f2e6';
      x.fillText(ln, 28, 108 + i * 34);
    });
    for (var b = 0; b < 14; b++) {
      var h = 18 + Math.abs(Math.sin(b * 1.7 + title.length)) * 54;
      x.fillStyle = b % 4 === 0 ? '#ffb04d' : accent;
      x.fillRect(28 + b * 33, 300 - h, 22, h);
    }
    x.fillStyle = 'rgba(255,255,255,0.05)';
    for (var y = 0; y < 320; y += 4) x.fillRect(0, y, 512, 1);
    return toTex(c);
  }

  /* Porthole view: deep-sea gradient, god rays, silhouetted fish. */
  function porthole() {
    if (cache.port) return cache.port;
    var c = makeCanvas(512, 512), x = c.getContext('2d');
    var g = x.createRadialGradient(256, 200, 40, 256, 256, 360);
    g.addColorStop(0, '#1d5f7a'); g.addColorStop(0.55, '#0d3550'); g.addColorStop(1, '#04121f');
    x.fillStyle = g; x.fillRect(0, 0, 512, 512);
    x.fillStyle = 'rgba(160,225,255,0.10)';
    for (var r = 0; r < 5; r++) {
      x.beginPath();
      x.moveTo(90 + r * 80, 0); x.lineTo(150 + r * 80, 0); x.lineTo(90 + r * 95, 512); x.lineTo(10 + r * 95, 512);
      x.closePath(); x.fill();
    }
    x.fillStyle = 'rgba(2,10,18,0.85)';
    for (var f = 0; f < 9; f++) {
      var fx = 60 + (f * 53) % 400, fy = 120 + (f * 71) % 300, s = 14 + (f % 3) * 9;
      x.beginPath();
      x.ellipse(fx, fy, s * 1.7, s * 0.55, 0, 0, 6.29); x.fill();
      x.beginPath();
      x.moveTo(fx - s * 1.6, fy); x.lineTo(fx - s * 2.5, fy - s * 0.7); x.lineTo(fx - s * 2.5, fy + s * 0.7);
      x.closePath(); x.fill();
    }
    for (var b = 0; b < 60; b++) {
      x.fillStyle = 'rgba(200,240,255,' + (0.12 + Math.random() * 0.3) + ')';
      x.beginPath(); x.arc(Math.random() * 512, Math.random() * 512, 1 + Math.random() * 3.4, 0, 6.29); x.fill();
    }
    cache.port = toTex(c);
    return cache.port;
  }

  /* Fluorescent UV code plate / hot thermal digit plate. */
  function codePlate(code, style) {
    var c = makeCanvas(512, 256), x = c.getContext('2d');
    if (style === 'uv') {
      x.fillStyle = 'rgba(24,6,44,0.92)'; x.fillRect(0, 0, 512, 256);
      x.shadowColor = '#e04dff'; x.shadowBlur = 34;
      x.fillStyle = '#ff8aff';
      x.font = 'bold 118px monospace'; x.textAlign = 'center';
      x.fillText(code.split('').join(' '), 256, 150);
      x.shadowBlur = 16; x.font = 'bold 30px monospace'; x.fillStyle = '#c86bff';
      x.fillText('~ UV MARK ~', 256, 216);
    } else {
      var g = x.createLinearGradient(0, 0, 512, 256);
      g.addColorStop(0, '#1a0505'); g.addColorStop(0.5, '#3a0d04'); g.addColorStop(1, '#120303');
      x.fillStyle = g; x.fillRect(0, 0, 512, 256);
      x.shadowColor = '#ff6a00'; x.shadowBlur = 38;
      x.fillStyle = '#ffd34d';
      x.font = 'bold 118px monospace'; x.textAlign = 'center';
      x.fillText(code.split('').join(' '), 256, 150);
      x.shadowBlur = 14; x.font = 'bold 30px monospace'; x.fillStyle = '#ff9a3d';
      x.fillText('~ HOT PLATE ~', 256, 216);
    }
    x.textAlign = 'left';
    return toTex(c);
  }

  function labelPlate(text, accent) {
    var c = makeCanvas(512, 96), x = c.getContext('2d');
    x.fillStyle = '#10141c'; x.fillRect(0, 0, 512, 96);
    x.strokeStyle = accent; x.lineWidth = 5; x.strokeRect(4, 4, 504, 88);
    x.fillStyle = '#eaf2ff'; x.font = 'bold 40px monospace'; x.textAlign = 'center';
    x.fillText(text, 256, 62); x.textAlign = 'left';
    return toTex(c);
  }

  /* ---- Item icons: one procedural glyph per shape, tinted per item ---- */
  function drawIcon(x, shape, color) {
    x.strokeStyle = color; x.fillStyle = color; x.lineWidth = 6;
    x.lineCap = 'round'; x.lineJoin = 'round';
    function line(a, b, c2, d) { x.beginPath(); x.moveTo(a, b); x.lineTo(c2, d); x.stroke(); }
    switch (shape) {
      case 'bar':
        line(24, 76, 66, 34); line(66, 34, 80, 20); line(80, 20, 88, 34); break;
      case 'cell':
        x.strokeRect(28, 22, 40, 58); x.fillRect(40, 12, 16, 10);
        x.beginPath(); x.moveTo(52, 34); x.lineTo(40, 56); x.lineTo(50, 56); x.lineTo(44, 74); x.lineTo(60, 50); x.lineTo(50, 50);
        x.closePath(); x.fill(); break;
      case 'coil':
        [30, 20, 11].forEach(function (r) { x.beginPath(); x.arc(48, 50, r, 0, 6.29); x.stroke(); });
        line(74, 30, 88, 16); break;
      case 'glove':
        x.beginPath();
        x.moveTo(34, 88); x.lineTo(34, 44); x.quadraticCurveTo(34, 30, 44, 30);
        x.lineTo(46, 18); x.quadraticCurveTo(56, 14, 58, 26); x.lineTo(60, 44);
        x.quadraticCurveTo(78, 40, 76, 56); x.quadraticCurveTo(74, 74, 62, 80);
        x.lineTo(62, 88); x.closePath(); x.stroke();
        line(34, 76, 62, 76); break;
      case 'wheel':
        x.beginPath(); x.arc(48, 48, 30, 0, 6.29); x.stroke();
        x.beginPath(); x.arc(48, 48, 8, 0, 6.29); x.fill();
        for (var i = 0; i < 4; i++) {
          var a = i * Math.PI / 2 + 0.4;
          line(48, 48, 48 + Math.cos(a) * 30, 48 + Math.sin(a) * 30);
        } break;
      case 'can':
        x.strokeRect(32, 26, 32, 58); x.fillRect(42, 14, 12, 12);
        line(32, 46, 64, 46); line(32, 62, 64, 62); break;
      case 'battery':
        x.strokeRect(18, 32, 54, 34); x.fillRect(74, 42, 8, 14);
        x.fillRect(24, 38, 12, 22); x.fillRect(40, 38, 12, 22); x.fillRect(56, 38, 10, 22); break;
      case 'card':
        x.strokeRect(14, 26, 68, 46); x.fillRect(14, 38, 68, 10);
        x.fillRect(22, 56, 20, 6); break;
      case 'vial':
        x.strokeRect(38, 30, 20, 52); x.fillRect(34, 18, 28, 10);
        x.globalAlpha = 0.65; x.fillRect(41, 52, 14, 27); x.globalAlpha = 1; break;
      case 'flask':
        x.beginPath();
        x.moveTo(40, 14); x.lineTo(56, 14); x.lineTo(56, 38); x.lineTo(76, 78);
        x.quadraticCurveTo(78, 88, 66, 88); x.lineTo(30, 88);
        x.quadraticCurveTo(18, 88, 20, 78); x.lineTo(40, 38); x.closePath(); x.stroke();
        x.globalAlpha = 0.6;
        x.beginPath(); x.moveTo(31, 62); x.lineTo(65, 62); x.lineTo(74, 80); x.lineTo(22, 80); x.closePath(); x.fill();
        x.globalAlpha = 1; break;
      case 'sonar':
        x.beginPath(); x.arc(30, 50, 7, 0, 6.29); x.fill();
        [18, 30, 42].forEach(function (r) {
          x.beginPath(); x.arc(30, 50, r, -0.9, 0.9); x.stroke();
        }); break;
      case 'tank':
        x.beginPath();
        x.moveTo(34, 88); x.lineTo(34, 34); x.quadraticCurveTo(34, 16, 48, 16);
        x.quadraticCurveTo(62, 16, 62, 34); x.lineTo(62, 88); x.closePath(); x.stroke();
        x.fillRect(42, 6, 12, 10); line(34, 58, 62, 58); break;
      case 'shell':
        x.beginPath(); x.arc(48, 56, 34, Math.PI, 0); x.stroke();
        line(14, 56, 82, 56); line(24, 82, 72, 82);
        x.beginPath(); x.arc(48, 56, 20, Math.PI, 0); x.stroke(); break;
      case 'shield':
        x.beginPath();
        x.moveTo(48, 10); x.lineTo(78, 22); x.lineTo(78, 50);
        x.quadraticCurveTo(78, 78, 48, 90); x.quadraticCurveTo(18, 78, 18, 50);
        x.lineTo(18, 22); x.closePath(); x.stroke();
        x.beginPath(); x.moveTo(48, 26); x.lineTo(64, 34); x.lineTo(64, 50);
        x.quadraticCurveTo(64, 66, 48, 74); x.quadraticCurveTo(32, 66, 32, 50);
        x.lineTo(32, 34); x.closePath(); x.globalAlpha = 0.55; x.fill(); x.globalAlpha = 1; break;
      default:
        x.beginPath(); x.arc(48, 48, 26, 0, 6.29); x.stroke();
    }
  }

  var iconCache = {};
  function itemIcon(item) {
    if (iconCache[item.id]) return iconCache[item.id];
    var c = makeCanvas(96, 96), x = c.getContext('2d');
    var g = x.createRadialGradient(48, 40, 8, 48, 48, 56);
    g.addColorStop(0, 'rgba(70,90,120,0.95)');
    g.addColorStop(1, 'rgba(16,22,34,0.98)');
    x.fillStyle = g;
    x.beginPath();
    if (x.roundRect) x.roundRect(3, 3, 90, 90, 14); else x.rect(3, 3, 90, 90);
    x.fill();
    x.strokeStyle = item.kind === 'crafted' ? '#c89aff' : 'rgba(160,190,230,0.55)';
    x.lineWidth = 3; x.stroke();
    drawIcon(x, item.icon[0], item.icon[1]);
    iconCache[item.id] = c.toDataURL();
    return iconCache[item.id];
  }

  AV.Tex = {
    steel: steel, floor: floor, hazard: hazard, screen: screen,
    porthole: porthole, codePlate: codePlate, labelPlate: labelPlate,
    itemIcon: itemIcon, shade: shade
  };
})();
