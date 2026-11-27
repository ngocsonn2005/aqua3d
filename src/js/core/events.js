/**
 * Shared UI helpers: toast notifications, clamping, random helpers, and status styling.
 */
(function (Aqua) {
  'use strict';

  let toastTimer = null;

  function showToast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('toast-hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('toast-hidden'), 2400);
  }

  function setStatusClass(el, level) {
    if (!el) return;
    el.classList.remove('status-good', 'status-warn', 'status-danger');
    el.classList.add(`status-${level}`);
  }

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function randRange(min, max) {
    return min + Math.random() * (max - min);
  }

  function damp(current, target, lambda, dt) {
    return current + (target - current) * (1 - Math.exp(-lambda * dt));
  }

  Aqua.Utils = { showToast, setStatusClass, clamp, randRange, damp };
})(window.Aqua = window.Aqua || {});
