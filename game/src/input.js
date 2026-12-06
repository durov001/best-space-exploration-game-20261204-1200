// input.js — keyboard + mouse. Click a world to plot a route, C/H/G to pick
// how it is flown (cruise / hard burn / sling), Enter to fly, S to scan,
// F to survey, T/R to answer a hail, B for the burn knot, U to refit at
// Brazier, P to pause. WASD/arrows thrust in free flight (charged fuel+days).
'use strict';

/**
 * attachInput(canvas, state, actions) — wire DOM events to game actions.
 * actions: { plot, fly, scan, survey, hail, knot, refit, buy, pause, restart, thrust }
 * Returns a detach function.
 */
export function attachInput(canvas, state, actions) {
  const keys = { up: false, down: false, left: false, right: false };

  function onKeyDown(e) {
    if (e.repeat) return;
    const k = e.key.toLowerCase();
    if (k === 'arrowup' || k === 'w') keys.up = true;
    if (k === 'arrowdown') keys.down = true;
    if (k === 'arrowleft' || k === 'a') keys.left = true;
    if (k === 'arrowright' || k === 'd') keys.right = true;
    if (k === 'enter') {
      if (state.over) actions.restart();
      else if (state.refit) actions.buy(state.refitSel || 0);
      else actions.fly();
    }
    // V8: the route is flown in the mode the player picks. C cruise
    // (cheap, slow), H hard burn (dear, 0.4 day), G sling (cruise fuel,
    // banks the rim's saved days — only when the route bends past a rim).
    if (k === 'c') actions.mode('cruise');
    if (k === 'h') actions.mode('hard');
    if (k === 'g') actions.mode('sling');
    if (k === 's' && !e.shiftKey) actions.scan();
    if (k === 'f') actions.survey();
    if (k === 't') actions.hail(true);
    if (k === 'r') actions.hail(false);
    if (k === 'b') actions.knot();
    if (k === 'u') actions.refit();
    if (k === 'p') actions.pause();
    if (k === 'm') actions.mute();
    if (k === 'escape') {
      if (state.refit) actions.refit();
      else actions.plot(null);
    }
    if (k >= '1' && k <= '6' && state.refit) actions.buy(Number(k) - 1);
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    actions.noteKey(k);
  }

  function onKeyUp(e) {
    const k = e.key.toLowerCase();
    if (k === 'arrowup' || k === 'w') keys.up = false;
    if (k === 'arrowdown') keys.down = false;
    if (k === 'arrowleft' || k === 'a') keys.left = false;
    if (k === 'arrowright' || k === 'd') keys.right = false;
  }

  function onClick(e) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;
    actions.click(x, y);
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('click', onClick);
  state.keys = keys;
  return () => {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    canvas.removeEventListener('click', onClick);
  };
}
