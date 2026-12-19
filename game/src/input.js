// Pilot input: arrow keys / WASD to bank and pitch, Shift or Space to
// boost, mouse drag to steer, and on-screen buttons on touch devices.
// Discrete actions (pause, restart, mute, confirm) fire through callbacks.

export class Input {
  constructor(canvas, actions) {
    this.keys = new Set();
    this.mouseSteer = null; // {x, y} in -1..1 while dragging
    this.touch = { left: false, right: false, up: false, down: false, boost: false };
    this.actions = actions;

    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(k);
      if (k === 'p' || k === 'escape') actions.pause();
      else if (k === 'r') actions.restart();
      else if (k === 'm') actions.mute();
      else if (k === 'enter' || k === ' ') actions.confirm();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());

    let dragStart = null;
    canvas.addEventListener('pointerdown', (e) => {
      dragStart = { x: e.clientX, y: e.clientY };
      this.mouseSteer = { x: 0, y: 0 };
      actions.pointer();
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!dragStart) return;
      const dx = (e.clientX - dragStart.x) / 130;
      const dy = (e.clientY - dragStart.y) / 110;
      this.mouseSteer = {
        x: Math.max(-1, Math.min(1, dx)),
        y: Math.max(-1, Math.min(1, dy)),
      };
    });
    const endDrag = () => { dragStart = null; this.mouseSteer = null; };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);

    if ('ontouchstart' in window) document.body.classList.add('touch');
    const bind = (id, prop) => {
      const el = document.getElementById(id);
      if (!el) return;
      const on = (e) => { e.preventDefault(); this.touch[prop] = true; actions.pointer(); };
      const off = (e) => { e.preventDefault(); this.touch[prop] = false; };
      el.addEventListener('pointerdown', on);
      el.addEventListener('pointerup', off);
      el.addEventListener('pointerleave', off);
      el.addEventListener('pointercancel', off);
    };
    bind('btn-left', 'left');
    bind('btn-right', 'right');
    bind('btn-up', 'up');
    bind('btn-down', 'down');
    bind('btn-boost', 'boost');
  }

  // Smoothed control axes for this frame: bank -1..1, pitch -1..1, boost.
  axes() {
    const k = this.keys;
    let bank = 0, pitch = 0;
    if (k.has('arrowleft') || k.has('a') || this.touch.left) bank -= 1;
    if (k.has('arrowright') || k.has('d') || this.touch.right) bank += 1;
    if (k.has('arrowup') || k.has('w') || this.touch.up) pitch += 1;
    if (k.has('arrowdown') || k.has('s') || this.touch.down) pitch -= 1;
    if (this.mouseSteer) {
      bank += this.mouseSteer.x;
      pitch -= this.mouseSteer.y; // drag up to climb
    }
    const boost = k.has('shift') || k.has(' ') || this.touch.boost;
    const brake = k.has('control') || k.has('b');
    return {
      bank: Math.max(-1, Math.min(1, bank)),
      pitch: Math.max(-1, Math.min(1, pitch)),
      boost, brake,
    };
  }
}
