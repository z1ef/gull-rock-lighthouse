// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between three screens: title, play and
// the ending. A click on the title begins; a click after the ending restarts.
//
// ?seed=N fixes the random source. ?shot=start|play|puzzle|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { STEP } from './config.js';
import { createRandom } from './random.js';
import {
  EVENT_DENIED, EVENT_LIT, EVENT_MEOW, EVENT_PAGE, EVENT_PICKUP, EVENT_TALK, EVENT_USE,
  createWorld,
} from './world.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_END, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 1;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const audio = createAudio();
const world = createWorld(createRandom(seed), audio);
const renderer = createRenderer(canvas);
renderer.fit();
window.addEventListener('resize', () => renderer.fit());

function playEvents(events) {
  if (events & EVENT_PICKUP) audio.pickup();
  if (events & EVENT_PAGE) audio.page();
  if (events & EVENT_USE) audio.pour();
  if (events & EVENT_LIT) {
    audio.strike();
    setTimeout(() => audio.light(), 240);
  }
  if (events & EVENT_DENIED) audio.denied();
  if ((events & EVENT_TALK) || (events & EVENT_MEOW)) audio.meow();
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, null);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

if (shot) {
  runShot(shot);
} else {
  const input = createInput(canvas, renderer.toLogical);
  let screen = SCREEN_TITLE;
  let last = performance.now();
  let lastDialogue = null;

  function setStatus(text) {
    status.textContent = text;
  }

  function startGame() {
    audio.unlock();
    screen = SCREEN_PLAY;
    const events = world.step(0, [{ type: 'intro' }]);
    playEvents(events);
    setStatus('Gull Rock Light — click the floor to walk, click a hotspot to use it. The lamp is dark.');
  }

  function frame(now) {
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    const { actions, mouse } = input.takeActions();
    const worldActions = [];
    for (const action of actions) {
      if (action.type === 'mute') {
        audio.toggleMute();
      } else if (action.type === 'click' && screen === SCREEN_TITLE) {
        startGame();
      } else if (action.type === 'activate' && screen === SCREEN_TITLE) {
        startGame();
      } else if (action.type === 'click' && screen === SCREEN_END) {
        world.reset();
        screen = SCREEN_PLAY;
        world.step(0, [{ type: 'intro' }]);
      } else {
        worldActions.push(action);
      }
    }
    let steps = Math.floor(elapsed / STEP);
    if (steps === 0 && elapsed > 0) steps = 1;
    let events = 0;
    for (let i = 0; i < steps; i += 1) {
      events |= world.step(STEP, i === 0 ? worldActions : []);
    }
    playEvents(events);
    if (world.state.endShown && screen === SCREEN_PLAY) {
      screen = SCREEN_END;
      setStatus('The light is back — the Gull Rock ship passes safe. Click to play again.');
    }
    // Hover follows the mouse, for the cursor and the hotspot label.
    world.state.hover = screen === SCREEN_PLAY && !world.state.dialogue
      ? (world.hotspotAt(mouse.x, mouse.y) || {}).id || null
      : null;
    const d = world.state.dialogue;
    if (d !== lastDialogue) {
      lastDialogue = d;
      if (d) setStatus(`${d.speaker}: ${d.text}`);
    }
    renderer.draw(world.state, screen, mouse);
    requestAnimationFrame(frame);
  }
  setStatus('The Last Light of Gull Rock — press Enter or click to begin.');
  requestAnimationFrame(frame);
}
