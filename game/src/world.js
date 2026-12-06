// The Last Light of Gull Rock — the whole game in fixed 1/60 s steps. No drawing
// here, no input here: step() takes actions and returns the events that happened,
// so the main loop can play the matching sounds. Clicking is the whole game:
// click the floor to walk, click a hotspot to use it, click an inventory item
// to pick it up and then a hotspot to use it there. Tab cycles hotspots, Enter
// uses the focused one, 1/2 picks an inventory item, Esc closes a dialogue.
//
// The puzzle is a story, not a combination lock: the logbook says the lamp
// drinks a full can before it will burn, so oil goes in first and a match
// second. Pip the cat remembers what you did: what she says changes after you
// read the log, and again after the lamp is lit.
import { DIALOGUE_BOX, FLOOR_Y, HOTSPOTS, INV, ITEMS, PLAYER, STEP, slotX } from './config.js';

export const EVENT_PICKUP = 1;
export const EVENT_USE = 2;
export const EVENT_TALK = 4;
export const EVENT_LIT = 8;
export const EVENT_DENIED = 16;
export const EVENT_PAGE = 32;
export const EVENT_MEOW = 64;

const WREN_INTRO = 'Another night, another storm. The lamp is dark, and the Gull Rock ship is due before dawn.';

function freshState() {
  return {
    time: 0,
    wren: { x: PLAYER.startX, targetX: null, facing: -1, walkPhase: 0, walking: false },
    inventory: [],
    selected: null,
    flags: { oilTaken: false, matchesTaken: false, logRead: false, tankFilled: false, lampLit: false, won: false },
    dialogue: null,
    hover: null,
    focus: null,
    pending: null,
    endTimer: -1,
    endShown: false,
    // The beam starts pointing up and out to sea, through the storm window.
    beamAngle: 2.97,
    blink: 0,
    blinkTimer: 2.4,
    started: false,
  };
}

