'use strict';

(function () {
  const DIFFS = {
    easy:   { label: 'Easy',   clues: 40 },
    medium: { label: 'Medium', clues: 33 },
    hard:   { label: 'Hard',   clues: 28 },
    expert: { label: 'Expert', clues: 24 },
  };

  // For each cell, the 20 other cells in its row, column and box.
  const PEERS = [];
  for (let i = 0; i < 81; i++) {
    const r = Math.floor(i / 9), c = i % 9, br = r - r % 3, bc = c - c % 3;
    const s = new Set();
    for (let k = 0; k < 9; k++) {
      s.add(r * 9 + k);
      s.add(k * 9 + c);
      s.add((br + Math.floor(k / 3)) * 9 + bc + (k % 3));
    }
    s.delete(i);
    PEERS.push([...s]);
  }

  // ---------- generator ----------
  function usedMask(g, i) {
    let m = 0;
    for (const p of PEERS[i]) if (g[p]) m |= 1 << g[p];
    return m;
  }
  function bitCount(m) { let c = 0; while (m) { m &= m - 1; c++; } return c; }

  function countSolutions(grid, limit) {
    const g = grid.slice();
    let count = 0;
    (function rec() {
      let best = -1, bestMask = 0, bestCnt = 10;
      for (let i = 0; i < 81; i++) {
        if (g[i]) continue;
        const m = ~usedMask(g, i) & 0x3FE;
        const c = bitCount(m);
        if (c < bestCnt) { best = i; bestMask = m; bestCnt = c; if (c <= 1) break; }
      }
      if (best < 0) { count++; return; }
      if (bestCnt === 0) return;
      for (let d = 1; d <= 9 && count < limit; d++) {
        if (bestMask & (1 << d)) { g[best] = d; rec(); }
      }
      g[best] = 0;
    })();
    return count;
  }

  function fullGrid() {
    const g = new Array(81).fill(0);
    (function rec(i) {
      if (i === 81) return true;
      const used = usedMask(g, i);
      for (const d of shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9])) {
        if (used & (1 << d)) continue;
        g[i] = d;
        if (rec(i + 1)) return true;
      }
      g[i] = 0;
      return false;
    })(0);
    return g;
  }

  // Remove numbers one at a time, keeping only removals that leave exactly one solution.
  function generate(diff) {
    const solution = fullGrid();
    const puzzle = solution.slice();
    let clues = 81;
    for (const i of shuffle([...Array(81).keys()])) {
      if (clues <= DIFFS[diff].clues) break;
      const v = puzzle[i];
      puzzle[i] = 0;
      if (countSolutions(puzzle, 2) !== 1) puzzle[i] = v;
      else clues--;
    }
    return { puzzle, solution };
  }

  // ---------- game state ----------
  let S = null;          // {diff, puzzle, solution, values, notes, history, done, elapsed}
  let prefs;
  let sel = -1, notesMode = false, visible = false, dirtyTicks = 0;
  let cells = [], padBtns = [], notesBtn, diffLabel, timerEl;

  function save() { Store.set('sudoku', S); }

  function newGame(diff) {
    const { puzzle, solution } = generate(diff);
    S = { diff, puzzle, solution, values: puzzle.slice(), notes: new Array(81).fill(0), history: [], done: false, elapsed: 0 };
    sel = -1;
    notesMode = false;
    save();
    render();
  }

  function askNew() {
    Modal.show('New puzzle', 'Choose a difficulty:',
      Object.entries(DIFFS).map(([k, d]) => ({
        label: d.label, primary: k === (S && S.diff), action: () => newGame(k),
      })).concat([{ label: 'Cancel' }]));
  }

  function pushHistory() {
    S.history.push([S.values.slice(), S.notes.slice()]);
    if (S.history.length > 200) S.history.shift();
  }

  function clearPeerNotes(i, d) {
    for (const p of PEERS[i]) S.notes[p] &= ~(1 << d);
  }

  function place(d) {
    if (!S || S.done || sel < 0 || S.puzzle[sel]) return;
    if (notesMode) {
      if (S.values[sel]) { toast('Erase the number first to add notes'); return; }
      pushHistory();
      S.notes[sel] ^= 1 << d;
    } else {
      pushHistory();
      if (S.values[sel] === d) {
        S.values[sel] = 0;
      } else {
        S.values[sel] = d;
        S.notes[sel] = 0;
        clearPeerNotes(sel, d);
      }
    }
    afterChange();
  }

  function erase() {
    if (!S || S.done || sel < 0 || S.puzzle[sel]) return;
    if (!S.values[sel] && !S.notes[sel]) return;
    pushHistory();
    S.values[sel] = 0;
    S.notes[sel] = 0;
    afterChange();
  }

  function undo() {
    if (!S || S.done || !S.history.length) return;
    const [v, n] = S.history.pop();
    S.values = v;
    S.notes = n;
    afterChange();
  }

  function hint() {
    if (!S || S.done) return;
    let target = -1;
    if (sel >= 0 && !S.puzzle[sel] && S.values[sel] !== S.solution[sel]) target = sel;
    else {
      const open = [];
      for (let i = 0; i < 81; i++) if (S.values[i] !== S.solution[i]) open.push(i);
      if (!open.length) return;
      target = open[Math.floor(Math.random() * open.length)];
    }
    pushHistory();
    sel = target;
    S.values[target] = S.solution[target];
    S.notes[target] = 0;
    clearPeerNotes(target, S.solution[target]);
    afterChange();
    cells[target].classList.remove('flash');
    void cells[target].offsetWidth;
    cells[target].classList.add('flash');
  }

  function afterChange() {
    if (S.values.every((v, i) => v === S.solution[i])) {
      S.done = true;
      const stats = Store.get('sudoku:stats', {});
      const st = stats[S.diff] || { solved: 0, best: null };
      st.solved++;
      if (st.best == null || S.elapsed < st.best) st.best = S.elapsed;
      stats[S.diff] = st;
      Store.set('sudoku:stats', stats);
      sel = -1;
      setTimeout(() => Modal.show('🎉 You solved it!',
        DIFFS[S.diff].label + ' puzzle finished in ' + fmtTime(S.elapsed) + '. ' +
        'Best time: ' + fmtTime(st.best) + '. Puzzles solved at this level: ' + st.solved + '.',
        [{ label: 'New Puzzle', primary: true, action: askNew }, { label: 'Close' }]), 300);
    }
    save();
    render();
  }

  // ---------- rendering ----------
  function render() {
    if (!S) return;
    const selVal = sel >= 0 ? S.values[sel] : 0;
    const peerSet = sel >= 0 ? new Set(PEERS[sel]) : new Set();
    const counts = new Array(10).fill(0);

    for (let i = 0; i < 81; i++) {
      const v = S.values[i];
      if (v) counts[v]++;
      const el = cells[i];
      const given = S.puzzle[i] !== 0;
      el.classList.toggle('given', given);
      el.classList.toggle('selected', i === sel);
      el.classList.toggle('peer', i !== sel && peerSet.has(i));
      el.classList.toggle('same', i !== sel && v !== 0 && v === selVal);
      el.classList.toggle('wrong', !given && v !== 0 && prefs.mistakes && v !== S.solution[i]);
      el.setAttribute('aria-label', 'Row ' + (Math.floor(i / 9) + 1) + ', column ' + (i % 9 + 1) + ': ' + (v || 'empty'));

      if (v) {
        el.textContent = v;
      } else if (S.notes[i]) {
        el.textContent = '';
        const n = h('span', { class: 'notes' });
        for (let d = 1; d <= 9; d++) n.append(h('span', {}, S.notes[i] & (1 << d) ? String(d) : ''));
        el.append(n);
      } else {
        el.textContent = '';
      }
    }
    for (let d = 1; d <= 9; d++) {
      const left = 9 - counts[d];
      padBtns[d].querySelector('.cnt').textContent = left > 0 ? left + ' left' : '✓';
      padBtns[d].classList.toggle('complete', left <= 0);
    }
    notesBtn.textContent = notesMode ? '✏️ Notes: On' : '✏️ Notes: Off';
    notesBtn.classList.toggle('on', notesMode);
    diffLabel.textContent = DIFFS[S.diff].label;
    timerEl.textContent = '⏱ ' + fmtTime(S.elapsed);
  }

  function tick() {
    if (!visible || !S || S.done || document.hidden || Modal.isOpen()) return;
    S.elapsed++;
    timerEl.textContent = '⏱ ' + fmtTime(S.elapsed);
    if (++dirtyTicks >= 5) { dirtyTicks = 0; save(); }
  }

  function showHelp() {
    Modal.show('How to play Sudoku', h('div', { class: 'help' }, h('ul', {},
      h('li', {}, 'Fill every empty square with a number from 1 to 9.'),
      h('li', {}, 'Each row, each column, and each 3×3 box must contain every number exactly once.'),
      h('li', {}, 'Tap a square, then tap a number below to fill it in. Tap the same number again to remove it.'),
      h('li', {}, 'Turn on Notes to jot small pencil marks for numbers you are considering.'),
      h('li', {}, 'Stuck? Hint fills in the selected square (or a random one) for you.'),
      h('li', {}, 'On a keyboard you can use the arrow keys, number keys, and Backspace.'))));
  }

  function onKey(e) {
    if (activeView() !== 'sudoku' || Modal.isOpen() || !S) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key;
    if (/^[1-9]$/.test(k)) { place(+k); e.preventDefault(); }
    else if (k === 'Backspace' || k === 'Delete' || k === '0') { erase(); e.preventDefault(); }
    else if (k === 'n' || k === 'N') { notesMode = !notesMode; render(); }
    else if (k.startsWith('Arrow')) {
      e.preventDefault();
      if (sel < 0) sel = 40;
      else {
        let r = Math.floor(sel / 9), c = sel % 9;
        if (k === 'ArrowUp') r = (r + 8) % 9;
        if (k === 'ArrowDown') r = (r + 1) % 9;
        if (k === 'ArrowLeft') c = (c + 8) % 9;
        if (k === 'ArrowRight') c = (c + 1) % 9;
        sel = r * 9 + c;
      }
      render();
    }
  }

  function init(root) {
    prefs = Store.get('sudoku:prefs', { mistakes: true });

    diffLabel = h('span', { class: 'pill' });
    timerEl = h('span', { class: 'pill' });
    const toolbar = h('div', { class: 'game-toolbar' },
      diffLabel, timerEl, h('span', { class: 'spacer' }),
      h('button', { class: 'btn', onclick: showHelp }, 'How to play'),
      h('button', { class: 'btn btn-primary', onclick: askNew }, 'New Puzzle'));

    const board = h('div', { class: 'sd-board', role: 'grid', 'aria-label': 'Sudoku board' });
    for (let i = 0; i < 81; i++) {
      const r = Math.floor(i / 9), c = i % 9;
      let cls = 'sd-cell';
      if (c === 2 || c === 5) cls += ' br';
      if (r === 2 || r === 5) cls += ' bb';
      if (c === 8) cls += ' nr';
      if (r === 8) cls += ' nb';
      const b = h('button', { class: cls, type: 'button' });
      b.addEventListener('click', () => { sel = i; render(); });
      cells.push(b);
      board.append(b);
    }

    notesBtn = h('button', { class: 'btn', onclick: () => { notesMode = !notesMode; render(); } });
    const tools = h('div', { class: 'sd-tools' },
      h('button', { class: 'btn', onclick: undo }, '↶ Undo'),
      h('button', { class: 'btn', onclick: erase }, '⌫ Erase'),
      notesBtn,
      h('button', { class: 'btn', onclick: hint }, '💡 Hint'));

    const pad = h('div', { class: 'sd-pad' });
    for (let d = 1; d <= 9; d++) {
      const b = h('button', { class: 'pad-btn', type: 'button', onclick: () => place(d), 'aria-label': 'Number ' + d },
        h('span', { class: 'n' }, String(d)), h('span', { class: 'cnt' }));
      padBtns[d] = b;
      pad.append(b);
    }

    const cb = h('input', { type: 'checkbox' });
    cb.checked = prefs.mistakes;
    cb.addEventListener('change', () => { prefs.mistakes = cb.checked; Store.set('sudoku:prefs', prefs); render(); });
    const mistakes = h('label', { class: 'check' }, cb, 'Show mistakes in red');

    root.append(h('div', { class: 'sudoku-wrap' }, toolbar, board, tools, pad, mistakes));

    const saved = Store.get('sudoku', null);
    if (saved && Array.isArray(saved.values) && saved.values.length === 81 && DIFFS[saved.diff]) {
      S = saved;
      S.history = S.history || [];
      render();
      if (S.done) askNew();
    } else {
      newGame('easy');
    }

    document.addEventListener('keydown', onKey);
    setInterval(tick, 1000);
  }

  Games.sudoku = {
    init,
    show() { visible = true; render(); },
    hide() { visible = false; if (S) save(); },
  };
})();
