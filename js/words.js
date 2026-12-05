'use strict';

(function () {
  const WORDS = [...new Set((window.WORD_LIST || '').toLowerCase().split(/\s+/).filter(w => /^[a-z]{5}$/.test(w)))];
  const ROWS = 6, LEN = 5;
  const PRAISE = ['Genius!', 'Magnificent!', 'Impressive!', 'Splendid!', 'Great job!', 'Phew, just made it!'];
  const RANK = { absent: 1, present: 2, correct: 3 };
  const FLIP_MS = 250;

  let S = null;     // {answer, guesses: [], current: '', done, won}
  let stats;        // {played, wins, streak, best, dist[6]}
  let rowEls = [], keyEls = {}, msgEl, nextWrap, statsEl;
  let busy = false, msgTimer = null;

  function save() { Store.set('words', S); }

  function pickWord() {
    let used = Store.get('words:used', []);
    const usedSet = new Set(used);
    let pool = WORDS.filter(w => !usedSet.has(w));
    if (!pool.length) { used = []; pool = WORDS; }
    const w = pool[Math.floor(Math.random() * pool.length)];
    used.push(w);
    Store.set('words:used', used);
    return w;
  }

  function newWord() {
    S = { answer: pickWord(), guesses: [], current: '', done: false, won: false };
    msgEl.textContent = '';
    save();
    render();
  }

  function score(guess, answer) {
    const res = new Array(LEN).fill('absent');
    const left = {};
    for (let i = 0; i < LEN; i++) {
      if (guess[i] === answer[i]) res[i] = 'correct';
      else left[answer[i]] = (left[answer[i]] || 0) + 1;
    }
    for (let i = 0; i < LEN; i++) {
      if (res[i] !== 'correct' && left[guess[i]] > 0) { res[i] = 'present'; left[guess[i]]--; }
    }
    return res;
  }

  function message(text, ms) {
    msgEl.textContent = text;
    clearTimeout(msgTimer);
    if (ms) msgTimer = setTimeout(() => { msgEl.textContent = ''; }, ms);
  }

  function addLetter(ch) {
    if (busy || S.done || S.current.length >= LEN) return;
    S.current += ch;
    render();
  }
  function backspace() {
    if (busy || S.done || !S.current) return;
    S.current = S.current.slice(0, -1);
    render();
  }

  function submit() {
    if (busy || S.done) return;
    if (S.current.length < LEN) {
      message('Not enough letters', 1500);
      const row = rowEls[S.guesses.length];
      row.classList.remove('shake');
      void row.offsetWidth;
      row.classList.add('shake');
      return;
    }
    const g = S.current;
    S.guesses.push(g);
    S.current = '';
    const won = g === S.answer;
    if (won || S.guesses.length === ROWS) {
      S.done = true;
      S.won = won;
      recordResult(won, S.guesses.length);
    }
    save();
    busy = true;
    render(S.guesses.length - 1);
    setTimeout(() => {
      busy = false;
      render();
      if (S.done) finish();
    }, FLIP_MS * (LEN - 1) + 550);
  }

  function recordResult(won, tries) {
    stats.played++;
    if (won) {
      stats.wins++;
      stats.streak++;
      stats.best = Math.max(stats.best, stats.streak);
      stats.dist[tries - 1]++;
    } else {
      stats.streak = 0;
    }
    Store.set('words:stats', stats);
  }

  function statsNode(highlight) {
    const pct = stats.played ? Math.round(100 * stats.wins / stats.played) : 0;
    const max = Math.max(1, ...stats.dist);
    return h('div', {},
      h('div', { class: 'stats' },
        h('div', { class: 'stat' }, h('b', {}, stats.played), h('span', {}, 'Played')),
        h('div', { class: 'stat' }, h('b', {}, pct + '%'), h('span', {}, 'Won')),
        h('div', { class: 'stat' }, h('b', {}, stats.streak), h('span', {}, 'Streak')),
        h('div', { class: 'stat' }, h('b', {}, stats.best), h('span', {}, 'Best streak'))),
      h('div', { class: 'dist' }, stats.dist.map((n, i) =>
        h('div', { class: 'dist-row' }, h('span', {}, i + 1),
          h('span', { class: 'dist-bar' + (highlight === i ? ' hl' : ''), style: 'width:' + Math.max(8, 100 * n / max) + '%' }, n)))));
  }

  function finish() {
    const word = S.answer.toUpperCase();
    if (S.won) {
      message(PRAISE[S.guesses.length - 1]);
      Modal.show(PRAISE[S.guesses.length - 1], statsNode(S.guesses.length - 1),
        [{ label: 'Next Word ▶', primary: true, action: newWord }, { label: 'Close' }]);
    } else {
      message('The word was ' + word);
      Modal.show('The word was ' + word, statsNode(-1),
        [{ label: 'Next Word ▶', primary: true, action: newWord }, { label: 'Close' }]);
    }
  }

  function skipWord() {
    if (!S.done && S.guesses.length) {
      Modal.show('Skip this word?', 'It will count as a miss and reset your streak.', [
        { label: 'Keep Trying' },
        { label: 'Skip', primary: true, action: () => {
          recordResult(false);
          toast('The word was ' + S.answer.toUpperCase(), 2500);
          newWord();
        } },
      ]);
    } else newWord();
  }

  function render(revealRow) {
    const keyState = {};
    S.guesses.forEach((g, r) => {
      const res = score(g, S.answer);
      const tiles = rowEls[r].children;
      for (let i = 0; i < LEN; i++) {
        const t = tiles[i];
        t.textContent = g[i];
        t.className = 'tile ' + res[i] + (r === revealRow ? ' reveal' : '');
        t.style.setProperty('--d', (i * FLIP_MS) + 'ms');
        if (r !== revealRow && (!keyState[g[i]] || RANK[res[i]] > RANK[keyState[g[i]]])) keyState[g[i]] = res[i];
      }
    });
    for (let r = S.guesses.length; r < ROWS; r++) {
      const tiles = rowEls[r].children;
      for (let i = 0; i < LEN; i++) {
        const ch = r === S.guesses.length ? (S.current[i] || '') : '';
        tiles[i].textContent = ch;
        tiles[i].className = 'tile' + (ch ? ' filled' : '');
      }
    }
    for (const [k, el] of Object.entries(keyEls)) el.className = 'key' + (el.dataset.wide ? ' wide' : '') + (keyState[k] ? ' ' + keyState[k] : '');
    nextWrap.hidden = !S.done || busy;
    const pct = stats.played ? Math.round(100 * stats.wins / stats.played) : 0;
    statsEl.textContent = 'Streak: ' + stats.streak + ' · Won ' + stats.wins + ' of ' + stats.played + (stats.played ? ' (' + pct + '%)' : '');
  }

  function showHelp() {
    const ex = (word, idx, cls) => h('div', { class: 'wd-row', style: 'width:220px;margin:6px 0' },
      [...word].map((c, i) => h('div', { class: 'tile' + (i === idx ? ' ' + cls : ''), style: 'font-size:1.3rem' }, c)));
    Modal.show('How to play', h('div', { class: 'help' },
      h('p', {}, 'Guess the hidden five-letter word in six tries. Type any five letters and press Enter.'),
      h('p', {}, 'After each guess the tiles change color:'),
      ex('PLANT', 0, 'correct'), h('p', {}, h('b', {}, 'Green'), ' — P is in the word, in exactly that spot.'),
      ex('HOUSE', 2, 'present'), h('p', {}, h('b', {}, 'Yellow'), ' — U is in the word, but in a different spot.'),
      ex('CRANE', 3, 'absent'), h('p', {}, h('b', {}, 'Gray'), ' — N is not in the word at all.'),
      h('p', {}, 'When you finish, tap Next Word to keep playing — there is no limit!')));
  }

  function onKey(e) {
    if (activeView() !== 'words' || Modal.isOpen() || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Enter') { e.preventDefault(); if (S.done && !busy) newWord(); else submit(); }
    else if (e.key === 'Backspace') { e.preventDefault(); backspace(); }
    else if (/^[a-zA-Z]$/.test(e.key)) addLetter(e.key.toLowerCase());
  }

  function init(root) {
    stats = Store.get('words:stats', { played: 0, wins: 0, streak: 0, best: 0, dist: [0, 0, 0, 0, 0, 0] });

    statsEl = h('span', { class: 'sol-status' });
    const toolbar = h('div', { class: 'game-toolbar' },
      statsEl, h('span', { class: 'spacer' }),
      h('button', { class: 'btn', onclick: showHelp }, 'How to play'),
      h('button', { class: 'btn', onclick: skipWord }, 'New Word'));

    const grid = h('div', { class: 'wd-grid' });
    for (let r = 0; r < ROWS; r++) {
      const row = h('div', { class: 'wd-row' });
      for (let i = 0; i < LEN; i++) row.append(h('div', { class: 'tile' }));
      rowEls.push(row);
      grid.append(row);
    }

    msgEl = h('div', { class: 'wd-msg', role: 'status', 'aria-live': 'polite' });
    nextWrap = h('div', { class: 'wd-next' }, h('button', { class: 'btn btn-primary', onclick: newWord }, 'Next Word ▶'));

    const kb = h('div', { class: 'kb' });
    const rows = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
    rows.forEach((letters, ri) => {
      const row = h('div', { class: 'kb-row' + (ri === 1 ? ' mid' : '') });
      if (ri === 2) row.append(h('button', { class: 'key wide', 'data-wide': '1', onclick: submit }, 'Enter'));
      for (const ch of letters) {
        const k = h('button', { class: 'key', type: 'button', onclick: () => addLetter(ch) }, ch);
        keyEls[ch] = k;
        row.append(k);
      }
      if (ri === 2) row.append(h('button', { class: 'key wide', 'data-wide': '1', onclick: backspace, 'aria-label': 'Delete' }, '⌫'));
      kb.append(row);
    });

    root.append(h('div', { class: 'words-wrap' }, toolbar, grid, msgEl, nextWrap, kb));

    const saved = Store.get('words', null);
    if (saved && typeof saved.answer === 'string' && Array.isArray(saved.guesses)) { S = saved; render(); }
    else newWord();

    document.addEventListener('keydown', onKey);
    if (!Store.get('words:seenHelp', false)) { Store.set('words:seenHelp', true); setTimeout(showHelp, 50); }
  }

  Games.words = {
    init,
    show() { render(); },
  };
})();
