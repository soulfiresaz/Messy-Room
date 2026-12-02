// Front-view drawings of bathroom pieces. x, y, w, h: the box the piece fills, in pixels.
// Each piece's color (c) is its main color; fixtures default to white.
const BathArt = (() => {
  const INK = '#3a2a2a';
  const line = (w = 3) => `stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
  const rect = (x, y, w, h, fill, rx = 6, lw = 3, extra = '') =>
    `<rect x="${x}" y="${y}" width="${Math.max(0, w)}" height="${Math.max(0, h)}" rx="${rx}" fill="${fill}" ${line(lw)} ${extra}/>`;
  function shade(h, a) { const n = parseInt(h.slice(1), 16); const f = c => Math.max(0, Math.min(255, Math.round(a < 0 ? c * (1 + a) : c + (255 - c) * a))); return '#' + [n >> 16, n >> 8 & 255, n & 255].map(f).map(v => v.toString(16).padStart(2, '0')).join(''); }
  const CHROME = '#c9cfd8', GLASS = '#cfeeff', WATER = '#9fdcff';

  const faucet = (cx, y, s) => `<path d="M${cx - s} ${y} V${y - s * 1.6} Q${cx - s} ${y - s * 2.4} ${cx} ${y - s * 2.4} Q${cx + s * 1.4} ${y - s * 2.4} ${cx + s * 1.4} ${y - s * 1.4}" fill="none" stroke="${INK}" stroke-width="${s * 0.9 + 3}" stroke-linecap="round"/>` +
    `<path d="M${cx - s} ${y} V${y - s * 1.6} Q${cx - s} ${y - s * 2.4} ${cx} ${y - s * 2.4} Q${cx + s * 1.4} ${y - s * 2.4} ${cx + s * 1.4} ${y - s * 1.4}" fill="none" stroke="${CHROME}" stroke-width="${s * 0.9}" stroke-linecap="round"/>`;

  function showerHead(x, y, k = 1) {
    const L = 30 * k;
    return `<path d="M${x} ${y} H${x + L}" stroke="${INK}" stroke-width="${8 * k}" stroke-linecap="round"/><path d="M${x} ${y} H${x + L}" stroke="${CHROME}" stroke-width="${4.5 * k}" stroke-linecap="round"/>` +
      `<path d="M${x + L - 12 * k} ${y + 4 * k} Q${x + L} ${y - 6 * k} ${x + L + 12 * k} ${y + 4 * k} Z" fill="${CHROME}" ${line(2.5)}/>` +
      [-8, 0, 8].map(d => `<path d="M${x + L + d * k} ${y + 9 * k} l${d * 0.3 * k} ${8 * k}" stroke="${WATER}" stroke-width="${3 * k}" stroke-linecap="round"/>`).join('');
  }

  function toilet(c, x, y, w, h) {
    let o = '';
    o += rect(x + w * 0.14, y + h * 0.06, w * 0.72, h * 0.34, c, 8);                    // tank
    o += rect(x + w * 0.09, y, w * 0.82, h * 0.09, shade(c, -0.06), 6);                 // tank lid
    o += rect(x + w * 0.2, y + h * 0.15, w * 0.14, h * 0.04, CHROME, 3, 2);             // handle
    o += `<path d="M${x + w * 0.05} ${y + h * 0.5} Q${x + w * 0.08} ${y + h * 0.8} ${x + w * 0.32} ${y + h * 0.82} L${x + w * 0.27} ${y + h} L${x + w * 0.73} ${y + h} L${x + w * 0.68} ${y + h * 0.82} Q${x + w * 0.92} ${y + h * 0.8} ${x + w * 0.95} ${y + h * 0.5} Z" fill="${c}" ${line()}/>`;
    o += rect(x, y + h * 0.4, w, h * 0.11, shade(c, -0.08), 10);                         // seat
    return o;
  }

  function pedestalSink(c, x, y, w, h) {
    let o = '';
    o += `<path d="M${x + w * 0.36} ${y + h * 0.4} L${x + w * 0.42} ${y + h * 0.94} L${x + w * 0.58} ${y + h * 0.94} L${x + w * 0.64} ${y + h * 0.4} Z" fill="${c}" ${line()}/>`;
    o += rect(x + w * 0.3, y + h * 0.93, w * 0.4, h * 0.07, shade(c, -0.06), 6);
    o += `<path d="M${x} ${y + h * 0.22} H${x + w} Q${x + w} ${y + h * 0.44} ${x + w / 2} ${y + h * 0.46} Q${x} ${y + h * 0.44} ${x} ${y + h * 0.22} Z" fill="${c}" ${line()}/>`;
    o += faucet(x + w / 2, y + h * 0.22, Math.max(4, w * 0.06));
    return o;
  }

  // The sink and faucet on top of a vanity cabinet (the cabinet is drawn like a dresser).
  function vanityTop(c, x, y, w) {
    return rect(x - 6, y - 10, w + 12, 14, c, 4) +
      `<ellipse cx="${x + w / 2}" cy="${y - 10}" rx="${w * 0.26}" ry="5" fill="${shade(c, -0.15)}" ${line(2)}/>` +
      faucet(x + w / 2, y - 12, Math.max(4, w * 0.035));
  }

  function bathtub(c, x, y, w, h, shower) {
    let o = '';
    const ty = shower ? y + h - Math.min(h * 0.38, 2.2 * 36) : y;
    const th = y + h - ty;
    if (shower) {
      // Shower head, rod and an open curtain
      o += `<path d="M${x - 4} ${y + 4} H${x + w + 4}" ${line(5)}/>`;
      o += showerHead(x, y + h * 0.16);
      o += `<path d="M${x + w * 0.62} ${y + 4} Q${x + w * 0.7} ${ty - 30} ${x + w * 0.66} ${ty + 8} L${x + w} ${ty + 8} L${x + w} ${y + 4} Z" fill="${c}" ${line(2.5)}/>`;
      o += `<path d="M${x + w * 0.72} ${y + 8} Q${x + w * 0.76} ${ty - 40} ${x + w * 0.74} ${ty + 4} M${x + w * 0.84} ${y + 8} V${ty + 4}" stroke="${INK}" stroke-width="1.6" opacity=".4" fill="none"/>`;
      for (let i = 0; i < 6; i++) o += `<circle cx="${x + w * 0.64 + i * w * 0.07}" cy="${y + 4}" r="4" fill="none" ${line(2)}/>`;
    }
    o += `<path d="M${x} ${ty + th * 0.12} H${x + w} L${x + w - th * 0.12} ${ty + th * 0.85} Q${x + w - th * 0.14} ${ty + th * 0.92} ${x + w - th * 0.3} ${ty + th * 0.92} H${x + th * 0.3} Q${x + th * 0.14} ${ty + th * 0.92} ${x + th * 0.12} ${ty + th * 0.85} Z" fill="${shower ? '#ffffff' : c}" ${line()}/>`;
    o += rect(x - 4, ty + th * 0.04, w + 8, th * 0.12, shade(shower ? '#ffffff' : c, -0.06), 8);
    o += rect(x + th * 0.2, ty + th * 0.9, th * 0.14, th * 0.1, CHROME, 3, 2) + rect(x + w - th * 0.34, ty + th * 0.9, th * 0.14, th * 0.1, CHROME, 3, 2);
    if (!shower) o += faucet(x + w * 0.12, ty + th * 0.04, Math.max(4, th * 0.06));
    return o;
  }

  // A shower with glass doors; the doors have a towel bar.
  function shower(c, x, y, w, h) {
    let o = '';
    o += rect(x, y, w, h, '#f4f7fb', 6);                                                   // the wall behind
    o += rect(x, y + h - 14, w, 14, '#ffffff', 4);                                          // the low step
    o += showerHead(x + 3, y + 14, 0.8);
    // Two glass doors in a frame
    const fy = y + 40, fh = h - 54;
    o += rect(x + 4, fy, w / 2 - 6, fh, GLASS, 4, 3, 'fill-opacity=".75"') + rect(x + w / 2 + 2, fy, w / 2 - 6, fh, GLASS, 4, 3, 'fill-opacity=".75"');
    o += `<path d="M${x + 16} ${fy + 20} L${x + 36} ${fy + 50} M${x + w / 2 + 14} ${fy + 20} L${x + w / 2 + 34} ${fy + 50}" stroke="#fff" stroke-width="5" stroke-linecap="round"/>`;
    // Towel bar across the doors, with a towel
    const by = fy + fh * 0.42;
    o += `<path d="M${x + w * 0.14} ${by} H${x + w * 0.86}" stroke="${INK}" stroke-width="9" stroke-linecap="round"/><path d="M${x + w * 0.14} ${by} H${x + w * 0.86}" stroke="${CHROME}" stroke-width="5" stroke-linecap="round"/>`;
    o += rect(x + w * 0.22, by - 4, w * 0.3, fh * 0.32, c, 4);
    o += `<path d="M${x + w * 0.22} ${by + fh * 0.26} H${x + w * 0.52}" stroke="${shade(c, -0.2)}" stroke-width="3"/>`;
    return o;
  }

  function mirrorCabinet(c, x, y, w, h) {
    return rect(x, y, w, h, c, 8) + rect(x + 8, y + 8, w - 16, h - 16, GLASS, 6, 2.5) +
      `<path d="M${x + 20} ${y + 24} L${x + 34} ${y + 46} M${x + 20} ${y + 40} L${x + 28} ${y + 52}" stroke="#fff" stroke-width="5" stroke-linecap="round"/>` +
      `<circle cx="${x + w - 16}" cy="${y + h / 2}" r="4" fill="${shade(c, -0.35)}" ${line(2)}/>`;
  }

  // Shelves that stand over the toilet: two legs and open shelves near the top.
  function overToilet(c, x, y, w, h, n = 3) {
    let o = '';
    o += rect(x, y, 10, h, c, 4) + rect(x + w - 10, y, 10, h, c, 4);
    const gap = h * 0.55 / n;
    for (let i = 0; i < n; i++) o += rect(x + 4, y + (i + 1) * gap - 4, w - 8, 10, shade(c, -0.08), 3);
    return o;
  }

  function towelBar(c, x, y, w, h, towel = '#8fd3ff') {
    return `<circle cx="${x + 6}" cy="${y + 8}" r="6" fill="${CHROME}" ${line(2)}/><circle cx="${x + w - 6}" cy="${y + 8}" r="6" fill="${CHROME}" ${line(2)}/>` +
      `<path d="M${x + 6} ${y + 8} H${x + w - 6}" stroke="${INK}" stroke-width="8" stroke-linecap="round"/><path d="M${x + 6} ${y + 8} H${x + w - 6}" stroke="${CHROME}" stroke-width="4" stroke-linecap="round"/>` +
      rect(x + w * 0.2, y + 4, w * 0.6, h - 6, towel, 4) + `<path d="M${x + w * 0.2} ${y + h - 18} H${x + w * 0.8}" stroke="${shade(towel, -0.2)}" stroke-width="3"/>`;
  }

  function towelRing(c, x, y, w, h, towel = '#ffb3d1') {
    const r = w * 0.32;
    return rect(x + w / 2 - 8, y, 16, 12, CHROME, 4, 2) +
      `<circle cx="${x + w / 2}" cy="${y + 12 + r}" r="${r}" fill="none" stroke="${INK}" stroke-width="8"/><circle cx="${x + w / 2}" cy="${y + 12 + r}" r="${r}" fill="none" stroke="${CHROME}" stroke-width="4"/>` +
      `<path d="M${x + w / 2 - r * 0.95} ${y + 12 + r * 1.75} Q${x + w / 2} ${y + 12 + r * 2.25} ${x + w / 2 + r * 0.95} ${y + 12 + r * 1.75} L${x + w * 0.92} ${y + h} L${x + w * 0.08} ${y + h} Z" fill="${towel}" ${line(2.5)}/>` +
      `<path d="M${x + w * 0.12} ${y + h - 12} H${x + w * 0.88}" stroke="${shade(towel, -0.2)}" stroke-width="3"/>`;
  }

  function wallBasket(c, x, y, w, h) {
    let o = `<path d="M${x + w * 0.2} ${y + h * 0.2} L${x + w / 2} ${y} L${x + w * 0.8} ${y + h * 0.2}" fill="none" ${line(2.5)}/><circle cx="${x + w / 2}" cy="${y + 2}" r="3" fill="${INK}"/>`;
    o += `<path d="M${x} ${y + h * 0.22} H${x + w} L${x + w * 0.88} ${y + h} H${x + w * 0.12} Z" fill="${c}" ${line()}/>`;
    o += rect(x + w * 0.2, y + h * 0.08, w * 0.6, h * 0.2, '#ffffff', 5, 2) + rect(x + w * 0.3, y + h * 0.02, w * 0.5, h * 0.2, '#8fd3ff', 5, 2);
    for (let r = 0; r < 3; r++) o += `<path d="M${x + 6} ${y + h * (0.42 + r * 0.18)} H${x + w - 6}" stroke="${shade(c, -0.2)}" stroke-width="3"/>`;
    return o;
  }

  // A wire caddy that hangs from the shower head.
  function caddy(c, x, y, w, h, n = 2) {
    let o = `<path d="M${x + w / 2} ${y} V${y + 16} M${x + w * 0.2} ${y + 30} L${x + w / 2} ${y + 14} L${x + w * 0.8} ${y + 30}" fill="none" stroke="${c}" stroke-width="4" stroke-linecap="round"/>`;
    o += `<path d="M${x + w * 0.1} ${y + 30} V${y + h} M${x + w * 0.9} ${y + 30} V${y + h}" stroke="${c}" stroke-width="4"/>`;
    const sh = (h - 30) / n;
    for (let i = 0; i < n; i++) {
      const by = y + 30 + (i + 1) * sh - 4;
      o += `<path d="M${x} ${by} H${x + w} M${x} ${by - sh * 0.4} H${x + w}" stroke="${c}" stroke-width="4" stroke-linecap="round"/>`;
      for (let k = 1; k < 6; k++) o += `<path d="M${x + w * k / 6} ${by - sh * 0.4} V${by}" stroke="${c}" stroke-width="2.5"/>`;
      const bh = sh * 0.75;
      o += rect(x + w * 0.16, by - bh, w * 0.22, bh, i ? '#ffb3d1' : '#7fd8c0', 5, 2) + rect(x + w * 0.21, by - bh - 6, w * 0.12, 7, '#fff', 2, 2);
      o += rect(x + w * 0.5, by - bh * 0.8, w * 0.3, bh * 0.8, i ? '#ffd54a' : '#b9a2ff', 5, 2);
      o += `<path d="M${x} ${by} H${x + w} M${x} ${by - sh * 0.4} H${x + w}" stroke="${c}" stroke-width="4" stroke-linecap="round"/>`;
    }
    return o;
  }

  function tpStand(c, x, y, w, h) {
    let o = rect(x + w / 2 - 5, y + 10, 10, h - 18, c, 4);
    o += `<ellipse cx="${x + w / 2}" cy="${y + h - 6}" rx="${w / 2}" ry="7" fill="${c}" ${line()}/>`;
    o += rect(x + w / 2 - 8, y, 16, 12, shade(c, -0.15), 5);
    // Two spare rolls on the post and one on the arm
    for (const ry of [0.22, 0.47]) {
      o += rect(x - 4, y + h * ry, w + 8, h * 0.23, '#ffffff', 10);
      o += `<path d="M${x + 2} ${y + h * (ry + 0.08)} H${x + w - 2} M${x + 2} ${y + h * (ry + 0.15)} H${x + w - 2}" stroke="#e4e4ec" stroke-width="2"/>`;
    }
    return o;
  }

  // A rug, seen from the front it is just a soft mat with fringe.
  function rug(c, x, y, w, h, round = false) {
    if (round) return `<ellipse cx="${x + w / 2}" cy="${y + h / 2}" rx="${w / 2}" ry="${h / 2}" fill="${c}" ${line()}/><ellipse cx="${x + w / 2}" cy="${y + h / 2}" rx="${w / 2 - 10}" ry="${h / 2 - 8}" fill="none" stroke="${shade(c, -0.2)}" stroke-width="3" stroke-dasharray="6 5"/>`;
    let o = rect(x + 6, y, w - 12, h, c, 10) + rect(x + 14, y + 8, w - 28, h - 16, 'none', 8, 3, `stroke="${shade(c, -0.2)}" stroke-dasharray="6 5"`);
    for (let i = 0; i < 6; i++) o += `<path d="M${x + 6} ${y + 6 + i * (h - 12) / 5} H${x} M${x + w - 6} ${y + 6 + i * (h - 12) / 5} H${x + w}" ${line(2)}/>`;
    return o;
  }

  return { INK, shade, toilet, pedestalSink, vanityTop, bathtub, shower, mirrorCabinet, overToilet, towelBar, towelRing, wallBasket, caddy, tpStand, rug };
})();
