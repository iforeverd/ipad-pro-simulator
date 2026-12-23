// iOS 27 status bar glyphs: cellular signal / Wi-Fi / battery.
// Geometry measured from a 458x130 crop of an iOS 27 status bar (reference.jpg) at sub-pixel accuracy.
// Units are source px of that crop. Every draw call takes {x, y, scale}; (x, y) is the icon's top-left.
// Every shape is vector: signal capsules, Wi-Fi arcs plus a rounded wedge, battery pill and nub,
// a rounded 6-gon bolt, and digit outlines taken from Inter (SIL OFL 1.1) at wght 700.
// No dependencies; needs a CanvasRenderingContext2D and Path2D.

(function () {
const G = {"unit":"source px of reference.jpg (458x130 crop of an iOS 27 status bar)","signal":{"origin":[82.0,46.0],"width":65.0,"height":43.0,"svgWidth":65,"svgHeight":43,"barWidth":11.0,"barRadius":5.5,"pitch":18.0,"bars":[{"x":0.0,"y":22.0,"h":21.0},{"x":18.0,"y":16.0,"h":27.0},{"x":36.0,"y":8.0,"h":35.0},{"x":54.0,"y":0.0,"h":43.0}]},"wifi":{"origin":[168.722,46.0],"width":58.32,"height":43.0,"svgWidth":59,"svgHeight":43,"cx":29.16,"cy":42.14,"radii":[37.97,22.56],"stroke":8.2,"halfAngleDeg":41.3,"fan":{"R":11.319,"apexY":44.566,"halfAngleDeg":48.426,"cornerR":2.953,"tipR":4.979,"path":"M25.86 41.64 L21.76 38.00 A2.95 2.95 0 0 1 21.79 33.55 A11.32 11.32 0 0 1 36.53 33.55 A2.95 2.95 0 0 1 36.56 38.00 L32.46 41.64 A4.98 4.98 0 0 1 25.86 41.64 Z"}},"battery":{"origin":[250.0,46.0],"width":94.3,"height":45.0,"svgWidth":95,"svgHeight":45,"pillW":85.0,"pillH":45.0,"radius":14.25,"fillX":54.0,"level":64,"nub":{"cx":86.98,"cy":22.5,"r":7.32,"clipX":88.0},"digits":{"source":"Inter (SIL OFL 1.1), variable instance wght=700, outlines only","norm":1000.0,"zeroInkHeight":1530.0,"unitsPerEm":2048,"note":"Paths are in normalised units: ink height of \"0\" = 1000, y down, baseline at y=0, pen origin at x=0. Scale by H/1000 (x also by kx).","glyphs":{"0":{"d":"M451.12 13.07Q328.2 13.07 241.14 -46.1Q154.08 -105.28 107.73 -216.72Q61.39 -328.16 61.39 -486.45Q61.39 -644.09 107.87 -755.97Q154.35 -867.85 241.37 -927.39Q328.39 -986.93 451.11 -986.93Q573.83 -986.93 661.21 -927.27Q748.6 -867.62 794.77 -755.86Q840.94 -644.09 840.94 -486.23Q840.94 -328.37 794.92 -216.83Q748.9 -105.28 661.84 -46.1Q574.78 13.07 451.12 13.07ZM451.2 -152.6Q511.11 -152.6 552.67 -191.59Q594.22 -230.59 615.95 -305.14Q637.69 -379.69 637.69 -486.32Q637.69 -593.52 615.95 -668.54Q594.22 -743.57 552.6 -782.92Q510.97 -822.26 451.27 -822.26Q391.57 -822.26 349.83 -782.77Q308.1 -743.27 286.37 -668.39Q264.64 -593.52 264.64 -486.32Q264.64 -379.69 286.19 -305.14Q307.75 -230.59 349.52 -191.59Q391.29 -152.6 451.2 -152.6Z","advance":902.61,"inkL":61.39,"inkR":840.94,"inkT":-986.93,"inkB":13.07},"1":{"d":"M489.27 -973.86V0H290.46V-798.12H283.92L60.63 -640.2V-822.94L275.92 -973.86Z","advance":577.12,"inkL":60.63,"inkR":489.27,"inkT":-973.86,"inkB":0.0},"2":{"d":"M80.89 0V-143.54L425.95 -467.35Q470.31 -510.64 500.97 -545.38Q531.62 -580.12 547.63 -613.78Q563.63 -647.45 563.63 -686.9Q563.63 -730.47 543.86 -761.9Q524.09 -793.34 490.15 -810.27Q456.21 -827.2 412.39 -827.2Q367.07 -827.2 333.28 -808.89Q299.49 -790.58 280.97 -756.61Q262.46 -722.64 262.46 -675.15H72.21Q72.21 -770.25 115.43 -840.2Q158.65 -910.14 235.75 -948.54Q312.85 -986.93 413.9 -986.93Q517.06 -986.93 594.11 -950.12Q671.16 -913.32 713.98 -848.53Q756.81 -783.74 756.81 -699.5Q756.81 -644.8 735.56 -591.97Q714.31 -539.15 659.89 -473.64Q605.48 -408.12 505.44 -316.26L358.01 -170.99V-163.85H769.97V0Z","advance":842.48,"inkL":72.21,"inkR":769.97,"inkT":-986.93,"inkB":0.0},"3":{"d":"M430.91 13.07Q324.9 13.07 242.75 -23.31Q160.6 -59.7 113.26 -124.22Q65.91 -188.74 64.41 -273.28H265.42Q267.23 -236.76 289.18 -209.45Q311.14 -182.14 348.27 -167.17Q385.4 -152.19 431.42 -152.19Q479.45 -152.19 516.25 -169.02Q553.05 -185.85 573.97 -215.95Q594.89 -246.04 594.89 -285.42Q594.89 -326.01 573.01 -356.68Q551.13 -387.35 510.5 -404.75Q469.88 -422.16 413.22 -422.16H323.19V-570.59H413.22Q460.55 -570.59 496.78 -587.12Q533.01 -603.65 553.31 -632.96Q573.61 -662.27 573.61 -701.31Q573.61 -739.09 556.07 -767.27Q538.54 -795.45 506.91 -811.33Q475.28 -827.2 432.93 -827.2Q390.31 -827.2 354.97 -812.05Q319.62 -796.9 298.19 -769.39Q276.77 -741.88 275.87 -703.7H83.91Q85.11 -787.23 131.25 -851.05Q177.39 -914.86 256.24 -950.9Q335.1 -986.93 434.13 -986.93Q534.16 -986.93 609.19 -950.33Q684.23 -913.73 725.7 -851.78Q767.17 -789.83 767.17 -713.49Q767.17 -631.84 716.65 -576.97Q666.13 -522.1 584.91 -506.59V-499.45Q655.83 -490.35 704.36 -459.56Q752.89 -428.77 777.68 -380.99Q802.47 -333.2 802.47 -272.82Q802.47 -189.91 754.74 -125.22Q707.02 -60.54 623.21 -23.73Q539.4 13.07 430.91 13.07Z","advance":864.05,"inkL":64.41,"inkR":802.47,"inkT":-986.93,"inkB":13.07},"4":{"d":"M65.73 -172.98V-330.4L473.52 -973.86H608.33V-754.07H528L267.23 -341.86V-334.01H845.11V-172.98ZM532.01 0V-220.69L535.84 -291.35V-973.86H723.67V0Z","advance":905.23,"inkL":65.73,"inkR":845.11,"inkT":-973.86,"inkB":0.0},"5":{"d":"M410.72 13.07Q310.63 13.07 232.42 -23.76Q154.21 -60.6 108.75 -125.27Q63.28 -189.95 61.07 -273.28H255.45Q257.25 -235.44 278.51 -206.39Q299.76 -177.34 334.44 -161.24Q369.11 -145.14 410.72 -145.14Q459.66 -145.14 497.27 -167.12Q534.88 -189.1 556.26 -228.29Q577.63 -267.48 577.63 -318.68Q577.63 -370.84 555.65 -410.8Q533.67 -450.77 495.46 -473.2Q457.25 -495.64 407.11 -495.64Q363.42 -495.64 323.19 -478.08Q282.97 -460.52 260.56 -431.24L81.4 -462.56L128.33 -973.86H717.68V-809.3H293.61L268.39 -562.75H273.62Q299.8 -598.17 351.2 -621.07Q402.6 -643.96 465.63 -643.96Q531.24 -643.96 587.07 -620.48Q642.9 -597.01 684.2 -553.95Q725.5 -510.89 748.35 -452.29Q771.2 -393.7 771.2 -323.82Q771.2 -225.76 725.69 -149.74Q680.18 -73.71 599.04 -30.32Q517.89 13.07 410.72 13.07Z","advance":832.68,"inkL":61.07,"inkR":771.2,"inkT":-973.86,"inkB":13.07},"6":{"d":"M446.93 13.07Q373.08 13.07 303.83 -11.62Q234.58 -36.31 179.99 -91.78Q125.4 -147.24 93.39 -238.72Q61.39 -330.21 61.39 -463.79Q61.39 -586.9 88.9 -683.75Q116.41 -780.6 168.08 -848.32Q219.75 -916.04 292.29 -951.48Q364.84 -986.93 454.55 -986.93Q550.36 -986.93 624.25 -949.48Q698.13 -912.04 743.36 -848.05Q788.6 -784.05 798.25 -703.7H601.86Q589.75 -755.45 550.88 -785.23Q512.01 -815.01 454.55 -815.01Q390.27 -815.01 346.23 -777.22Q302.19 -739.43 279.79 -669.63Q257.38 -599.83 257.38 -503.66H263.81Q286.08 -546.3 323.03 -576.97Q359.98 -607.65 407.73 -623.89Q455.47 -640.13 508.27 -640.13Q594.76 -640.13 662.45 -599.66Q730.14 -559.19 769.17 -488.08Q808.21 -416.97 808.21 -325.32Q808.21 -227.06 762.74 -150.58Q717.28 -74.1 636.01 -30.52Q554.74 13.07 446.93 13.07ZM445.52 -145.14Q494.1 -145.14 532.16 -168.37Q570.22 -191.61 592.38 -231.25Q614.54 -270.89 614.54 -320.38Q614.54 -369.27 592.83 -408.61Q571.12 -447.95 533.37 -470.88Q495.61 -493.82 447.02 -493.82Q411.04 -493.82 380.22 -480.2Q349.4 -466.59 326.29 -442.55Q303.17 -418.51 290.34 -387.03Q277.5 -355.56 277.5 -319.78Q277.5 -271.79 299.36 -232.15Q321.21 -192.51 359.45 -168.82Q397.68 -145.14 445.52 -145.14Z","advance":869.28,"inkL":61.39,"inkR":808.21,"inkT":-986.93,"inkB":13.07},"7":{"d":"M115.9 0 521.05 -802.86V-809.3H49.23V-973.86H729.11V-806.29L322.85 0Z","advance":778.43,"inkL":49.23,"inkR":729.11,"inkT":-973.86,"inkB":0.0},"8":{"d":"M435.25 13.07Q326.33 13.07 241.84 -22.78Q157.35 -58.63 109.37 -120.77Q61.39 -182.91 61.39 -261.65Q61.39 -322.38 89.05 -373.58Q116.71 -424.78 164.26 -459.02Q211.8 -493.26 270.99 -503.06V-508.99Q193.4 -525.53 145.04 -585.78Q96.68 -646.04 96.68 -725.28Q96.68 -800.85 140.54 -859.88Q184.39 -918.9 260.89 -952.92Q337.39 -986.93 435.25 -986.93Q532.87 -986.93 609.55 -952.92Q686.22 -918.9 730.23 -859.7Q774.23 -800.5 774.23 -725.28Q774.23 -645.69 725.37 -585.61Q676.51 -525.53 600.52 -508.99V-503.06Q658.76 -493.26 706.31 -459.02Q753.85 -424.78 781.99 -373.58Q810.13 -322.38 810.13 -261.65Q810.13 -182.91 761.85 -120.77Q713.57 -58.63 628.9 -22.78Q544.23 13.07 435.25 13.07ZM435.25 -134.65Q485.49 -134.65 522.84 -152.72Q560.2 -170.78 581.07 -203.02Q601.95 -235.25 601.95 -277.36Q601.95 -320.31 580.32 -353.35Q558.69 -386.38 521.04 -405.47Q483.39 -424.56 435.25 -424.56Q387.23 -424.56 349.57 -405.65Q311.92 -386.73 290.29 -353.7Q268.66 -320.67 268.66 -277.36Q268.66 -235.25 289.39 -203.19Q310.12 -171.14 347.77 -152.89Q385.42 -134.65 435.25 -134.65ZM435.25 -571.19Q477.01 -571.19 509.29 -588.07Q541.57 -604.95 560.36 -635.15Q579.15 -665.35 579.15 -704.13Q579.15 -743.27 560.81 -772.51Q542.47 -801.75 510.04 -818.16Q477.61 -834.56 435.25 -834.56Q392.95 -834.56 360.52 -818.16Q328.09 -801.75 309.93 -772.51Q291.76 -743.27 291.76 -704.13Q291.76 -665.35 310.08 -635.33Q328.39 -605.31 360.97 -588.25Q393.55 -571.19 435.25 -571.19Z","advance":871.24,"inkL":61.39,"inkR":810.13,"inkT":-986.93,"inkB":13.07},"9":{"d":"M415.65 14.48Q319.58 14.48 245.52 -23.31Q171.46 -61.11 126.41 -125.93Q81.35 -190.76 71.35 -271.36H268.34Q280.19 -219.01 318.89 -188.22Q357.58 -157.44 415.65 -157.44Q479.92 -157.44 523.81 -195.58Q567.7 -233.72 590.26 -304.02Q612.81 -374.33 612.81 -470.8H606.38Q584.47 -428.46 547.34 -397.78Q510.21 -367.11 462.79 -350.57Q415.37 -334.03 361.92 -334.03Q275.79 -334.03 207.62 -374.65Q139.45 -415.27 100.42 -486.56Q61.39 -557.84 61.39 -648.84Q61.39 -747.45 107.15 -824.41Q152.92 -901.36 234.51 -945.3Q316.1 -989.24 423.87 -988.34Q497.76 -988.04 566.54 -963.02Q635.32 -938 689.76 -882.66Q744.19 -827.32 776.2 -735.78Q808.21 -644.25 808.21 -510.67Q808.21 -387.26 780.7 -290.08Q753.19 -192.9 701.66 -124.83Q650.14 -56.76 577.6 -21.14Q505.06 14.48 415.65 14.48ZM422.57 -480.64Q458.9 -480.64 489.88 -494.4Q520.85 -508.17 543.78 -532.21Q566.72 -556.25 579.71 -587.73Q592.69 -619.2 592.69 -655.28Q592.69 -702.67 570.86 -742.01Q549.03 -781.35 511.12 -805.03Q473.22 -828.72 424.38 -828.72Q376.5 -828.72 338.23 -805.64Q299.97 -782.55 277.81 -742.91Q255.66 -703.27 255.66 -654.08Q255.66 -605.19 277.36 -565.85Q299.07 -526.51 336.7 -503.57Q374.34 -480.64 422.57 -480.64Z","advance":869.28,"inkL":61.39,"inkR":808.21,"inkT":-988.36,"inkB":14.48}}},"bolt":{"vertices":[[59.427,25.206],[69.575,25.05],[62.601,42.679],[81.374,19.844],[71.549,19.848],[77.752,3.324]],"radii":[1.165,0.0,1.197,1.05,0.0,1.075],"path":"M61.06 23.25 A1.17 1.17 0 0 0 61.97 25.17 L69.58 25.05 L65.41 35.59 A1.20 1.20 0 0 0 67.44 36.79 L79.96 21.56 A1.05 1.05 0 0 0 79.15 19.84 L71.55 19.85 L75.54 9.22 A1.07 1.07 0 0 0 73.71 8.15 Z"},"digitLayout":{"twoDigits":{"H":30.05,"kx":1.0,"track":1.1,"cy":22.5},"threeDigits":{"H":28.6,"kx":0.916,"track":1.7,"cy":22.5},"centerPlain":42.5,"centerCharging":32.1}},"composite":{"origin":[82.0,46.0],"width":262.3,"height":45.0,"svgWidth":263,"svgHeight":45,"wifiX":86.72,"batteryX":168.0},"colors":{"white":"#ffffff","green":"#34c759","ink":"#000000","trackOpacityCharging":0.304,"trackOpacityPlain":0.49},"note":"All shapes are analytic or font-outline vector: signal capsules, Wi-Fi arcs + rounded wedge, battery pill/nub, rounded 6-gon bolt, Inter 700 digit outlines."};

const DEFAULT_TRACK_CHARGING = G.colors.trackOpacityCharging;
const DEFAULT_TRACK_PLAIN = G.colors.trackOpacityPlain;

// Path2D from an SVG path string, cached.
const pathCache = new Map();
function svgPath(d) {
  let p = pathCache.get(d);
  if (!p) { p = new Path2D(d); pathCache.set(d, p); }
  return p;
}

function roundRectPath(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.arcTo(x + w, y, x + w, y + rr, rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.arcTo(x + w, y + h, x + w - rr, y + h, rr);
  ctx.lineTo(x + rr, y + h);
  ctx.arcTo(x, y + h, x, y + h - rr, rr);
  ctx.lineTo(x, y + rr);
  ctx.arcTo(x, y, x + rr, y, rr);
  ctx.closePath();
}

// Battery nub: a disc clipped by a vertical line (flat left side, round right side).
function nubPath(ctx, n) {
  const half = Math.sqrt(n.r * n.r - (n.clipX - n.cx) * (n.clipX - n.cx));
  ctx.beginPath();
  ctx.moveTo(n.clipX, n.cy - half);
  ctx.arc(n.cx, n.cy, n.r, Math.atan2(-half, n.clipX - n.cx), Math.atan2(half, n.clipX - n.cx), false);
  ctx.closePath();
}

function arcPath(ctx, cx, cy, r, halfDeg) {
  const half = (halfDeg * Math.PI) / 180;
  ctx.beginPath();
  ctx.arc(cx, cy, r, -Math.PI / 2 - half, -Math.PI / 2 + half);
}

/** Cellular signal: 4 capsules, tallest on the right. `bars` = how many are lit (1..4). */
function drawSignal(ctx, { x = 0, y = 0, scale = 1, bars = 4, color = '#ffffff', dimOpacity = 0.3 } = {}) {
  const s = G.signal;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = color;
  s.bars.forEach((b, i) => {
    ctx.globalAlpha = i < bars ? 1 : dimOpacity;
    roundRectPath(ctx, b.x, b.y, s.barWidth, b.h, s.barRadius);
    ctx.fill();
  });
  ctx.restore();
}

/** Wi-Fi: two concentric arcs with round caps plus the rounded wedge at the bottom. `arcs` = 1..3. */
function drawWifi(ctx, { x = 0, y = 0, scale = 1, arcs = 3, color = '#ffffff', dimOpacity = 0.3 } = {}) {
  const w = G.wifi;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = w.stroke;
  ctx.lineCap = 'round';
  w.radii.forEach((r, i) => {
    ctx.globalAlpha = i < arcs - 1 ? 1 : dimOpacity;
    arcPath(ctx, w.cx, w.cy, r, w.halfAngleDeg);
    ctx.stroke();
  });
  ctx.globalAlpha = arcs >= 3 ? 1 : dimOpacity;
  ctx.fill(svgPath(w.fan.path));
  ctx.restore();
}

// Lay out a digit string in pill-local units, ink box centred on x = 0.
// Returns per-glyph transforms plus the ink box.
function layoutDigits(text) {
  const D = G.battery.digits;
  const L = G.battery.digitLayout;
  const cfg = text.length >= 3 ? L.threeDigits : L.twoDigits;
  const s = cfg.H / D.norm;
  const kx = cfg.kx;
  let pen = 0;
  const items = [];
  for (const ch of text) {
    const g = D.glyphs[ch];
    items.push({ ch, g, pen });
    pen += g.advance * s * kx + cfg.track;
  }
  let inkl = Infinity, inkr = -Infinity, inkt = Infinity, inkb = -Infinity;
  for (const it of items) {
    inkl = Math.min(inkl, it.g.inkL * s * kx + it.pen);
    inkr = Math.max(inkr, it.g.inkR * s * kx + it.pen);
    inkt = Math.min(inkt, it.g.inkT * s);
    inkb = Math.max(inkb, it.g.inkB * s);
  }
  const ox = -(inkl + inkr) / 2;
  const oy = cfg.cy - (inkt + inkb) / 2;
  return {
    items: items.map((it) => ({ ch: it.ch, tx: ox + it.pen, ty: oy, sx: s * kx, sy: s })),
    box: [ox + inkl, oy + inkt, ox + inkr, oy + inkb],
  };
}

function drawDigits(ctx, text, centerX, fill) {
  const D = G.battery.digits;
  const lay = layoutDigits(text);
  ctx.fillStyle = fill;
  for (const it of lay.items) {
    ctx.save();
    ctx.translate(it.tx + centerX, it.ty);
    ctx.scale(it.sx, it.sy);
    ctx.fill(svgPath(D.glyphs[it.ch].d));
    ctx.restore();
  }
  return { box: [lay.box[0] + centerX, lay.box[1], lay.box[2] + centerX, lay.box[3]] };
}

/**
 * Battery pill (borderless iOS 27 style) with a vector percentage inside.
 *
 * charging = true  -> green fill, white digits, white bolt (hidden at 100 %)
 * charging = false -> white fill, dark digits, no bolt
 *
 * level    0..100
 * digits   true | false  (false hides the percentage)
 * bolt     true | false  (extra override; the bolt is never drawn at 100 %)
 */
function drawBattery(ctx, {
  x = 0, y = 0, scale = 1,
  level = 64,
  charging = true,
  digits = true,
  bolt = true,
  color = '#ffffff',
  green = G.colors.green,
  ink = G.colors.ink,
  trackOpacity,
} = {}) {
  const b = G.battery;
  const lv = Math.min(100, Math.max(0, level));
  const full = lv >= 100;
  const showBolt = charging && bolt && !full;
  const fill = charging ? green : color;
  const digitFill = charging ? color : ink;
  const trackOp = trackOpacity != null
    ? trackOpacity
    : (charging ? DEFAULT_TRACK_CHARGING : DEFAULT_TRACK_PLAIN);

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // empty track
  ctx.globalAlpha = trackOp;
  ctx.fillStyle = color;
  roundRectPath(ctx, 0, 0, b.pillW, b.pillH, b.radius);
  ctx.fill();
  ctx.globalAlpha = 1;

  // charge level
  if (lv > 0) {
    ctx.save();
    roundRectPath(ctx, 0, 0, b.pillW, b.pillH, b.radius);
    ctx.clip();
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, (b.pillW * lv) / 100, b.pillH);
    ctx.restore();
  }

  // nub: track coloured, except at 100 % where it takes the fill colour
  ctx.globalAlpha = full ? 1 : trackOp;
  ctx.fillStyle = full ? fill : color;
  nubPath(ctx, b.nub);
  ctx.fill();
  ctx.globalAlpha = 1;

  // percentage (vector outlines)
  if (digits) {
    const text = String(Math.round(lv));
    const L = b.digitLayout;
    const centerX = showBolt ? L.centerCharging : L.centerPlain;
    drawDigits(ctx, text, centerX, digitFill);
  }

  // charging bolt
  if (showBolt) {
    ctx.fillStyle = color;
    ctx.fill(svgPath(b.bolt.path));
  }
  ctx.restore();
}

/** The whole right-hand cluster in iOS order and spacing: signal, Wi-Fi, battery. */
function drawStatusRight(ctx, {
  x = 0, y = 0, scale = 1, bars = 4, arcs = 3,
  level = 64, charging = true, digits = true, bolt = true, color = '#ffffff',
} = {}) {
  const c = G.composite;
  drawSignal(ctx, { x, y, scale, bars, color });
  drawWifi(ctx, { x: x + c.wifiX * scale, y, scale, arcs, color });
  drawBattery(ctx, { x: x + c.batteryX * scale, y, scale, level, charging, digits, bolt, color });
}


window.IOSStatus = { IOS_STATUS: G, drawSignal, drawWifi, drawBattery, drawStatusRight };
})();