export function createWorld(random, audio) {
  const state = freshState();
  const sfx = audio || { click() {}, pickup() {}, page() {}, pour() {}, strike() {}, light() {}, meow() {}, horn() {}, denied() {} };

  function say(speaker, text) {
    state.dialogue = { speaker, text };
  }

  function shipStage() {
    if (state.flags.lampLit) return 3;
    if (state.flags.tankFilled) return 2;
    if (state.flags.oilTaken || state.flags.matchesTaken || state.flags.logRead) return 1;
    return 0;
  }

  function pipLine() {
    if (state.flags.lampLit) return 'Pip purrs against your leg. She knew you would do it.';
    if (state.flags.logRead) return 'Pip flicks her tail toward the logbook. She was here for that entry, too.';
    return 'Pip watches you with amber eyes. She remembers the last storm.';
  }

  function hotspotById(id) {
    return HOTSPOTS.find((h) => h.id === id) || null;
  }

  function giveItem(id) {
    if (!state.inventory.includes(id)) state.inventory.push(id);
  }

  function startWalkTo(x, pending) {
    state.wren.targetX = Math.max(90, Math.min(1210, x));
    state.pending = pending || null;
  }

  /** The interaction itself, once Wren has arrived: the same code a click runs. */
  function interactNow(id) {
    const f = state.flags;
    let events = 0;
    switch (id) {
      case 'window': {
        say('Wren', 'Rain hammers the glass. Somewhere out there, the Gull Rock ship is feeling its way home.');
        break;
      }
      case 'shelf': {
        if (!f.oilTaken) {
          f.oilTaken = true;
          giveItem('oil');
          say('Wren', 'Full can, heavy. The lamp drinks deep.');
          events |= EVENT_PICKUP;
        } else {
          say('Wren', 'The shelf holds jars of wick-trim and grease. Nothing else the lamp wants.');
        }
        break;
      }
      case 'drawer': {
        if (!f.matchesTaken) {
          f.matchesTaken = true;
          giveItem('matches');
          say('Wren', 'Dry matches, praise the saints.');
          events |= EVENT_PICKUP;
        } else {
          say('Wren', 'Empty now, but for one bent nail.');
        }
        break;
      }
      case 'logbook': {
        f.logRead = true;
        say("Keeper's Log", '\u201CThe lamp drinks a full can before it will burn. Light it before the ship rounds the point.\u201D — M. Halloway, last winter.');
        events |= EVENT_PAGE;
        break;
      }
      case 'lamp': {
        if (f.lampLit) {
          say('Wren', 'The great lamp turns, throwing its beam across the water.');
        } else if (!f.tankFilled) {
          say('Wren', 'The lamp is dark. Its tank is empty and the wick is dry.');
        } else {
          say('Wren', 'The tank is full. Now it only wants a flame.');
        }
        break;
      }
      case 'pip': {
        say('Pip', pipLine());
        events |= EVENT_TALK | EVENT_MEOW;
        break;
      }
      case 'door': {
        say('Wren', f.lampLit ? 'The storm can wait. The light is lit.' : 'Not yet. The light comes first.');
        break;
      }
      default:
        break;
    }
    return events;
  }

  /** Use the selected inventory item on a hotspot. */
  function useItemOn(itemId, id) {
    const f = state.flags;
    let events = 0;
    const refuse = (text) => {
      say('Wren', text);
      return EVENT_DENIED;
    };
    if (id === 'lamp') {
      if (itemId === 'oil') {
        if (f.lampLit) return refuse('The lamp is burning already. Leave it be.');
        if (f.tankFilled) return refuse('The tank is full already.');
        f.tankFilled = true;
        state.inventory = state.inventory.filter((i) => i !== 'oil');
        state.selected = null;
        say('Wren', 'Oil glugs into the tank. One can, exactly enough.');
        events |= EVENT_USE;
      } else if (itemId === 'matches') {
        if (f.lampLit) return refuse('The lamp is burning bright. Leave it be.');
        if (!f.tankFilled) {
          say('Wren', 'The wick catches, sputters, dies. It needs oil first.');
          events |= EVENT_DENIED;
        } else {
          f.lampLit = true;
          f.won = true;
          state.inventory = state.inventory.filter((i) => i !== 'matches');
          state.selected = null;
          state.endTimer = 1.6;
          say('Wren', 'Steady now… there. Burn, you beautiful old thing. Burn!');
          events |= EVENT_LIT;
        }
      }
      return events;
    }
    if (id === 'pip') {
      if (itemId === 'oil') return refuse('Pip sniffs the can and walks away, offended.');
      return refuse('Pip bats at the matchbox, then loses interest.');
    }
    if (itemId === 'oil') return refuse('The oil belongs in the lamp, not there.');
    return refuse('Nothing here wants burning.');
  }

  function hotspotAt(x, y) {
    for (let i = HOTSPOTS.length - 1; i >= 0; i -= 1) {
      const r = HOTSPOTS[i].rect;
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return HOTSPOTS[i];
    }
    return null;
  }

  function itemSlotAt(x, y) {
    if (y < INV.y || y > INV.y + INV.h) return -1;
    for (let i = 0; i < state.inventory.length; i += 1) {
      const x0 = slotX(i);
      if (x >= x0 && x <= x0 + INV.slot) return i;
    }
    return -1;
  }

  function clickAt(x, y) {
    let events = 0;
    if (state.dialogue) {
      state.dialogue = null;
      // A click on the dialogue box itself only dismisses the line; a click
      // anywhere else dismisses it and acts, so one click is always enough.
      if (x >= DIALOGUE_BOX.x && x <= DIALOGUE_BOX.x + DIALOGUE_BOX.w
        && y >= DIALOGUE_BOX.y && y <= DIALOGUE_BOX.y + DIALOGUE_BOX.h) return events;
    }
    if (state.flags.won && state.endShown) {
      reset();
      return events;
    }
    const slot = itemSlotAt(x, y);
    if (slot >= 0) {
      const id = state.inventory[slot];
      state.selected = state.selected === id ? null : id;
      sfx.click();
      return events;
    }
    const hot = hotspotAt(x, y);
    if (hot) {
      if (state.selected) {
        const itemId = state.selected;
        startWalkTo(hot.stand.x, { use: itemId, on: hot.id });
      } else {
        startWalkTo(hot.stand.x, { interact: hot.id });
      }
      return events;
    }
    if (y > 380) startWalkTo(x, null);
    return events;
  }

  function arrive() {
    const p = state.pending;
    state.pending = null;
    if (!p) return 0;
    if (p.interact) return interactNow(p.interact);
    if (p.use) return useItemOn(p.use, p.on);
    return 0;
  }

  function step(dt, actions) {
    state.time += dt;
    let events = 0;
    for (const a of actions || []) {
      if (a.type === 'click') events |= clickAt(a.x, a.y);
      else if (a.type === 'hover') state.hover = a.id;
      else if (a.type === 'tab') {
        const list = HOTSPOTS;
        const cur = list.findIndex((h) => h.id === state.focus);
        const next = list[(cur + a.dir + list.length) % list.length];
        state.focus = next.id;
        sfx.click();
      } else if (a.type === 'activate') {
        if (state.dialogue) state.dialogue = null;
        else if (state.focus) {
          const hot = hotspotById(state.focus);
          if (state.selected) startWalkTo(hot.stand.x, { use: state.selected, on: hot.id });
          else startWalkTo(hot.stand.x, { interact: hot.id });
        }
      } else if (a.type === 'select') {
        const id = state.inventory[a.index];
        if (id) {
          state.selected = state.selected === id ? null : id;
          sfx.click();
        }
      } else if (a.type === 'escape') {
        if (state.dialogue) state.dialogue = null;
        else state.selected = null;
      } else if (a.type === 'move') {
        startWalkTo(state.wren.x + a.dir * 140, null);
      } else if (a.type === 'intro') {
        if (!state.started) {
          state.started = true;
          say('Wren', WREN_INTRO);
        }
      }
    }
    // Walking.
    const w = state.wren;
    if (w.targetX !== null) {
      const dx = w.targetX - w.x;
      const stepLen = PLAYER.speed * dt;
      if (Math.abs(dx) <= stepLen) {
        w.x = w.targetX;
        w.targetX = null;
        w.walking = false;
        events |= arrive();
      } else {
        w.facing = dx > 0 ? 1 : -1;
        w.x += Math.sign(dx) * stepLen;
        w.walking = true;
        w.walkPhase += dt * 11;
      }
    } else {
      w.walking = false;
    }
    // The lamp's beam sweeps once it is lit; Pip blinks on her own clock.
    if (state.flags.lampLit) state.beamAngle += dt * 0.35;
    state.blinkTimer -= dt;
    if (state.blinkTimer <= 0) {
      state.blink = 0.14;
      state.blinkTimer = 2.2 + random.next() * 2.4;
    }
    if (state.blink > 0) state.blink -= dt;
    if (state.endTimer > 0) {
      state.endTimer -= dt;
      if (state.endTimer <= 0) {
        state.endShown = true;
        sfx.horn();
      }
    }
    return events;
  }

  function reset() {
    const fresh = freshState();
    Object.keys(state).forEach((k) => delete state[k]);
    Object.assign(state, fresh);
  }

  return {
    state,
    reset,
    step,
    clickAt,
    interactNow,
    giveItem,
    hotspotAt,
    itemSlotAt,
    hotspotById,
    shipStage,
    say,
    startWalkTo,
    itemName(id) {
      return ITEMS[id] ? ITEMS[id].name : id;
    },
  };
}
