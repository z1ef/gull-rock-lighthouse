// The screenshot scenes behind ?shot=start|play|puzzle|end. Each one plays the
// real rules forward from a fresh world — the same clicks a player would make,
// driven through the world's own clickAt — so the frame is what a short game
// really looks like, and the same seed always gives the same frame. After each
// staged beat Wren walks clear of the dialogue box, so the character, the
// dialogue and the inventory all read in the frame.
//
// start:  Wren has the oil can and the matches, and Pip is talking — the cover:
//         painted scene, character, three glinting hotspots, a dialogue line,
//         and an inventory strip with two objects.
// play:   Wren pours the oil into the great lamp.
// puzzle: Wren strikes the match; the lamp catches and the beam wakes.
// end:    The light is back, and the ending banner is up.
import { STEP } from './config.js';
import { SCREEN_END, SCREEN_PLAY } from './render.js';

function stepN(world, n) {
  for (let i = 0; i < n; i += 1) world.step(STEP, []);
}

/** Walk Wren to x with the real walk, then let her settle. */
function walkTo(world, x) {
  world.startWalkTo(x, null);
  stepN(world, 60);
}

/** Take the oil can from the shelf and the matches from the drawer. */
function takeBoth(world) {
  world.interactNow('shelf');
  world.interactNow('drawer');
  world.state.dialogue = null;
}

/** Pour the oil into the lamp, from beside it. */
function pourOil(world) {
  const s = world.state;
  s.wren.x = 905;
  s.wren.facing = 1;
  s.selected = 'oil';
  world.clickAt(906, 250);
  stepN(world, 30);
}

/** Strike a match for the lamp, once its tank is full. */
function strikeMatch(world) {
  const s = world.state;
  s.dialogue = null;
  s.selected = 'matches';
  world.clickAt(906, 250);
}

export function stageShot(name, world) {
  world.reset();
  const s = world.state;
  if (name === 'play') {
    takeBoth(world);
    pourOil(world);
    walkTo(world, 1060);
    s.wren.facing = -1;
    return { screen: SCREEN_PLAY };
  }
  if (name === 'puzzle') {
    takeBoth(world);
    pourOil(world);
    strikeMatch(world);
    stepN(world, 48);
    walkTo(world, 1060);
    s.wren.facing = -1;
    return { screen: SCREEN_PLAY };
  }
  if (name === 'end') {
    takeBoth(world);
    pourOil(world);
    strikeMatch(world);
    stepN(world, 48);
    walkTo(world, 1060);
    stepN(world, 40);
    s.wren.facing = -1;
    return { screen: SCREEN_END };
  }
  // start — the cover.
  takeBoth(world);
  s.wren.x = 1060;
  s.wren.facing = -1;
  world.interactNow('pip');
  stepN(world, 12);
  return { screen: SCREEN_PLAY };
}
