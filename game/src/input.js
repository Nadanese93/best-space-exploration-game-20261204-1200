// Starlight Hauler — input: keyboard state plus mouse clicks that set a course.
import { PLANETS } from './config.js';
import { cameraFor } from './render.js';

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  Space: 'brake',
};

export function createInput(canvas) {
  const input = {
    up: false, down: false, left: false, right: false, brake: false,
    pressed: new Set(), // edge-triggered keys, consumed once per frame
    click: null, // { x, y } in canvas pixels, consumed once per frame
  };
  const onKeyDown = (e) => {
    if (e.code === 'Space') e.preventDefault();
    const name = KEYMAP[e.code];
    if (name) input[name] = true;
    if (!e.repeat) input.pressed.add(e.code);
  };
  const onKeyUp = (e) => {
    const name = KEYMAP[e.code];
    if (name) input[name] = false;
  };
  const onClick = (e) => {
    const rect = canvas.getBoundingClientRect();
    input.click = { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('click', onClick);
  return input;
}

/** Was `code` pressed since the last frame? Consumes it. */
export function wasPressed(input, code) {
  if (!input.pressed.has(code)) return false;
  input.pressed.delete(code);
  return true;
}

/** A click sets the nav target: the nearest planet within 40 units of the click, else the point. */
export function consumeClick(input, world) {
  if (!input.click) return;
  const click = input.click;
  input.click = null;
  if (world.docked) return;
  const cam = cameraFor(world);
  const wx = click.x + cam.x;
  const wy = click.y + cam.y;
  let best = null;
  let bestD = 60;
  for (const p of PLANETS) {
    const d = Math.hypot(wx - p.x, wy - p.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  if (best) world.navTarget = { x: best.x, y: best.y, label: best.name };
  else world.navTarget = { x: wx, y: wy, label: 'Waypoint' };
}
