// The room as a map from above, like looking down from the ceiling.
// Everything is in room units (the same units as furniture, about 7 inches each).
//
// room = {
//   size: { w, d },          how wide and how deep, set by eye
//   view: 0..3,              quarter turns, so the map matches what the child sees
//   wallItems: [ { id, type: 'door' | 'window' | 'switch', wall: 0..3, pos, flip } ],
//   pieces: [ ... place: { x, y, rot } ]   furniture on the map (center point, quarter turns)
// }
// Walls: 0 top, 1 right, 2 bottom, 3 left. pos is how far along the wall (from the top or left end).
// A piece with rot 0 faces down (its back is toward the top wall).
const RoomMap = (() => {
  const INK = '#3a2a2a';
  const S = 20;          // pixels per unit in the map drawing
  const M = 3;           // room around the walls, in units
  const T = 0.7;         // wall thickness
  const ITEM_W = { door: 4.6, window: 5, switch: 0.9, outlet: 0.9 };
  const MIN = 8, MAX = 60;
  const itemW = it => it.w || ITEM_W[it.type];

  // Direction along a wall, and along a turned piece's width.
  const WALL_AXIS = [[1, 0], [0, 1], [-1, 0], [0, -1]];

  // Stretch a door, window or piece by dragging its handle to a point.
  function stretchItem(room, it, x, y) {
    const f = wallFrame(room, it.wall, it.pos);
    const [ax, ay] = WALL_AXIS[it.wall];
    const half = Math.abs((x - f.x) * ax + (y - f.y) * ay);
    const L = wallLength(room, it.wall);
    it.w = Math.round(Math.max(it.type === 'switch' ? 0.6 : 1.5, Math.min(L, half * 2)) * 10) / 10;
    settleWallItem(room, it);
  }

  // ---------- Closets: built into a wall ----------
  // A closet sits on the other side of a wall. Only its doors open into the room.
  // Its place is { wall, pos }: which wall, and how far along it its middle is.

  // Closets placed before this change stood inside the room; move them into their wall.
  function fixClosetPlace(p) {
    const pl = p.place;
    if (!pl || pl.wall != null) return;
    const wall = (pl.rot || 0) % 4;
    p.place = { wall, pos: wall % 2 ? pl.y : pl.x };
  }

  function clampCloset(room, p) {
    fixClosetPlace(p);
    const L = wallLength(room, p.place.wall);
    const half = Furniture.footprint(p).w / 2;
    p.place.pos = half * 2 >= L ? L / 2 : Math.max(half, Math.min(L - half, p.place.pos));
  }

  // Put a closet on the wall nearest to a point.
  function placeCloset(room, p, x, y) {
    const { w, d } = room.size;
    const gaps = [Math.abs(y), Math.abs(w - x), Math.abs(d - y), Math.abs(x)];
    const wall = gaps.indexOf(Math.min(...gaps));
    p.place = { wall, pos: wall % 2 === 0 ? x : y };
    clampCloset(room, p);
  }

  function stretchCloset(room, p, x, y) {
    fixClosetPlace(p);
    const f = wallFrame(room, p.place.wall, p.place.pos);
    const [ax, ay] = WALL_AXIS[p.place.wall];
    const half = Math.abs((x - f.x) * ax + (y - f.y) * ay);
    Furniture.setWidth(p, Math.min(half * 2, wallLength(room, p.place.wall)));
    clampCloset(room, p);
  }

  function closetArt(room, p, selected, dim) {
    fixClosetPlace(p);
    const fr = wallFrame(room, p.place.wall, p.place.pos);
    const { w: fw, d: fd } = Furniture.footprint(p);
    const W = fw * S, D = fd * S, Tp = T * S;
    let o = '';
    // The closet space behind the wall, with its own walls around it
    o += `<rect x="${-W / 2}" y="${-Tp - D}" width="${W}" height="${D}" fill="#fffaf0"/>`;
    o += `<path d="M${-W / 2 - Tp / 2} ${-Tp} V${-Tp - D - Tp / 2} H${W / 2 + Tp / 2} V${-Tp}" fill="none" stroke="${INK}" stroke-width="${Tp}" stroke-linejoin="round"/>`;
    o += `<path d="M${-W / 2 + 10} ${-Tp - D * 0.55} H${W / 2 - 10}" stroke="#a8a8b8" stroke-width="6" stroke-linecap="round"/>`;
    // The opening in the wall, and the closet doors across it
    o += `<rect x="${-W / 2}" y="${-Tp - 2}" width="${W}" height="${Tp + 4}" fill="#fffaf0"/>`;
    o += Furniture.closetDoorTop(p.doors || 'bifold', -W / 2, 0, W);
    const sel = selected
      ? `<rect x="${-W / 2 - 8}" y="${-Tp - D - 8}" width="${W + 16}" height="${D + Tp + 24}" rx="10" fill="none" stroke="#3a86ff" stroke-width="4" stroke-dasharray="10 6"/>`
      : '';
    return `<g class="map-item${dim ? ' dim' : ''}" data-map="piece" data-id="${p.id}" transform="translate(${fr.x * S} ${fr.y * S}) rotate(${fr.a})">` +
      `<rect x="${-W / 2}" y="${-Tp - D}" width="${W}" height="${D + Tp + 16}" fill="transparent"/>` + o + sel + '</g>';
  }

  // ---------- Resizing from a corner that stays put ----------
  // A piece keeps its back-left corner where it is; the side, the front or the corner
  // follows the finger. h: 'w' (side), 'd' (front) or 'c' (corner, both).

  const DEPTH_AXIS = r => WALL_AXIS[(r + 1) % 4];

  function resizeStart(room, p) {
    if (p.kind === 'closet') {
      fixClosetPlace(p);
      const f = Furniture.footprint(p), fr = wallFrame(room, p.place.wall, p.place.pos);
      const a = fr.a * Math.PI / 180;
      return { closet: true, ox: fr.x, oy: fr.y, ax: [Math.cos(a), Math.sin(a)], n: [-Math.sin(a), Math.cos(a)], w0: f.w, d0: f.d, pos0: p.place.pos, wall: p.place.wall };
    }
    const r = (p.place.rot || 0) % 4, f = Furniture.footprint(p);
    const a = WALL_AXIS[r], b = DEPTH_AXIS(r);
    return { a, b, w0: f.w, d0: f.d, x: p.place.x - a[0] * f.w / 2 - b[0] * f.d / 2, y: p.place.y - a[1] * f.w / 2 - b[1] * f.d / 2 };
  }

  function resizePiece(room, p, h, x, y, st) {
    const wide = h !== 'd', deep = h !== 'w' && Furniture.canDeepen(p);
    if (st.closet) {
      const lx = (x - st.ox) * st.ax[0] + (y - st.oy) * st.ax[1];
      const ly = (x - st.ox) * st.n[0] + (y - st.oy) * st.n[1];
      if (wide) Furniture.setWidth(p, Math.max(2, Math.min(lx + st.w0 / 2, wallLength(room, st.wall))));
      if (deep) Furniture.setDepth(p, Math.max(1.5, -ly - T));
      const w = Furniture.footprint(p).w;
      p.place.pos = st.pos0 + [1, 1, -1, -1][st.wall] * (w - st.w0) / 2;
      clampCloset(room, p);
      return;
    }
    const vx = x - st.x, vy = y - st.y;
    if (wide) Furniture.setWidth(p, Math.max(0.8, vx * st.a[0] + vy * st.a[1]));
    if (deep) Furniture.setDepth(p, Math.max(0.8, vx * st.b[0] + vy * st.b[1]));
    const f = Furniture.footprint(p);
    p.place.x = st.x + st.a[0] * f.w / 2 + st.b[0] * f.d / 2;
    p.place.y = st.y + st.a[1] * f.w / 2 + st.b[1] * f.d / 2;
  }

  // Keep a piece inside the room without turning it.
  function clampInside(room, p) {
    if (p.kind === 'closet') { clampCloset(room, p); return; }
    const { w, d } = room.size, pl = p.place, { hx, hy } = halfSize(p);
    pl.x = hx * 2 > w ? w / 2 : Math.max(hx, Math.min(w - hx, pl.x));
    pl.y = hy * 2 > d ? d / 2 : Math.max(hy, Math.min(d - hy, pl.y));
  }

  function stretchPiece(room, p, x, y) {
    if (p.kind === 'closet') { stretchCloset(room, p, x, y); return; }
    const [ax, ay] = WALL_AXIS[(p.place.rot || 0) % 4];
    const half = Math.abs((x - p.place.x) * ax + (y - p.place.y) * ay);
    Furniture.setWidth(p, half * 2);
    settle(room, p);
  }

  const line = (w = 3) => `stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;

  function defaults(room) {
    if (!room.size) room.size = { w: 20, d: 16 };
    if (room.view == null) room.view = 0;
    if (!room.wallItems) room.wallItems = [];
    return room;
  }

  const wallLength = (room, wall) => (wall % 2 === 0 ? room.size.w : room.size.d);

  // A point on a wall, and the turn that makes "along the wall" the x-axis and "into the room" +y.
  function wallFrame(room, wall, pos) {
    const { w, d } = room.size;
    if (wall === 0) return { x: pos, y: 0, a: 0 };
    if (wall === 1) return { x: w, y: pos, a: 90 };
    if (wall === 2) return { x: pos, y: d, a: 180 };
    return { x: 0, y: pos, a: -90 };
  }

  // Half the width and depth of a placed piece, after its turn.
  function halfSize(p) {
    const f = Furniture.footprint(p);
    const r = (p.place && p.place.rot) || 0;
    return r % 2 ? { hx: f.d / 2, hy: f.w / 2 } : { hx: f.w / 2, hy: f.d / 2 };
  }

  // Keep a piece inside the room. Closets and wall shelves always stand against a wall,
  // and anything dropped near a wall turns so its back is against it.
  function settle(room, p) {
    if (p.kind === 'closet') { clampCloset(room, p); return; }
    const { w, d } = room.size;
    const pl = p.place;
    const mustWall = Furniture.onWall(p);
    let { hx, hy } = halfSize(p);
    const gaps = [pl.y - hy, w - (pl.x + hx), d - (pl.y + hy), pl.x - hx];   // top, right, bottom, left
    let wall = gaps.indexOf(Math.min(...gaps));
    if (mustWall || gaps[wall] < 1.6) {
      pl.rot = [0, 1, 2, 3][wall];
      ({ hx, hy } = halfSize(p));
      if (wall === 0) pl.y = hy;
      if (wall === 1) pl.x = w - hx;
      if (wall === 2) pl.y = d - hy;
      if (wall === 3) pl.x = hx;
    }
    pl.x = Math.max(hx, Math.min(w - hx, pl.x));
    pl.y = Math.max(hy, Math.min(d - hy, pl.y));
    // A piece bigger than the room sits in the middle until the room is stretched.
    if (hx * 2 > w) pl.x = w / 2;
    if (hy * 2 > d) pl.y = d / 2;
  }

  // Put a wall item on the wall nearest to a point.
  function settleWallItem(room, item, x, y) {
    const { w, d } = room.size;
    if (x != null) {
      const gaps = [Math.abs(y), Math.abs(w - x), Math.abs(d - y), Math.abs(x)];
      item.wall = gaps.indexOf(Math.min(...gaps));
      item.pos = item.wall % 2 === 0 ? x : y;
    }
    const L = wallLength(room, item.wall);
    const half = itemW(item) / 2;
    item.pos = Math.max(half, Math.min(L - half, item.pos));
  }

  function resize(room, dim, value, pieces) {
    room.size[dim] = Math.round(Math.max(MIN, Math.min(MAX, value)) * 2) / 2;
    room.wallItems.forEach(it => settleWallItem(room, it));
    pieces.forEach(p => { if (p.place) settle(room, p); });
  }

  // ---------- Drawing ----------

  // A round yellow handle with arrows. dir: 'w' (side to side), 'd' (front to back), 'c' (corner).
  // attrs says what it stretches.
  function grip(x, y, attrs, dir = 'w', big = false) {
    const turn = { w: 0, d: 90, c: 45 }[dir];
    return `<g class="map-handle" ${attrs} transform="translate(${x} ${y})">` +
      `<circle r="${S * (big ? 1.4 : 1.1)}" fill="${dir === 'c' ? '#ffb703' : '#ffd54a'}" ${line(3)}/>` +
      `<path d="M-11 0 H11 M-5 -6 L-11 0 L-5 6 M5 -6 L11 0 L5 6" transform="rotate(${turn})" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></g>`;
  }

  function stretchHandle(x, y, id, h = 'w') {
    return grip(x, y, `data-map="stretch" data-id="${id}" data-h="${h}"`, h);
  }

  function bulbMark(x, y) {
    return `<g transform="translate(${x} ${y})"><path d="M0 -9 C-7 -9 -10 -3 -7 2 C-5 5 -4 6 -4 9 L4 9 C4 6 5 5 7 2 C10 -3 7 -9 0 -9Z" fill="#ffd54a" ${line(1.8)}/><rect x="-3.5" y="9" width="7" height="4" rx="1.5" fill="#c9cfd8" ${line(1.4)}/></g>`;
  }

  function plugMark(x, y) {
    return `<g transform="translate(${x} ${y})"><rect x="-6" y="-6" width="12" height="11" rx="3" fill="#9aa7b8" ${line(1.6)}/><path d="M-3 -6 v-4 M3 -6 v-4" stroke="${INK}" stroke-width="2" stroke-linecap="round"/><path d="M0 5 q0 6 6 7" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round"/></g>`;
  }

  function wallItemArt(room, it, selected) {
    const f = wallFrame(room, it.wall, it.pos);
    const w = itemW(it) * S;
    let o = '';
    if (it.type === 'door') {
      const hinge = it.flip ? w / 2 : -w / 2;
      const end = it.flip ? -w / 2 : w / 2;
      o += `<rect x="${-w / 2}" y="${-T * S - 2}" width="${w}" height="${T * S + 4}" fill="#f3dfbf"/>`;
      o += `<path d="M${hinge} 0 L${hinge} ${w} A${w} ${w} 0 0 ${it.flip ? 1 : 0} ${end} 0" fill="#ffffff55" stroke="${INK}" stroke-width="2" stroke-dasharray="7 6"/>`;
      o += `<rect x="${hinge - 4}" y="0" width="8" height="${w}" rx="3" fill="#c98b5a" ${line(2)}/>`;
    } else if (it.type === 'window') {
      o += `<rect x="${-w / 2}" y="${-T * S - 3}" width="${w}" height="${T * S + 6}" rx="3" fill="#bfe8ff" ${line(2)}/>`;
      o += `<path d="M${-w / 2} ${-T * S / 2} L${w / 2} ${-T * S / 2}" stroke="${INK}" stroke-width="2"/>`;
    } else if (it.type === 'outlet') {
      const p = Math.max(w, 18);
      o += `<rect x="${-p / 2}" y="2" width="${p}" height="${p * 1.25}" rx="4" fill="#fff" ${line(2)}/>`;
      o += `<rect x="${-4}" y="${6}" width="2.5" height="6" fill="${INK}"/><rect x="${1.5}" y="${6}" width="2.5" height="6" fill="${INK}"/><circle cx="0" cy="${15}" r="2" fill="${INK}"/>`;
      o += plugMark(0, p * 1.25 + 14);
    } else {
      const p = Math.max(w, 18);
      o += `<rect x="${-p / 2}" y="2" width="${p}" height="${p * 1.25}" rx="4" fill="#fff" ${line(2)}/>`;
      o += `<rect x="${-3}" y="${6}" width="6" height="${p * 0.75}" rx="2" fill="${INK}"/>`;
      o += bulbMark(0, p * 1.25 + 14);
    }
    const hit = it.type === 'door'
      ? `<rect x="${-w / 2}" y="${-T * S - 6}" width="${w}" height="${w + T * S + 6}" fill="transparent"/>`
      : `<rect x="${-w / 2 - 8}" y="${-T * S - 10}" width="${w + 16}" height="${T * S + 40}" fill="transparent"/>`;
    const sel = selected
      ? `<rect x="${-w / 2 - 6}" y="${-T * S - 8}" width="${w + 12}" height="${(it.type === 'door' ? w : 30) + T * S + 14}" rx="8" fill="none" stroke="#3a86ff" stroke-width="4" stroke-dasharray="10 6"/>`
      : '';
    return `<g class="map-item" data-map="wall" data-id="${it.id}" transform="translate(${f.x * S} ${f.y * S}) rotate(${f.a})">${hit}${o}${sel}</g>`;
  }

  function pieceArt(p, selected, dim) {
    const f = Furniture.footprint(p);
    const W = f.w * S, D = f.d * S;
    const { x, y, rot } = p.place;
    const sel = selected
      ? `<rect x="${-W / 2 - 6}" y="${-D / 2 - 6}" width="${W + 12}" height="${D + 16}" rx="10" fill="none" stroke="#3a86ff" stroke-width="4" stroke-dasharray="10 6"/>`
      : '';
    return `<g class="map-item${dim ? ' dim' : ''}" data-map="piece" data-id="${p.id}" transform="translate(${x * S} ${y * S}) rotate(${(rot || 0) * 90})">` +
      `<rect x="${-W / 2}" y="${-D / 2}" width="${W}" height="${D}" fill="transparent"/>` +
      Furniture.topArt(p, S, -W / 2, -D / 2) + sel + '</g>';
  }

  // state: { step, selected }
  function render(room, pieces, state = {}) {
    defaults(room);
    const { w, d } = room.size;
    const r = room.view;
    const deepest = pieces.filter(p => p.place && p.kind === 'closet').reduce((a, p) => Math.max(a, Furniture.footprint(p).d + T + 2.4), 0);
    const m = Math.max(M, deepest);
    const VW = ((r % 2 ? d : w) + 2 * m) * S;
    const VH = ((r % 2 ? w : d) + 2 * m) * S;
    const Wp = w * S, Dp = d * S, Tp = T * S;
    // Where the room's top-left corner sits in the picture
    const th = r * Math.PI / 2;
    const ox = VW / 2 + (-Wp / 2) * Math.cos(th) - (-Dp / 2) * Math.sin(th);
    const oy = VH / 2 + (-Wp / 2) * Math.sin(th) + (-Dp / 2) * Math.cos(th);
    const fr = state.frame;
    let o = fr
      ? `<g id="room-g" transform="translate(${fr.ox} ${fr.oy}) rotate(${r * 90})">`
      : `<g id="room-g" transform="translate(${ox} ${oy}) rotate(${r * 90})">`;
    // Floor
    o += `<rect x="0" y="0" width="${Wp}" height="${Dp}" fill="#f3dfbf"/>`;
    for (let i = 1; i < d; i += 1.6) o += `<path d="M0 ${i * S} L${Wp} ${i * S}" stroke="#e8cfa6" stroke-width="2"/>`;
    // Walls
    o += `<path d="M${-Tp / 2} ${-Tp / 2} H${Wp + Tp / 2} V${Dp + Tp / 2} H${-Tp / 2} Z" fill="none" stroke="${INK}" stroke-width="${Tp}" stroke-linejoin="round"/>`;
    // Closets, behind the walls
    const placed = pieces.filter(p => p.place);
    const dimFurniture = state.step === 1 || state.step === 2;
    placed.filter(p => p.kind === 'closet').forEach(p => {
      o += closetArt(room, p, state.selected === p.id, state.step === 1);
    });
    // Furniture (wall shelves last, they hang above things)
    // Rugs lie under everything; wall pieces sit on top.
    const order = p => (p.kind === 'bath' && /^rug/.test(p.sub) ? 0 : p.kind === 'wallshelf' || p.kind === 'mirrorcab' ? 2 : 1);
    placed.filter(p => p.kind !== 'closet').sort((a, b) => order(a) - order(b)).forEach(p => {
      o += pieceArt(p, state.selected === p.id, dimFurniture);
    });
    // Doors, windows and light switches
    room.wallItems.forEach(it => { o += wallItemArt(room, it, state.selected === it.id); });
    // The stretch handle of whatever is picked
    const pickedItem = room.wallItems.find(it => it.id === state.selected);
    const pickedPiece = placed.find(p => p.id === state.selected);
    if (state.noHandles) {
      // Just showing where something is (a job): no handles.
    } else if (pickedItem) {
      const f = wallFrame(room, pickedItem.wall, pickedItem.pos);
      o += `<g transform="translate(${f.x * S} ${f.y * S}) rotate(${f.a})">${stretchHandle(itemW(pickedItem) * S / 2 + 6, S * 1.2, pickedItem.id)}</g>`;
    } else if (pickedPiece && pickedPiece.kind === 'closet') {
      const fr = wallFrame(room, pickedPiece.place.wall, pickedPiece.place.pos);
      const f = Furniture.footprint(pickedPiece), W = f.w * S, D = f.d * S, id = pickedPiece.id;
      o += `<g transform="translate(${fr.x * S} ${fr.y * S}) rotate(${fr.a})">` +
        stretchHandle(W / 2 + 10, -T * S - D / 2, id, 'w') + stretchHandle(0, -T * S - D - 10, id, 'd') + stretchHandle(W / 2 + 10, -T * S - D - 10, id, 'c') + '</g>';
    } else if (pickedPiece && Furniture.canStretch(pickedPiece)) {
      const f = Furniture.footprint(pickedPiece), W = f.w * S, D = f.d * S, id = pickedPiece.id;
      const { x, y, rot } = pickedPiece.place;
      const deep = Furniture.canDeepen(pickedPiece);
      o += `<g transform="translate(${x * S} ${y * S}) rotate(${(rot || 0) * 90})">` +
        stretchHandle(W / 2 + 10, 0, id, 'w') +
        (deep ? stretchHandle(0, D / 2 + 10, id, 'd') + stretchHandle(W / 2 + 10, D / 2 + 10, id, 'c') : '') + '</g>';
    }
    // Handles to stretch the room (step 1)
    if (state.step === 1) {
      o += grip(Wp + Tp / 2, Dp / 2, 'data-map="handle" data-dim="w"', 'w', true);
      o += grip(Wp / 2, Dp + Tp / 2, 'data-map="handle" data-dim="d"', 'd', true);
      o += grip(Wp + Tp / 2, Dp + Tp / 2, 'data-map="handle" data-dim="c"', 'c', true);
    }
    o += '</g>';
    // Placing furniture (step 3): trim the empty edge on sides with no closet behind the wall.
    let vb = `0 0 ${VW} ${VH}`;
    if (state.step === 3) {
      const side = [1.2, 1.2, 1.2, 1.2];   // top, right, bottom, left on screen
      pieces.filter(p => p.place && p.kind === 'closet').forEach(p => {
        const k = ((p.place.wall || 0) + r) % 4;
        side[k] = Math.max(side[k], Furniture.footprint(p).d + T + 2.4);
      });
      // Keep anything that pokes past a wall in view.
      pieces.filter(p => p.place && p.kind !== 'closet' && p.place.x != null).forEach(p => {
        const f = Furniture.footprint(p), turned = (p.place.rot || 0) % 2;
        const hw = (turned ? f.d : f.w) / 2, hd = (turned ? f.w : f.d) / 2;
        const out = [hd - p.place.y, p.place.x + hw - w, p.place.y + hd - d, hw - p.place.x];
        out.forEach((o, wall) => { const k = (wall + r) % 4; if (o > 0) side[k] = Math.min(m, Math.max(side[k], o + 0.6)); });
      });
      const cut = side.map(x => (m - x) * S);
      vb = `${cut[3]} ${cut[0]} ${VW - cut[1] - cut[3]} ${VH - cut[0] - cut[2]}`;
    }
    if (fr) vb = fr.vb;
    return `<svg id="map-svg" class="map-svg" viewBox="${vb}" data-ox="${ox}" data-oy="${oy}" ${fr ? 'style="overflow:visible"' : ''} xmlns="http://www.w3.org/2000/svg">${o}</svg>`;
  }

  // A small picture for the tray: the door, a window or the light switch.
  function itemIcon(type) {
    if (type === 'door') {
      return `<svg viewBox="0 0 60 60"><rect x="4" y="6" width="52" height="8" fill="${INK}"/><rect x="12" y="4" width="36" height="12" fill="#f3dfbf"/>` +
        `<path d="M12 10 L12 46 A36 36 0 0 0 48 10" fill="#fff8" stroke="${INK}" stroke-width="2" stroke-dasharray="5 4"/><rect x="9" y="10" width="6" height="36" rx="2" fill="#c98b5a" stroke="${INK}" stroke-width="2"/></svg>`;
    }
    if (type === 'window') {
      return `<svg viewBox="0 0 60 60"><rect x="6" y="10" width="48" height="40" rx="4" fill="#bfe8ff" stroke="${INK}" stroke-width="3"/><path d="M30 10 V50 M6 30 H54" stroke="${INK}" stroke-width="3"/></svg>`;
    }
    if (type === 'outlet') {
      const face = (cx, cy) => `<rect x="${cx - 9}" y="${cy - 9}" width="18" height="18" rx="6" fill="#eef1f5" ${line(1.6)}/><rect x="${cx - 5}" y="${cy - 5}" width="2.4" height="6" fill="${INK}"/><rect x="${cx + 2.6}" y="${cy - 5}" width="2.4" height="6" fill="${INK}"/><circle cx="${cx}" cy="${cy + 5}" r="1.8" fill="${INK}"/>`;
      return `<svg viewBox="0 0 60 60"><rect x="16" y="6" width="28" height="48" rx="7" fill="#fff" ${line(2.5)}/>${face(30, 19)}${face(30, 41)}</svg>`;
    }
    return `<svg viewBox="0 0 60 60"><rect x="8" y="8" width="30" height="44" rx="7" fill="#fff" ${line(2.5)}/><rect x="18" y="18" width="10" height="24" rx="3" fill="#eef1f5" ${line(1.8)}/><rect x="20" y="19" width="6" height="11" rx="2" fill="#fff" ${line(1.6)}/>` +
      `<g transform="translate(46 22)"><path d="M0 -10 C-8 -10 -11 -3 -8 2 C-6 5 -5 7 -5 10 L5 10 C5 7 6 5 8 2 C11 -3 8 -10 0 -10Z" fill="#ffd54a" ${line(2)}/><rect x="-4" y="10" width="8" height="5" rx="2" fill="#c9cfd8" ${line(1.6)}/></g></svg>`;
  }

  return { resizeStart, resizePiece, clampInside, S, defaults, render, settle, settleWallItem, resize, halfSize, itemIcon, ITEM_W, itemW, wallLength, MIN, MAX, stretchItem, stretchPiece, placeCloset };
})();
