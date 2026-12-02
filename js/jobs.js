// Deep-clean jobs, suggested from what's in the room.
// A job: { id, key, tool, label, freq, pieceId | itemId, owners }
// Its settings (on/off, how often, who) live in room.jobs[id], set by a parent.
const Jobs = (() => {
  const INK = '#3a2a2a';
  const L = (w = 2.6) => `stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;

  // Tools, on a 60 x 60 grid
  const TOOLS = {
    vacuum: `<rect x="34" y="4" width="6" height="34" rx="3" fill="#9aa7b8" ${L()}/><rect x="30" y="2" width="14" height="7" rx="3" fill="#4a4a5a" ${L(2)}/><path d="M8 44 Q8 34 22 34 L40 34 Q52 34 52 44 L52 48 L8 48 Z" fill="#b9a2ff" ${L()}/><circle cx="16" cy="51" r="5" fill="#4a4a5a" ${L(2)}/><circle cx="44" cy="51" r="5" fill="#4a4a5a" ${L(2)}/>`,
    rag: `<path d="M8 22 Q18 14 30 20 Q42 26 52 18 L54 42 Q42 50 30 44 Q18 38 8 46 Z" fill="#ffd54a" ${L()}/><path d="M14 30 Q22 26 30 30 M30 34 Q40 38 48 32" fill="none" stroke="#e0b030" stroke-width="2.4" stroke-linecap="round"/>`,
    spray: `<rect x="16" y="26" width="24" height="30" rx="6" fill="#7fd8c0" ${L()}/><rect x="22" y="18" width="12" height="9" fill="#fff" ${L(2)}/><path d="M18 18 L18 10 L42 10 L46 16 L34 16 L34 18 Z" fill="#4f8fe0" ${L(2)}/><path d="M50 8 l6 -3 M50 13 l7 0 M50 18 l6 3" ${L(2)}/><path d="M18 34 H38" stroke="#fff" stroke-width="3"/>`,
    trashbag: `<path d="M16 18 Q10 30 12 46 Q14 56 30 56 Q46 56 48 46 Q50 30 44 18 Z" fill="#4a4a5a" ${L()}/><path d="M22 18 L26 8 L30 14 L34 8 L38 18" fill="#4a4a5a" ${L()}/><path d="M20 30 Q30 34 40 28" fill="none" stroke="#8a8a9a" stroke-width="2"/>`,
    mop: `<rect x="28" y="2" width="5" height="40" rx="2.5" fill="#c98b5a" ${L(2.4)}/><path d="M14 42 H46 L50 56 H10 Z" fill="#8fd3ff" ${L()}/><path d="M18 46 V54 M24 46 V55 M30 46 V55 M36 46 V55 M42 46 V54" stroke="#4f8fe0" stroke-width="2"/>`,
    toiletbrush: `<rect x="27" y="2" width="6" height="34" rx="3" fill="#7fd8c0" ${L(2.4)}/><ellipse cx="30" cy="44" rx="11" ry="10" fill="#fff" ${L()}/><path d="M21 40 L17 36 M24 36 L22 31 M30 34 V29 M36 36 L38 31 M39 40 L43 36" ${L(2)}/>`,
    sponge: `<path d="M8 24 Q8 18 14 18 H46 Q52 18 52 24 V42 Q52 48 46 48 H14 Q8 48 8 42 Z" fill="#ffd54a" ${L()}/><path d="M8 26 H52" stroke="#7fd8c0" stroke-width="7"/><g fill="#e0b030"><circle cx="18" cy="36" r="2.5"/><circle cx="30" cy="40" r="2"/><circle cx="42" cy="35" r="2.5"/></g><g fill="#fff" ${L(1.4)}><circle cx="44" cy="10" r="4"/><circle cx="52" cy="14" r="3"/></g>`,
    hands: `<path d="M18 50 L14 26 Q14 22 18 22 Q21 22 21 26 L22 34 L21 14 Q21 10 25 10 Q28 10 28 14 L29 30 L29 10 Q29 6 33 6 Q36 6 36 10 L36 30 L37 14 Q37 10 40 10 Q44 10 44 14 L43 36 Q48 30 52 32 Q54 34 50 40 L42 52 Q38 56 30 56 L24 56 Q20 56 18 50 Z" fill="#f6c9a0" ${L()}/>`,
  };

  const toolSvg = key => `<svg viewBox="0 0 60 60">${TOOLS[key] || ''}</svg>`;

  // How often, by default
  const FREQ = { mop: 'weekly', toilet: 'weekly', sink: 'weekly', mirror: 'weekly', tubscrub: 'weekly', towels: 'daily', tp: 'daily', rugs: 'weekly', tidy: 'daily', makebed: 'daily', laundry: 'daily', vacuum: 'weekly', dust: 'weekly', bedframe: 'weekly', switch: 'weekly', doorknob: 'weekly', trash: 'weekly', recycle: 'weekly' };

  const DUSTY = ['dresser', 'table', 'cubby', 'bookshelf', 'wire', 'wallshelf', 'tower'];

  // Every job this room suggests.
  function suggest(room) {
    const out = [];
    const pieces = room.pieces || [];
    const add = (key, tool, extra) => out.push({ key, tool, freq: FREQ[key], ...extra });
    add('tidy', 'hands', { id: 'tidy' });
    const bath = room.kind === 'bathroom';
    if (bath) {
      add('mop', 'mop', { id: 'mop' });
      const has = test => pieces.some(test);
      if (has(p => p.kind === 'bath' && ['towelbar', 'towelring', 'shower'].includes(p.sub))) add('towels', 'hands', { id: 'towels' });
      if (has(p => (p.kind === 'container' && p.sub === 'tpStand') || (p.kind === 'bath' && p.sub === 'toilet'))) add('tp', 'hands', { id: 'tp' });
      if (has(p => p.kind === 'bath' && /^rug/.test(p.sub))) add('rugs', 'hands', { id: 'rugs' });
    } else {
      add('vacuum', 'vacuum', { id: 'vacuum' });
    }
    if (pieces.some(p => p.kind === 'container' && /^hamper/.test(p.sub))) add('laundry', 'hands', { id: 'laundry' });
    pieces.forEach(p => {
      if (p.kind === 'bed') {
        add('makebed', 'hands', { id: `makebed:${p.id}`, pieceId: p.id });
        add('bedframe', 'rag', { id: `bedframe:${p.id}`, pieceId: p.id });
      }
      if (DUSTY.includes(p.kind) && !p.insideId) add('dust', 'rag', { id: `dust:${p.id}`, pieceId: p.id });
      if (p.kind === 'container' && /^trash/.test(p.sub)) add('trash', 'trashbag', { id: `trash:${p.id}`, pieceId: p.id });
      if (p.kind === 'container' && p.sub === 'recycle') add('recycle', 'trashbag', { id: `recycle:${p.id}`, pieceId: p.id });
      if (p.kind === 'bath' && p.sub === 'toilet') add('toilet', 'toiletbrush', { id: `toilet:${p.id}`, pieceId: p.id });
      if (p.kind === 'vanity' || (p.kind === 'bath' && p.sub === 'pedestal')) add('sink', 'spray', { id: `sink:${p.id}`, pieceId: p.id });
      if (p.kind === 'mirrorcab') add('mirror', 'spray', { id: `mirror:${p.id}`, pieceId: p.id });
      if (p.kind === 'bath' && ['tub', 'tubshower', 'shower'].includes(p.sub)) add('tubscrub', 'sponge', { id: `tubscrub:${p.id}`, pieceId: p.id });
    });
    (room.wallItems || []).forEach(it => {
      if (it.type === 'switch') add('switch', 'spray', { id: `switch:${it.id}`, itemId: it.id });
      if (it.type === 'door') add('doorknob', 'spray', { id: `doorknob:${it.id}`, itemId: it.id });
    });
    return out;
  }

  // A picture of what the job is for (the floor, the bed, the switch...).
  const PLACE = {
    tidy: '🧸', vacuum: `<svg viewBox="0 0 60 60"><rect x="6" y="14" width="48" height="36" rx="4" fill="#f3dfbf" ${L()}/><path d="M6 26 H54 M6 38 H54" stroke="#e0c08a" stroke-width="2"/></svg>`,
    laundry: '🧺',
    mop: `<svg viewBox="0 0 60 60"><rect x="6" y="14" width="48" height="36" rx="4" fill="#eaf7ff" ${L()}/><path d="M22 14 V50 M38 14 V50 M6 26 H54 M6 38 H54" stroke="#bfe3f5" stroke-width="2"/></svg>`,
    towels: typeof ItemArt !== 'undefined' ? ItemArt.svg('towels') : '🧺',
    tp: typeof ItemArt !== 'undefined' ? ItemArt.svg('toiletpaper') : '🧻',
    rugs: `<svg viewBox="0 0 60 60"><rect x="8" y="16" width="44" height="30" rx="6" fill="#b9a2ff" ${L()}/><rect x="13" y="21" width="34" height="20" rx="4" fill="none" stroke="#8a72d8" stroke-width="2" stroke-dasharray="4 3"/></svg>`,
  };

  const LABEL = {
    tidy: 'Tidy the floor', vacuum: 'Vacuum the floor', laundry: 'Dirty clothes to the laundry', makebed: 'Make the bed',
    bedframe: 'Wipe the bed frame', dust: 'Dust it', switch: 'Disinfect the light switch', doorknob: 'Disinfect the doorknob',
    trash: 'Empty the trash', recycle: 'Take out the recycling',
    mop: 'Sweep or mop the floor', toilet: 'Scrub the toilet', sink: 'Wipe the sink and counter', mirror: 'Wipe the mirror',
    tubscrub: 'Scrub the tub or shower', towels: 'Hang up the towels', tp: 'Put out a new toilet paper roll', rugs: 'Shake or wash the rugs',
  };

  const today = () => new Date().toISOString().slice(0, 10);

  // Is a job due? Daily: not done today. Weekly: not done in the last 7 days.
  function isDue(freq, lastDone) {
    if (freq === 'off') return false;
    if (!lastDone) return true;
    if (freq === 'daily') return lastDone.slice(0, 10) !== today();
    return (Date.now() - new Date(lastDone).getTime()) > 6.5 * 24 * 3600 * 1000;
  }

  return { TOOLS, toolSvg, suggest, PLACE, LABEL, isDue, today };
})();
