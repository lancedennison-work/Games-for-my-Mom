# Games for my Mom

A small, no-build static website with three games:

- **Sudoku** — Easy / Medium / Hard / Expert puzzles generated on the fly (always one unique solution), notes, hints, undo, optional red mistakes, timer.
- **Solitaire** — Klondike (draw 1 or 3), Spider (1, 2 or 4 suits) and FreeCell. Tap a card to auto-move it, or drag it. Undo, auto-finish.
- **Word Guesser** — guess the five-letter word in six tries, then keep going with the next word. Tracks streaks and stats.

Everything (games in progress, stats) is saved in the browser's local storage on that device.

## Run locally

Open `index.html` directly in a browser, or serve the folder with any static server.

## Customizing

- Answer words for Word Guesser live in `js/wordlist.js`.
- Colors are at the top of `css/style.css`.
