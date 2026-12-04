// Starlight Hauler — the loop: fixed-step simulation, camera render, screens.
// A ?shot=launch|route|trade|discovery query stages one deterministic scene and
// freezes it, so a screenshot is one real frame of the game; without it, this is
// the playable game.
import { STEP, VIEW, PLANETS, RESOURCES } from './config.js';
import {
  SCREEN_TITLE, SCREEN_PLAY, SCREEN_WIN, SCREEN_OVER,
  buy, createWorld, refuel, resetWorld, scan, sell, stepWorld, tryDock, undock,
} from './world.js';
import { render } from './render.js';
import { createInput, wasPressed, consumeClick } from './input.js';
import { playDock, playTrade, playDiscovery, playScan, playError, playWin, setMuted } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(window.location.search);
const seed = Number.parseInt(params.get('seed') || '1', 10) || 1;
const world = createWorld(seed);
const input = createInput(canvas);
const shotName = params.get('shot');
let shotMode = false;
let last = performance.now();

if (shotName) {
  // Stage the scene once, then hold it still: the frame is one real moment of play.
  shotMode = true;
  const staged = stageShot(shotName, world);
  world.screen = staged.screen;
  document.title = `Starlight Hauler — ${shotName}`;
}

function applyDockKeys() {
  // Number keys buy, Shift+number sells, R refuels — only while docked.
  const docked = world.docked;
  if (!docked) return;
  for (let i = 0; i < RESOURCES.length; i += 1) {
    const code = `Digit${i + 1}`;
    if (wasPressed(input, code)) {
      const ok = input.pressedShift ? sell(world, RESOURCES[i], 1) : buy(world, RESOURCES[i], 1);
      if (ok) playTrade();
      else playError();
    }
  }
  if (wasPressed(input, 'KeyR')) {
    if (refuel(world) > 0) playTrade();
    else playError();
  }
}

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!shotMode) {
    if (wasPressed(input, 'KeyM')) {
      world.muted = !world.muted;
      setMuted(world.muted);
    }
    if (world.screen === SCREEN_TITLE || world.screen === SCREEN_WIN || world.screen === SCREEN_OVER) {
      if (wasPressed(input, 'Enter')) {
        resetWorld(world);
        playDock();
      }
    } else if (world.screen === SCREEN_PLAY) {
      consumeClick(input, world);
      const docked = Boolean(world.docked);
      const stepInput = {
        up: input.up, down: input.down, left: input.left, right: input.right,
        brake: input.brake,
        dock: wasPressed(input, 'KeyE'),
        scan: wasPressed(input, 'KeyF'),
        rescue: wasPressed(input, 'KeyH'),
      };
      if (stepInput.dock) {
        if (docked) undock(world);
        else if (tryDock(world)) playDock();
        else playError();
      }
      if (stepInput.scan && !docked) {
        if (scan(world)) playScan();
        else playError();
      }
      if (stepInput.rescue) playError();
      const beforeDiscoveries = world.stats.discoveries;
      const beforeCredits = world.credits;
      // Fixed-step simulation so the rules play the same at any frame rate.
      let acc = dt;
      while (acc >= STEP) {
        stepWorld(world, STEP, stepInput);
        acc -= STEP;
        stepInput.dock = false;
        stepInput.scan = false;
        stepInput.rescue = false;
      }
      if (world.stats.discoveries > beforeDiscoveries) playDiscovery();
      if (world.credits > beforeCredits && world.stats.discoveries === beforeDiscoveries) {
        // A contract or sale paid out; the log already says so.
      }
      if (world.screen === SCREEN_WIN) playWin();
      // Dock panel keys are handled after the step so the panel reads fresh state.
      applyDockKeys();
    }
  }
  render(ctx, world, now / 1000);
  requestAnimationFrame(frame);
}

// Shift state for buy/sell: track it separately from the edge-triggered set.
window.addEventListener('keydown', (e) => { input.pressedShift = e.shiftKey; });
window.addEventListener('keyup', (e) => { input.pressedShift = e.shiftKey; });

requestAnimationFrame(frame);
