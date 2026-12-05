'use strict';

// Saved data lives in this browser's localStorage, namespaced so nothing collides.
const Store = {
  get(key, fallback) {
    try {
      const v = localStorage.getItem('gfm:' + key);
      return v == null ? fallback : JSON.parse(v);
    } catch (e) { return fallback; }
  },
  set(key, val) {
    try { localStorage.setItem('gfm:' + key, JSON.stringify(val)); } catch (e) { /* storage full or blocked */ }
  },
};

// Tiny element builder: h('button', {class: 'btn', onclick: fn}, 'Label')
function h(tag, props, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (k === 'class') e.className = v;
    else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
    else if (v === true) e.setAttribute(k, '');
    else if (v !== false && v != null) e.setAttribute(k, v);
  }
  for (const kid of kids.flat()) {
    if (kid == null || kid === false) continue;
    e.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
  return e;
}

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function fmtTime(sec) {
  const m = Math.floor(sec / 60), s = sec % 60;
  if (m >= 60) return Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  return m + ':' + String(s).padStart(2, '0');
}

const Modal = {
  // buttons: [{label, primary, action}]
  show(title, message, buttons) {
    const m = document.getElementById('modal');
    buttons = buttons || [{ label: 'OK', primary: true }];
    m.innerHTML = '';
    const body = message == null ? null
      : message instanceof Node ? message
      : h('p', {}, message);
    const box = h('div', { class: 'modal-box', role: 'dialog', 'aria-modal': 'true' },
      h('h2', {}, title),
      body,
      h('div', { class: 'modal-buttons' }, buttons.map(b =>
        h('button', {
          class: 'btn' + (b.primary ? ' btn-primary' : ''),
          onclick: () => { Modal.hide(); if (b.action) b.action(); },
        }, b.label))));
    m.append(box);
    m.hidden = false;
    const primary = box.querySelector('.btn-primary') || box.querySelector('button');
    if (primary) primary.focus();
  },
  hide() { document.getElementById('modal').hidden = true; },
  isOpen() { return !document.getElementById('modal').hidden; },
};

let toastTimer = null;
function toast(msg, ms) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), ms || 1800);
}

// Keyboard shortcuts only go to the game that is on screen.
function activeView() { return document.body.dataset.view; }

const Games = {};
