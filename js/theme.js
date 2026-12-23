/* Light is the default. Dark only when this visitor picked it before.
   Loaded in <head>, before the stylesheet, so the page never flashes the wrong theme. */
(function () {
  'use strict';
  var KEY = 'at-theme', root = document.documentElement;
  function saved() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function apply(theme) {
    var dark = theme === 'dark';
    root.setAttribute('data-theme', dark ? 'dark' : 'light');
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? '#1C1B1F' : '#E3E0EA');
    var btn = document.getElementById('theme');
    if (btn) btn.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
  }
  apply(saved());
  document.addEventListener('DOMContentLoaded', function () {
    apply(root.getAttribute('data-theme'));
    var btn = document.getElementById('theme');
    if (btn) btn.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem(KEY, next); } catch (e) { /* private mode: lasts until the page closes */ }
      apply(next);
    });
  });
  window.addEventListener('storage', function (e) { if (e.key === KEY) apply(e.newValue); });
})();
