'use strict';

(function () {
  const VIEWS = { home: 'Games for my Mom', sudoku: 'Sudoku', solitaire: 'Solitaire', words: 'Word Guesser' };
  let current = null;

  function greeting() {
    const hr = new Date().getHours();
    const part = hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening';
    document.getElementById('greeting').textContent = part + ', Mom! What would you like to play?';
  }

  function route() {
    let name = location.hash.replace('#', '') || 'home';
    if (!(name in VIEWS)) name = 'home';
    if (current && current !== name && Games[current] && Games[current].hide) Games[current].hide();

    for (const v of Object.keys(VIEWS)) document.getElementById('view-' + v).hidden = v !== name;
    document.body.dataset.view = name;
    document.getElementById('homeBtn').hidden = name === 'home';
    document.getElementById('pageTitle').textContent = VIEWS[name];
    document.title = name === 'home' ? VIEWS.home : VIEWS[name] + ' · Games for my Mom';
    Modal.hide();
    window.scrollTo(0, 0);

    if (name === 'home') greeting();
    const g = Games[name];
    if (g) {
      if (!g._ready) { g.init(document.getElementById('view-' + name)); g._ready = true; }
      if (g.show) g.show();
    }
    current = name;
  }

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && Modal.isOpen()) Modal.hide();
  });
  document.getElementById('modal').addEventListener('click', e => {
    if (e.target.id === 'modal') Modal.hide();
  });
  window.addEventListener('hashchange', route);
  route();
})();
