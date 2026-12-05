'use strict';

(function () {
  const SUIT_CH = ['♠', '♥', '♦', '♣'];
  const RANK_CH = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const RANK_NAME = ['', 'Ace', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'Jack', 'Queen', 'King'];
  const SUIT_NAME = ['spades', 'hearts', 'diamonds', 'clubs'];
  const red = s => s === 1 || s === 2;
  const last = a => a[a.length - 1];
  const ids = (prefix, n) => Array.from({ length: n }, (_, i) => prefix + i);

  function makeDeck(suits, copies) {
    const out = [];
    let id = 0;
    for (let k = 0; k < copies; k++)
      for (const s of suits)
        for (let r = 1; r <= 13; r++) out.push({ id: id++, s, r, up: false });
    return shuffle(out);
  }

  // Face-up, descending, alternating colours (Klondike / FreeCell)
  function isAltRun(p, idx) {
    for (let i = idx; i < p.length; i++) {
      if (!p[i].up) return false;
      if (i > idx && (red(p[i - 1].s) === red(p[i].s) || p[i - 1].r !== p[i].r + 1)) return false;
    }
    return idx < p.length;
  }
  // Face-up, descending, same suit (Spider)
  function isSuitRun(p, idx) {
    for (let i = idx; i < p.length; i++) {
      if (!p[i].up) return false;
      if (i > idx && (p[i - 1].s !== p[i].s || p[i - 1].r !== p[i].r + 1)) return false;
    }
    return idx < p.length;
  }
  function foundationOk(cards, top) {
    if (cards.length !== 1) return false;
    const c = cards[0];
    return top ? top.s === c.s && c.r === top.r + 1 : c.r === 1;
  }
  function flipTops(st) {
    for (const id in st.piles) {
      if (id[0] !== 't') continue;
      const t = last(st.piles[id]);
      if (t && !t.up) t.up = true;
    }
  }
  function tableauOrder(st, tabs) {
    // Non-empty columns first, then empty ones.
    return tabs.filter(x => st.piles[x].length).concat(tabs.filter(x => !st.piles[x].length));
  }

  // ---------------- Klondike ----------------
  const Klondike = {
    cols: 7,
    deal() {
      const d = makeDeck([0, 1, 2, 3], 1);
      const P = { stock: [], waste: [] };
      ids('f', 4).forEach(f => P[f] = []);
      for (let i = 0; i < 7; i++) {
        P['t' + i] = [];
        for (let j = 0; j <= i; j++) {
          const c = d.pop();
          c.up = j === i;
          P['t' + i].push(c);
        }
      }
      P.stock = d;
      return P;
    },
    layout(o) {
      return [
        { id: 'stock', kind: 'stock', col: 0, row: 0, label: '↻' },
        { id: 'waste', kind: 'waste', col: 1, row: 0, fan: o.draw === 3 ? 'right' : null },
        ...ids('f', 4).map((id, i) => ({ id, kind: 'foundation', col: 3 + i, row: 0, label: 'A' })),
        ...ids('t', 7).map((id, i) => ({ id, kind: 'tableau', col: i, row: 1, label: 'K' })),
      ];
    },
    canPick(st, id, idx) {
      const p = st.piles[id];
      if (!p[idx] || !p[idx].up || id === 'stock') return false;
      if (id[0] === 't') return isAltRun(p, idx);
      return idx === p.length - 1;
    },
    canDrop(st, cards, from, to) {
      const top = last(st.piles[to]);
      const c = cards[0];
      if (to[0] === 'f') return foundationOk(cards, top);
      if (to[0] === 't') return top ? top.up && red(top.s) !== red(c.s) && top.r === c.r + 1 : c.r === 13;
      return false;
    },
    stock(st, o) {
      const P = st.piles;
      if (P.stock.length) {
        for (let i = 0; i < o.draw && P.stock.length; i++) {
          const c = P.stock.pop();
          c.up = true;
          P.waste.push(c);
        }
        return true;
      }
      if (P.waste.length) {
        P.stock = P.waste.reverse();
        P.stock.forEach(c => c.up = false);
        P.waste = [];
        return true;
      }
      return false;
    },
    after: flipTops,
    targets(st, cards) {
      return (cards.length === 1 ? ids('f', 4) : []).concat(tableauOrder(st, ids('t', 7)));
    },
    canFinish(st) {
      const P = st.piles;
      return !P.stock.length && !P.waste.length && ids('t', 7).every(t => P[t].every(c => c.up));
    },
    won(st) { return ids('f', 4).every(f => st.piles[f].length === 13); },
    help: [
      'Goal: build four piles at the top right, one per suit, from Ace up to King.',
      'In the seven columns, stack cards downward in alternating colors (red on black, black on red).',
      'Only a King can go into an empty column.',
      'Tap the deck at the top left to turn over new cards. When it runs out, tap it again to start over.',
      'Tap a card to move it to the best spot automatically, or drag it where you want it.',
    ],
  };

  // ---------------- Spider ----------------
  const Spider = {
    cols: 10,
    deal(o) {
      const suits = o.suits === 1 ? [0] : o.suits === 2 ? [0, 1] : [0, 1, 2, 3];
      const d = makeDeck(suits, 8 / suits.length);
      const P = {};
      ids('f', 8).forEach(f => P[f] = []);
      ids('t', 10).forEach(t => P[t] = []);
      for (let i = 0; i < 54; i++) P['t' + (i % 10)].push(d.pop());
      flipTops({ piles: P });
      P.stock = d;
      return P;
    },
    layout() {
      return [
        ...ids('f', 8).map((id, i) => ({ id, kind: 'foundation', col: i, row: 0 })),
        { id: 'stock', kind: 'stock', col: 9, row: 0 },
        ...ids('t', 10).map((id, i) => ({ id, kind: 'tableau', col: i, row: 1 })),
      ];
    },
    canPick(st, id, idx) { return id[0] === 't' && isSuitRun(st.piles[id], idx); },
    canDrop(st, cards, from, to) {
      if (to[0] !== 't') return false;
      const top = last(st.piles[to]);
      return !top || (top.up && top.r === cards[0].r + 1);
    },
    stock(st) {
      const P = st.piles;
      if (!P.stock.length) return false;
      for (let i = 0; i < 10 && P.stock.length; i++) {
        const c = P.stock.pop();
        c.up = true;
        P['t' + i].push(c);
      }
      return true;
    },
    after(st) {
      const P = st.piles;
      for (const t of ids('t', 10)) {
        const p = P[t];
        const start = p.length - 13;
        if (start >= 0 && p[start].r === 13 && isSuitRun(p, start)) {
          const f = ids('f', 8).find(x => !P[x].length);
          P[f] = p.splice(start);
        }
      }
      flipTops(st);
    },
    targets(st, cards, from) {
      const c = cards[0];
      const score = t => {
        const top = last(st.piles[t]);
        if (!top) return 3;
        if (top.r !== c.r + 1) return 9;
        return top.s === c.s ? 1 : 2;
      };
      return ids('t', 10).filter(t => t !== from && score(t) < 9).sort((a, b) => score(a) - score(b));
    },
    canFinish() { return false; },
    won(st) { return ids('f', 8).every(f => st.piles[f].length === 13); },
    help: [
      'Goal: clear all the cards by building full runs from King down to Ace in the same suit. Finished runs are removed automatically.',
      'You can place a card on any card one higher (a 6 on any 7), but only same-suit runs can be moved together.',
      'Any card or run can go into an empty column.',
      'Tap the deck at the top right to deal one new card onto every column.',
      'Tap a card to move it to the best spot automatically, or drag it where you want it.',
    ],
  };

  // ---------------- FreeCell ----------------
  const FreeCell = {
    cols: 8,
    deal() {
      const d = makeDeck([0, 1, 2, 3], 1);
      const P = {};
      ids('c', 4).forEach(c => P[c] = []);
      ids('f', 4).forEach(f => P[f] = []);
      ids('t', 8).forEach(t => P[t] = []);
      d.forEach((c, i) => { c.up = true; P['t' + (i % 8)].push(c); });
      return P;
    },
    layout() {
      return [
        ...ids('c', 4).map((id, i) => ({ id, kind: 'cell', col: i, row: 0 })),
        ...ids('f', 4).map((id, i) => ({ id, kind: 'foundation', col: 4 + i, row: 0, label: 'A' })),
        ...ids('t', 8).map((id, i) => ({ id, kind: 'tableau', col: i, row: 1 })),
      ];
    },
    canPick(st, id, idx) {
      const p = st.piles[id];
      if (id[0] === 't') return isAltRun(p, idx);
      return p.length > 0 && idx === p.length - 1;
    },
    canDrop(st, cards, from, to) {
      const P = st.piles;
      const top = last(P[to]);
      const c = cards[0];
      if (to[0] === 'c') return cards.length === 1 && !top;
      if (to[0] === 'f') return foundationOk(cards, top);
      if (to[0] === 't') {
        if (top && !(red(top.s) !== red(c.s) && top.r === c.r + 1)) return false;
        const freeCells = ids('c', 4).filter(x => !P[x].length).length;
        const emptyCols = ids('t', 8).filter(x => x !== to && x !== from && !P[x].length).length;
        return cards.length <= (freeCells + 1) * Math.pow(2, emptyCols);
      }
      return false;
    },
    stock() { return false; },
    after() {},
    targets(st, cards) {
      const one = cards.length === 1;
      return (one ? ids('f', 4) : []).concat(tableauOrder(st, ids('t', 8)), one ? ids('c', 4) : []);
    },
    canFinish(st) {
      return ids('t', 8).every(t => {
        const p = st.piles[t];
        for (let i = 1; i < p.length; i++) if (p[i - 1].r < p[i].r) return false;
        return true;
      });
    },
    won(st) { return ids('f', 4).every(f => st.piles[f].length === 13); },
    help: [
      'Goal: build four piles at the top right, one per suit, from Ace up to King.',
      'All cards are face up. The four spaces at the top left are free cells — each can hold one card while you work.',
      'In the columns, stack cards downward in alternating colors.',
      'You can move a group of cards at once if there are enough free cells and empty columns to help.',
      'Tap a card to move it to the best spot automatically, or drag it where you want it.',
    ],
  };

  const VARIANTS = {
    'klondike-1': { label: 'Klondike · Draw 1', game: Klondike, opts: { draw: 1 } },
    'klondike-3': { label: 'Klondike · Draw 3', game: Klondike, opts: { draw: 3 } },
    'spider-1':   { label: 'Spider · 1 Suit',   game: Spider,   opts: { suits: 1 } },
    'spider-2':   { label: 'Spider · 2 Suits',  game: Spider,   opts: { suits: 2 } },
    'spider-4':   { label: 'Spider · 4 Suits',  game: Spider,   opts: { suits: 4 } },
    'freecell':   { label: 'FreeCell',          game: FreeCell, opts: {} },
  };

  // ---------------- engine ----------------
  let st = null;             // {variant, piles, moves, won}
  let undoStack = [];
  let board, variantSel, undoBtn, finishBtn, statusEl;
  let L = null;              // last layout: {cw, ch, piles: {id: {x, y, w, bottom}}}
  const cardEls = new Map();
  const slotEls = new Map();
  let drag = null, busy = false, visible = false;

  const V = () => VARIANTS[st.variant];
  const G = () => V().game;

  function save() { Store.set('solitaire', { st, undo: undoStack.slice(-30) }); }

  function snapshot() { return JSON.stringify({ piles: st.piles, moves: st.moves }); }

  function newGame(variant) {
    const v = VARIANTS[variant];
    st = { variant, piles: v.game.deal(v.opts), moves: 0, won: false };
    undoStack = [];
    Store.set('solitaire:last', variant);
    resetBoard();
    save();
    render();
  }

  function resetBoard() {
    board.innerHTML = '';
    cardEls.clear();
    slotEls.clear();
    variantSel.value = st.variant;
  }

  function cardEl(c) {
    let e = cardEls.get(c.id);
    if (!e) {
      e = h('div', { class: 'card' + (red(c.s) ? ' red' : '') },
        h('div', { class: 'face' },
          h('span', { class: 'idx' }, RANK_CH[c.r], h('span', { class: 's' }, SUIT_CH[c.s])),
          h('span', { class: 'pip' }, SUIT_CH[c.s])),
        h('div', { class: 'back' }));
      board.append(e);
      cardEls.set(c.id, e);
    }
    return e;
  }

  function render() {
    if (!board || !st) return;
    const W = board.clientWidth;
    if (!W) { updateToolbar(); return; }   // not laid out yet; the ResizeObserver will call us again
    const g = G();
    const defs = g.layout(V().opts);
    const gap = Math.max(4, Math.min(14, W * 0.014));
    const cw = Math.floor(Math.min(110, (W - gap * (g.cols + 1)) / g.cols));
    const ch = Math.round(cw * 1.4);
    const offsetX = Math.max(0, (W - (g.cols * cw + (g.cols + 1) * gap)) / 2);
    board.style.setProperty('--cw', cw + 'px');
    board.style.setProperty('--ch', ch + 'px');

    const top0 = gap, top1 = ch + gap * 2.5;
    const boardTop = board.getBoundingClientRect().top + window.scrollY;
    const availBottom = Math.max(window.innerHeight - boardTop - 16, top1 + ch * 3);
    let maxBottom = top1 + ch;
    L = { cw, ch, piles: {} };
    const seen = new Set();

    for (const d of defs) {
      const x = offsetX + gap + d.col * (cw + gap);
      const y = d.row ? top1 : top0;
      const p = st.piles[d.id];

      let s = slotEls.get(d.id);
      if (!s) {
        s = h('div', { class: 'slot slot-' + d.kind }, d.label || '');
        s.dataset.pile = d.id;
        board.prepend(s);
        slotEls.set(d.id, s);
      }
      s.style.left = x + 'px';
      s.style.top = y + 'px';

      const pos = [];
      if (d.kind === 'tableau') {
        let down = ch * 0.12, up = ch * 0.28;
        let nd = 0, nu = 0;
        for (let i = 0; i < p.length - 1; i++) p[i].up ? nu++ : nd++;
        const spread = nd * down + nu * up;
        if (spread > 0 && y + spread + ch > availBottom) {
          const k = Math.max((availBottom - y - ch) / spread, 0.4);
          down *= k; up *= k;
        }
        let yy = y;
        for (let i = 0; i < p.length; i++) { pos.push([x, yy]); yy += p[i].up ? up : down; }
      } else if (d.fan === 'right') {
        const hidden = Math.max(0, p.length - 3);
        for (let i = 0; i < p.length; i++) pos.push([x + Math.max(0, i - hidden) * cw * 0.33, y]);
      } else {
        for (let i = 0; i < p.length; i++) pos.push([x, y]);
      }

      const bottom = (pos.length ? last(pos)[1] : y) + ch;
      L.piles[d.id] = { x, y, w: d.fan === 'right' ? cw * 1.66 : cw, bottom };
      maxBottom = Math.max(maxBottom, bottom);

      p.forEach((c, i) => {
        const e = cardEl(c);
        seen.add(c.id);
        const moved = e.dataset.pile && e.dataset.pile !== d.id;
        e.dataset.pile = d.id;
        e.dataset.idx = i;
        e.classList.toggle('up', c.up);
        e.style.left = pos[i][0] + 'px';
        e.style.top = pos[i][1] + 'px';
        // Cards travelling between piles fly above everything else.
        e.style.zIndex = moved ? 500 + i : 10 + i;
        if (moved) setTimeout(() => { if (e.dataset.pile === d.id && !e.classList.contains('dragging')) e.style.zIndex = 10 + (+e.dataset.idx); }, 220);
        e.setAttribute('aria-label', c.up ? RANK_NAME[c.r] + ' of ' + SUIT_NAME[c.s] : 'Face-down card');
      });
    }
    for (const [id, e] of cardEls) if (!seen.has(id)) { e.remove(); cardEls.delete(id); }
    board.style.height = Math.ceil(maxBottom + gap) + 'px';
    updateToolbar();
  }

  function updateToolbar() {
    undoBtn.disabled = !undoStack.length || busy;
    finishBtn.hidden = !(G().canFinish(st) && !st.won && !G().won(st));
    let txt = 'Moves: ' + st.moves;
    if (G() === Spider) txt += ' · Deals left: ' + Math.floor(st.piles.stock.length / 10);
    statusEl.textContent = txt;
  }

  function afterChange() {
    render();
    if (!st.won && G().won(st)) {
      st.won = true;
      const stats = Store.get('solitaire:stats', {});
      stats[st.variant] = (stats[st.variant] || 0) + 1;
      Store.set('solitaire:stats', stats);
      setTimeout(() => Modal.show('🎉 You won!',
        'Finished in ' + st.moves + ' moves. You have won ' + stats[st.variant] + ' game' + (stats[st.variant] === 1 ? '' : 's') + ' of ' + V().label + '.',
        [{ label: 'Play Again', primary: true, action: () => newGame(st.variant) }, { label: 'Close' }]), 450);
      updateToolbar();
    }
    save();
  }

  function move(from, idx, to) {
    const g = G();
    const cards = st.piles[from].slice(idx);
    if (!cards.length || !g.canDrop(st, cards, from, to)) return false;
    undoStack.push(snapshot());
    if (undoStack.length > 500) undoStack.shift();
    st.piles[from].splice(idx);
    st.piles[to].push(...cards);
    st.moves++;
    g.after(st, V().opts);
    afterChange();
    return true;
  }

  function doStock() {
    if (busy || st.won) return;
    const snap = snapshot();
    if (G() === Spider && st.piles.stock.length && ids('t', 10).some(t => !st.piles[t].length)) {
      // Classic rule says columns must be filled first; we allow it but leave a gentle note.
      toast('Tip: fill empty columns before dealing for a better chance.');
    }
    if (G().stock(st, V().opts)) {
      undoStack.push(snap);
      st.moves++;
      G().after(st, V().opts);
      afterChange();
    }
  }

  function doUndo() {
    if (busy || !undoStack.length) return;
    const u = JSON.parse(undoStack.pop());
    st.piles = u.piles;
    st.moves = u.moves;
    st.won = false;
    render();
    save();
  }

  function shake(els) {
    for (const e of els) {
      e.classList.remove('shake');
      void e.offsetWidth;
      e.classList.add('shake');
    }
  }

  function autoMove(from, idx) {
    const g = G();
    const cards = st.piles[from].slice(idx);
    const to = g.targets(st, cards, from).find(t => t !== from && g.canDrop(st, cards, from, t));
    if (!to || !move(from, idx, to)) shake(cards.map(c => cardEls.get(c.id)));
  }

  // Move every card it can to the foundations, one at a time, lowest first.
  function autoFinish() {
    if (busy) return;
    busy = true;
    undoStack.push(snapshot());
    const step = () => {
      const g = G(), P = st.piles;
      let best = null;
      for (const id in P) {
        if (id[0] === 'f' || id === 'stock' || !P[id].length) continue;
        const c = last(P[id]);
        if (!c.up) continue;
        const f = Object.keys(P).find(k => k[0] === 'f' && g.canDrop(st, [c], id, k));
        if (f && (!best || c.r < best.c.r)) best = { id, f, c };
      }
      if (best) {
        P[best.id].pop();
        P[best.f].push(best.c);
        st.moves++;
        g.after(st, V().opts);
        render();
        setTimeout(step, 80);
      } else {
        busy = false;
        afterChange();
      }
    };
    step();
  }

  function findTarget(from, idx, lx, ly) {
    const cards = st.piles[from].slice(idx);
    let best = null, bestArea = 0;
    for (const id in L.piles) {
      if (id === from) continue;
      const p = L.piles[id];
      const ox = Math.min(lx + L.cw, p.x + p.w) - Math.max(lx, p.x);
      const oy = Math.min(ly + L.ch, p.bottom) - Math.max(ly, p.y);
      if (ox <= 0 || oy <= 0) continue;
      const area = ox * oy;
      if (area > bestArea && G().canDrop(st, cards, from, id)) { best = id; bestArea = area; }
    }
    return best;
  }

  // ---------- pointer input: tap = auto-move, drag = place ----------
  function onDown(e) {
    if (busy || drag || (e.button !== undefined && e.button !== 0)) return;
    const ce = e.target.closest('.card');
    const se = e.target.closest('.slot');
    const pile = ce ? ce.dataset.pile : se ? se.dataset.pile : null;
    if (!pile) return;
    if (pile === 'stock') { e.preventDefault(); doStock(); return; }
    if (!ce) return;
    const idx = +ce.dataset.idx;
    if (!G().canPick(st, pile, idx)) { shake([ce]); return; }
    e.preventDefault();
    drag = {
      pile, idx, id: e.pointerId, x0: e.clientX, y0: e.clientY, dx: 0, dy: 0, moved: false,
      els: st.piles[pile].slice(idx).map(c => cardEls.get(c.id)),
    };
  }

  function onMove(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
    if (!drag.moved) {
      if (Math.hypot(dx, dy) < 8) return;
      drag.moved = true;
      drag.els.forEach((el, i) => { el.classList.add('dragging'); el.style.zIndex = 1000 + i; });
    }
    drag.dx = dx; drag.dy = dy;
    for (const el of drag.els) el.style.transform = `translate(${dx}px, ${dy}px)`;
    e.preventDefault();
  }

  function onUp(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    if (!d.moved) {
      if (e.type === 'pointerup') autoMove(d.pile, d.idx);
      return;
    }
    // Bake the drag offset into left/top so the card glides from where it was dropped.
    for (const el of d.els) {
      el.style.left = (parseFloat(el.style.left) + d.dx) + 'px';
      el.style.top = (parseFloat(el.style.top) + d.dy) + 'px';
      el.style.transform = '';
    }
    void board.offsetWidth;
    d.els.forEach(el => el.classList.remove('dragging'));
    const lead = d.els[0];
    const target = e.type === 'pointerup'
      ? findTarget(d.pile, d.idx, parseFloat(lead.style.left), parseFloat(lead.style.top))
      : null;
    if (!(target && move(d.pile, d.idx, target))) render();
  }

  function showHelp() {
    Modal.show('How to play ' + V().label.split(' ·')[0],
      h('div', { class: 'help' }, h('ul', {}, G().help.map(t => h('li', {}, t)))));
  }

  function init(root) {
    variantSel = h('select', { class: 'select', 'aria-label': 'Game type' },
      Object.entries(VARIANTS).map(([k, v]) => h('option', { value: k }, v.label)));
    variantSel.addEventListener('change', () => {
      const want = variantSel.value;
      if (st.moves > 0 && !st.won) {
        variantSel.value = st.variant;
        Modal.show('Start a new game?', 'Your current game will be lost.', [
          { label: 'Keep Playing' },
          { label: 'New Game', primary: true, action: () => newGame(want) },
        ]);
      } else newGame(want);
    });

    undoBtn = h('button', { class: 'btn', onclick: doUndo }, '↶ Undo');
    finishBtn = h('button', { class: 'btn btn-primary', onclick: autoFinish, hidden: true }, '✨ Finish');
    statusEl = h('span', { class: 'sol-status' });
    const newBtn = h('button', { class: 'btn btn-primary', onclick: () => {
      if (st.moves > 0 && !st.won) {
        Modal.show('Start a new game?', 'Your current game will be lost.', [
          { label: 'Keep Playing' },
          { label: 'New Game', primary: true, action: () => newGame(st.variant) },
        ]);
      } else newGame(st.variant);
    } }, 'New Game');

    const toolbar = h('div', { class: 'game-toolbar' },
      variantSel, newBtn, undoBtn, finishBtn, h('span', { class: 'spacer' }), statusEl,
      h('button', { class: 'btn', onclick: () => showHelp() }, 'How to play'));

    board = h('div', { class: 'sol-board' });
    board.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    board.addEventListener('contextmenu', e => e.preventDefault());

    root.append(toolbar, board);

    const saved = Store.get('solitaire', null);
    if (saved && saved.st && VARIANTS[saved.st.variant] && saved.st.piles) {
      st = saved.st;
      undoStack = saved.undo || [];
      resetBoard();
    } else {
      newGame(Store.get('solitaire:last', 'klondike-1'));
    }

    let lastW = 0, lastH = window.innerHeight;
    const relayout = () => {
      const w = board.clientWidth;
      if (visible && w && (w !== lastW || window.innerHeight !== lastH)) { lastW = w; lastH = window.innerHeight; render(); }
    };
    if (window.ResizeObserver) new ResizeObserver(relayout).observe(board);
    window.addEventListener('resize', relayout);
  }

  Games.solitaire = {
    init,
    show() { visible = true; render(); },
    hide() { visible = false; if (st) save(); },
  };
})();
