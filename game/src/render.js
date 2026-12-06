// The Last Light of Gull Rock — every pixel the game paints, on one canvas.
// The scene is a lamp room at dusk: a storm window with the sea beyond, the
// great brass lamp, a shelf, a workbench, the keeper's logbook, Pip the cat
// asleep on her rug, and Wren in her yellow oilskin. Everything is drawn with
// canvas paths from the seeded random source, so the same seed paints the
// same room. No images, no fonts, no network: only canvas and system fonts.
import { COLORS, DIALOGUE_BOX, FIELD, FLOOR_Y, HOTSPOTS, INV, ITEMS, slotX } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_END = 'end';

const DIALOGUE = DIALOGUE_BOX;
const TOPBAR_H = 44;

/** Wrap text to lines that fit `maxWidth` in the canvas's current font. */
function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  // Rain, precomputed from the seed: each drop falls inside the window, and its
  // position is a pure function of time, so any frame is reproducible.
  const rain = [];
  {
    let s = 1234567;
    const rnd = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
    for (let i = 0; i < 90; i += 1) {
      rain.push({ x: 96 + rnd() * 300, y: 96 + rnd() * 300, len: 10 + rnd() * 16, speed: 260 + rnd() * 220 });
    }
  }
  // Film grain, painted once into a small offscreen canvas.
  const grain = document.createElement('canvas');
  grain.width = 320;
  grain.height = 180;
  {
    const g = grain.getContext('2d');
    const img = g.createImageData(320, 180);
    let s = 987654321;
    for (let i = 0; i < img.data.length; i += 4) {
      s = (s * 1664525 + 1013904223) >>> 0;
      const v = (s >>> 24) % 48;
      img.data[i] = v;
      img.data[i + 1] = v;
      img.data[i + 2] = v;
      img.data[i + 3] = 14;
    }
    g.putImageData(img, 0, 0);
  }

  function fit() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    offsetX = (canvas.width - FIELD.width * scale) / 2;
    offsetY = (canvas.height - FIELD.height * scale) / 2;
  }

  /** Window coordinates of a logical point (for the input layer's hit tests). */
  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * FIELD.width,
      y: ((clientY - rect.top) / rect.height) * FIELD.height,
    };
  }

  function drawSkyAndSea(state) {
    // Dusk sky through the window.
    const sky = ctx.createLinearGradient(0, 96, 0, 396);
    sky.addColorStop(0, COLORS.skyTop);
    sky.addColorStop(0.55, COLORS.skyMid);
    sky.addColorStop(1, COLORS.skyLow);
    ctx.fillStyle = sky;
    ctx.fillRect(96, 96, 300, 300);
    // Low sun, half drowned in cloud.
    ctx.fillStyle = 'rgba(255, 190, 110, 0.85)';
    ctx.beginPath();
    ctx.arc(320, 168, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(43, 35, 80, 0.55)';
    ctx.beginPath();
    ctx.ellipse(300, 160, 60, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    // The sea.
    const sea = ctx.createLinearGradient(0, 250, 0, 396);
    sea.addColorStop(0, COLORS.seaFar);
    sea.addColorStop(1, COLORS.seaNear);
    ctx.fillStyle = sea;
    ctx.fillRect(96, 250, 300, 146);
    ctx.strokeStyle = 'rgba(220, 230, 255, 0.28)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 7; i += 1) {
      const y = 268 + i * 18;
      ctx.beginPath();
      ctx.moveTo(100 + ((i * 37) % 60), y);
      ctx.bezierCurveTo(160, y - 5, 240, y + 5, 392, y - 2);
      ctx.stroke();
    }
    // The Gull Rock ship, feeling its way home, one lamp burning.
    const shipX = 150 + Math.sin(state.time * 0.11) * 8;
    ctx.fillStyle = '#14101e';
    ctx.beginPath();
    ctx.moveTo(shipX, 296);
    ctx.lineTo(shipX + 66, 296);
    ctx.lineTo(shipX + 56, 308);
    ctx.lineTo(shipX + 10, 308);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(shipX + 28, 272, 5, 24);
    ctx.fillStyle = '#ffd97a';
    ctx.beginPath();
    ctx.arc(shipX + 30, 268, 4, 0, Math.PI * 2);
    ctx.fill();
    // Rain inside the window frame.
    ctx.strokeStyle = 'rgba(200, 220, 255, 0.4)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (const d of rain) {
      const y = 96 + ((d.y - 96 + state.time * d.speed) % 300);
      ctx.moveTo(d.x, y);
      ctx.lineTo(d.x - 3, y + d.len);
    }
    ctx.stroke();
  }

  function drawWindowFrame() {
    ctx.strokeStyle = COLORS.wood;
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(96, 396);
    ctx.lineTo(96, 190);
    ctx.arc(246, 190, 150, Math.PI, 0);
    ctx.lineTo(396, 396);
    ctx.stroke();
    ctx.strokeStyle = COLORS.wood;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(246, 96);
    ctx.lineTo(246, 396);
    ctx.moveTo(96, 246);
    ctx.lineTo(396, 246);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 233, 168, 0.10)';
    ctx.fillRect(96, 96, 300, 300);
  }

  function drawRoom(state) {
    // Stone walls, warm from the lamp that is not yet lit.
    const wall = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
    wall.addColorStop(0, COLORS.wall);
    wall.addColorStop(1, COLORS.wallDark);
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, FIELD.width, FLOOR_Y);
    // Stone courses.
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.18)';
    ctx.lineWidth = 2;
    for (let y = 70; y < FLOOR_Y; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(FIELD.width, y);
      ctx.stroke();
    }
    // Wooden floor with plank seams.
    const floor = ctx.createLinearGradient(0, FLOOR_Y, 0, FIELD.height);
    floor.addColorStop(0, COLORS.floor);
    floor.addColorStop(1, COLORS.floorDark);
    ctx.fillStyle = floor;
    ctx.fillRect(0, FLOOR_Y, FIELD.width, FIELD.height - FLOOR_Y);
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
    for (let x = 40; x < FIELD.width; x += 110) {
      ctx.beginPath();
      ctx.moveTo(x, FLOOR_Y);
      ctx.lineTo(x - 24, FIELD.height);
      ctx.stroke();
    }
    // Rug under the window, where Pip sleeps.
    ctx.fillStyle = COLORS.rug;
    ctx.beginPath();
    ctx.ellipse(210, 590, 120, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = COLORS.rugTrim;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(210, 590, 104, 19, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawShelf(state) {
    // The oil shelf, high on the wall.
    ctx.fillStyle = COLORS.wood;
    ctx.fillRect(430, 262, 150, 12);
    ctx.fillRect(440, 274, 10, 26);
    ctx.fillRect(560, 274, 10, 26);
    // Jars of wick-trim and grease.
    ctx.fillStyle = '#7a6a4a';
    ctx.fillRect(452, 226, 26, 36);
    ctx.fillRect(556, 226, 26, 36);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.fillRect(456, 230, 5, 28);
    if (!state.flags.oilTaken) {
      drawOilCan(505, 218, 1);
    }
  }

  function drawOilCan(x, y, s) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.fillStyle = '#a33327';
    roundRect(ctx, -22, -18, 44, 36, 6);
    ctx.fill();
    ctx.fillStyle = '#7e241b';
    ctx.fillRect(-22, 6, 44, 12);
    ctx.strokeStyle = '#5d1a13';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(20, -8);
    ctx.lineTo(34, -20);
    ctx.stroke();
    ctx.strokeStyle = '#c9a227';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(-2, -18, 10, Math.PI, 0);
    ctx.stroke();
    ctx.restore();
  }

  function drawMatches(x, y, s) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.fillStyle = '#2e4a7a';
    roundRect(ctx, -20, -12, 40, 24, 3);
    ctx.fill();
    ctx.fillStyle = COLORS.paper;
    ctx.fillRect(-20, -12, 40, 9);
    ctx.fillStyle = '#a33327';
    ctx.fillRect(-14, -9, 28, 3);
    ctx.strokeStyle = '#e8b921';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-12, 8);
    ctx.lineTo(12, 8);
    ctx.stroke();
    ctx.restore();
  }

  function drawLogbook(state) {
    // A small reading stand with the keeper's logbook open.
    ctx.strokeStyle = COLORS.wood;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(655, 420);
    ctx.lineTo(655, 470);
    ctx.moveTo(625, 470);
    ctx.lineTo(685, 470);
    ctx.stroke();
    ctx.save();
    ctx.translate(655, 380);
    ctx.rotate(-0.06);
    ctx.fillStyle = '#5d3a22';
    roundRect(ctx, -56, -28, 112, 56, 4);
    ctx.fill();
    ctx.fillStyle = COLORS.paper;
    ctx.fillRect(-50, -24, 48, 48);
    ctx.fillRect(2, -24, 48, 48);
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 1;
    for (let i = 0; i < 5; i += 1) {
      ctx.beginPath();
      ctx.moveTo(-44, -14 + i * 8);
      ctx.lineTo(-8, -14 + i * 8);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(8, -14 + i * 8);
      ctx.lineTo(44, -14 + i * 8);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawLamp(state) {
    // The great lamp on its pedestal: brass, glass, and — once lit — a beam.
    const lit = state.flags.lampLit;
    ctx.fillStyle = COLORS.brassDark;
    ctx.fillRect(878, 470, 56, 26);
    ctx.fillStyle = COLORS.brass;
    ctx.beginPath();
    ctx.moveTo(862, 470);
    ctx.lineTo(950, 470);
    ctx.lineTo(938, 440);
    ctx.lineTo(874, 440);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = COLORS.brassDark;
    ctx.fillRect(900, 330, 12, 110);
    // Glass housing.
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(872, 330);
    ctx.lineTo(940, 330);
    ctx.lineTo(928, 210);
    ctx.lineTo(884, 210);
    ctx.closePath();
    if (lit) {
      const glow = ctx.createRadialGradient(906, 270, 10, 906, 270, 190);
      glow.addColorStop(0, 'rgba(255, 217, 122, 0.9)');
      glow.addColorStop(1, 'rgba(255, 217, 122, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(700, 70, 420, 400);
      ctx.fillStyle = '#ffe9a8';
    } else {
      ctx.fillStyle = 'rgba(150, 180, 200, 0.35)';
    }
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = COLORS.brass;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(872, 330);
    ctx.lineTo(940, 330);
    ctx.lineTo(928, 210);
    ctx.lineTo(884, 210);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(906, 210);
    ctx.lineTo(906, 330);
    ctx.stroke();
    // Fresnel bands across the lens.
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(880, 250);
    ctx.lineTo(932, 250);
    ctx.moveTo(876, 290);
    ctx.lineTo(936, 290);
    ctx.stroke();
    // Cap and finial.
    ctx.fillStyle = COLORS.brass;
    ctx.beginPath();
    ctx.moveTo(876, 210);
    ctx.lineTo(936, 210);
    ctx.lineTo(924, 186);
    ctx.lineTo(888, 186);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(906, 178, 8, 0, Math.PI * 2);
    ctx.fill();
    if (lit) {
      // The beam sweeps out through the window, slow and steady.
      const a = state.beamAngle;
      const bx = 906 + Math.cos(a) * 420;
      const by = 270 + Math.sin(a) * 150;
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = COLORS.beam;
      ctx.beginPath();
      ctx.moveTo(906, 270);
      ctx.lineTo(bx - 26, by - 60);
      ctx.lineTo(bx + 26, by + 60);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      // Warm light washing the room.
      const warm = ctx.createRadialGradient(906, 270, 20, 906, 270, 520);
      warm.addColorStop(0, 'rgba(255, 210, 120, 0.20)');
      warm.addColorStop(1, 'rgba(255, 210, 120, 0)');
      ctx.fillStyle = warm;
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    }
  }

  function drawWorkbench(state) {
    // Workbench with the drawer that holds the matches.
    ctx.fillStyle = COLORS.wood;
    ctx.fillRect(1020, 470, 180, 16);
    ctx.fillRect(1032, 486, 14, 110);
    ctx.fillRect(1174, 486, 14, 110);
    ctx.fillStyle = '#4a2e1c';
    ctx.fillRect(1032, 486, 156, 34);
    ctx.strokeStyle = COLORS.brass;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(1110, 503, 7, 0, Math.PI * 2);
    ctx.stroke();
    // Tools on the bench: a hammer, a spanner, a wick-trimmer.
    ctx.strokeStyle = '#8a8f96';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(1040, 462);
    ctx.lineTo(1072, 452);
    ctx.stroke();
    ctx.fillStyle = '#5d6168';
    ctx.fillRect(1068, 444, 18, 12);
    ctx.beginPath();
    ctx.moveTo(1150, 464);
    ctx.lineTo(1178, 450);
    ctx.stroke();
    if (!state.flags.matchesTaken) drawMatches(1110, 448, 0.85);
  }

  function drawDoor(state) {
    ctx.fillStyle = '#3a2a1c';
    ctx.beginPath();
    ctx.moveTo(1180, 520);
    ctx.lineTo(1180, 260);
    ctx.arc(1225, 260, 45, Math.PI, 0);
    ctx.lineTo(1270, 520);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = COLORS.wood;
    ctx.lineWidth = 8;
    ctx.stroke();
    // Round porthole, rain beyond.
    ctx.fillStyle = '#2b3550';
    ctx.beginPath();
    ctx.arc(1225, 330, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = COLORS.brass;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(1225, 330, 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = COLORS.brass;
    ctx.beginPath();
    ctx.arc(1200, 440, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawPip(state) {
    // Pip, curled on the rug: a dark grey comma of a cat, tail wrapped round.
    const blink = state.blink > 0;
    ctx.save();
    ctx.translate(210, 572);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.beginPath();
    ctx.ellipse(0, 22, 58, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.cat;
    ctx.beginPath();
    ctx.ellipse(0, 0, 52, 30, 0, 0, Math.PI * 2);
    ctx.fill();
    // Tail curling round the body.
    ctx.strokeStyle = COLORS.catLight;
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(-8, 6, 34, 0.4, Math.PI * 1.35);
    ctx.stroke();
    // Head, ears, amber eyes.
    ctx.fillStyle = COLORS.cat;
    ctx.beginPath();
    ctx.arc(38, -14, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(24, -30);
    ctx.lineTo(28, -44);
    ctx.lineTo(36, -30);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(44, -32);
    ctx.lineTo(50, -46);
    ctx.lineTo(56, -31);
    ctx.closePath();
    ctx.fill();
    if (blink) {
      ctx.strokeStyle = '#1c1e26';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(28, -14);
      ctx.lineTo(36, -14);
      ctx.moveTo(44, -14);
      ctx.lineTo(52, -14);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#ffb347';
      ctx.beginPath();
      ctx.ellipse(32, -14, 3.4, 4.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(48, -14, 3.4, 4.6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawWren(state) {
    // Wren in her yellow oilskin: a readable silhouette — hood, coat, boots.
    const w = state.wren;
    const bob = w.walking ? Math.abs(Math.sin(w.walkPhase)) * 3 : Math.sin(state.time * 1.4) * 1;
    const swing = w.walking ? Math.sin(w.walkPhase) * 9 : 0;
    ctx.save();
    ctx.translate(w.x, FLOOR_Y - bob);
    ctx.scale(w.facing, 1);
    // Shadow.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.ellipse(0, bob + 4, 34, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    // Boots and legs.
    ctx.fillStyle = '#3a2e22';
    ctx.fillRect(-14 + swing, -26, 11, 26);
    ctx.fillRect(3 - swing, -26, 11, 26);
    ctx.fillRect(-16 + swing, -6, 15, 7);
    ctx.fillRect(1 - swing, -6, 15, 7);
    // The oilskin coat, flaring to the knees.
    ctx.fillStyle = COLORS.coat;
    ctx.beginPath();
    ctx.moveTo(-20, -28);
    ctx.quadraticCurveTo(-26, -78, -14, -92);
    ctx.lineTo(14, -92);
    ctx.quadraticCurveTo(26, -78, 20, -28);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = COLORS.coatDark;
    ctx.fillRect(-20, -32, 40, 5);
    // Arms, one swinging as she walks.
    ctx.strokeStyle = COLORS.coat;
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-14, -84);
    ctx.lineTo(-22 - swing * 0.5, -46);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(14, -84);
    ctx.lineTo(22 + swing * 0.5, -46);
    ctx.stroke();
    // Hood and face.
    ctx.fillStyle = COLORS.coat;
    ctx.beginPath();
    ctx.arc(0, -102, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.skin;
    ctx.beginPath();
    ctx.arc(5, -100, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.hair;
    ctx.beginPath();
    ctx.arc(2, -108, 10, Math.PI * 0.9, Math.PI * 2.1);
    ctx.fill();
    ctx.restore();
  }

  function drawHotspotGlints(state) {
    // Every hotspot carries a faint glint, so the scene always shows what can
    // be used; the one under the mouse glows, the keyboard-focused one rings.
    const anchors = {
      window: [246, 180], shelf: [505, 200], logbook: [655, 356],
      lamp: [906, 250], drawer: [1110, 470], pip: [210, 540], door: [1225, 330],
    };
    HOTSPOTS.forEach((h, i) => {
      const [x, y] = anchors[h.id];
      const pulse = 0.42 + 0.3 * Math.sin(state.time * 2 + i * 1.3);
      const active = state.hover === h.id || state.focus === h.id;
      ctx.save();
      ctx.globalAlpha = active ? 0.95 : pulse;
      ctx.fillStyle = COLORS.hotspot;
      ctx.beginPath();
      const r = active ? 11 : 7;
      ctx.moveTo(x, y - r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.quadraticCurveTo(x, y, x, y + r);
      ctx.quadraticCurveTo(x, y, x - r, y);
      ctx.quadraticCurveTo(x, y, x, y - r);
      ctx.fill();
      ctx.restore();
      if (state.focus === h.id) {
        ctx.save();
        ctx.strokeStyle = COLORS.focusRing;
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 5]);
        const rect = h.rect;
        roundRect(ctx, rect.x - 6, rect.y - 6, rect.w + 12, rect.h + 12, 10);
        ctx.stroke();
        ctx.restore();
      }
    });
  }

  function drawHoverLabel(state, mouse) {
    const id = state.hover;
    if (!id || !mouse) return;
    const hot = HOTSPOTS.find((h) => h.id === id);
    if (!hot) return;
    let verb = hot.verb;
    if (state.selected && hot.useVerb && hot.useVerb[state.selected]) verb = hot.useVerb[state.selected];
    else if (state.selected) verb = `Use ${ITEMS[state.selected].name} on ${hot.label}`;
    ctx.font = '600 17px Georgia, serif';
    const w = ctx.measureText(verb).width + 24;
    let x = Math.max(8, Math.min(FIELD.width - w - 8, mouse.x + 16));
    let y = Math.max(TOPBAR_H + 8, mouse.y - 34);
    ctx.fillStyle = 'rgba(20, 14, 10, 0.92)';
    roundRect(ctx, x, y, w, 28, 7);
    ctx.fill();
    ctx.strokeStyle = COLORS.uiEdge;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = COLORS.uiText;
    ctx.textBaseline = 'middle';
    ctx.fillText(verb, x + 12, y + 15);
  }

  function drawTopBar(state) {
    ctx.fillStyle = 'rgba(16, 11, 8, 0.88)';
    ctx.fillRect(0, 0, FIELD.width, TOPBAR_H);
    ctx.fillStyle = COLORS.uiText;
    ctx.font = '700 19px Georgia, serif';
    ctx.textBaseline = 'middle';
    ctx.fillText('GULL ROCK LIGHT', 18, 23);
    const stage = ['The ship is 3 leagues out', 'The ship is 2 leagues out', 'The ship is 1 league out — close to the rocks', 'The ship passes safe beyond the rocks'][state.flags.lampLit ? 3 : state.flags.tankFilled ? 2 : state.flags.oilTaken || state.flags.matchesTaken || state.flags.logRead ? 1 : 0];
    ctx.font = '16px Georgia, serif';
    ctx.fillStyle = COLORS.uiDim;
    const sw = ctx.measureText(stage).width;
    ctx.fillText(stage, 640 - sw / 2, 23);
    const goal = state.flags.lampLit ? 'The light is lit!' : state.flags.tankFilled ? 'Now it wants a flame' : 'Relight the lamp';
    ctx.fillStyle = state.flags.lampLit ? '#ffd97a' : COLORS.uiText;
    ctx.font = '600 16px Georgia, serif';
    const gw = ctx.measureText(goal).width;
    ctx.fillText(goal, FIELD.width - gw - 18, 23);
  }

  function drawDialogue(state) {
    const d = state.dialogue;
    if (!d) return;
    const box = DIALOGUE;
    ctx.fillStyle = 'rgba(16, 11, 8, 0.94)';
    roundRect(ctx, box.x, box.y, box.w, box.h, 12);
    ctx.fill();
    ctx.strokeStyle = COLORS.uiEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#ffd97a';
    ctx.font = '700 17px Georgia, serif';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(d.speaker, box.x + 22, box.y + 30);
    ctx.fillStyle = COLORS.uiText;
    ctx.font = '18px Georgia, serif';
    const lines = wrapText(ctx, d.text, box.w - 44);
    lines.forEach((line, i) => ctx.fillText(line, box.x + 22, box.y + 58 + i * 24));
    ctx.fillStyle = COLORS.uiDim;
    ctx.font = '14px Georgia, serif';
    ctx.fillText('click to continue ▸', box.x + box.w - 140, box.y + box.h - 12);
  }

  function drawItemIcon(id, x, y, s) {
    if (id === 'oil') drawOilCan(x, y, s);
    else if (id === 'matches') drawMatches(x, y, s);
  }

  function drawInventory(state) {
    ctx.fillStyle = COLORS.uiBar;
    ctx.fillRect(0, INV.y, FIELD.width, INV.h);
    ctx.fillStyle = COLORS.uiEdge;
    ctx.fillRect(0, INV.y, FIELD.width, 2);
    ctx.fillStyle = COLORS.uiDim;
    ctx.font = '700 14px Georgia, serif';
    ctx.textBaseline = 'middle';
    ctx.fillText('INVENTORY', 24, INV.y + INV.h / 2);
    for (let i = 0; i < INV.count; i += 1) {
      const x = slotX(i);
      const y = INV.y + 4;
      const id = state.inventory[i];
      ctx.fillStyle = id ? 'rgba(255, 233, 168, 0.08)' : 'rgba(255, 255, 255, 0.03)';
      roundRect(ctx, x, y, INV.slot, INV.slot, 8);
      ctx.fill();
      ctx.strokeStyle = state.selected === id && id ? '#ffd97a' : 'rgba(138, 109, 58, 0.7)';
      ctx.lineWidth = state.selected === id && id ? 3 : 1.5;
      ctx.stroke();
      if (id) drawItemIcon(id, x + INV.slot / 2, y + INV.slot / 2, 0.9);
    }
    if (state.selected) {
      ctx.fillStyle = '#ffd97a';
      ctx.font = '600 15px Georgia, serif';
      const name = `${ITEMS[state.selected].name} — ${ITEMS[state.selected].blurb}`;
      const w = ctx.measureText(name).width;
      ctx.fillText(name, FIELD.width - w - 24, INV.y + INV.h / 2);
    } else {
      ctx.fillStyle = COLORS.uiDim;
      ctx.font = '14px Georgia, serif';
      const hint = 'Click an item, then a hotspot · Tab cycles · M mutes';
      const hw = ctx.measureText(hint).width;
      ctx.fillText(hint, FIELD.width - hw - 24, INV.y + INV.h / 2);
    }
  }

  function drawTitle(state) {
    ctx.fillStyle = 'rgba(10, 8, 18, 0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f2e6c8';
    ctx.font = '700 54px Georgia, serif';
    ctx.fillText('THE LAST LIGHT', 640, 250);
    ctx.fillText('OF GULL ROCK', 640, 312);
    ctx.fillStyle = '#ffd97a';
    ctx.font = 'italic 22px Georgia, serif';
    ctx.fillText('One keeper. One cat. One dark lamp. One ship coming home.', 640, 362);
    ctx.fillStyle = COLORS.uiText;
    ctx.font = '19px Georgia, serif';
    ctx.fillText('Click to begin — or press Enter', 640, 440);
    ctx.fillStyle = COLORS.uiDim;
    ctx.font = '16px Georgia, serif';
    ctx.fillText('Mouse to walk and use · Tab + Enter for keyboard · 1 / 2 picks an item · M mutes', 640, 476);
    ctx.textAlign = 'left';
  }

  function drawEnd(state) {
    ctx.fillStyle = 'rgba(10, 8, 18, 0.45)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd97a';
    ctx.font = '700 52px Georgia, serif';
    ctx.fillText('THE LIGHT IS BACK', 640, 300);
    ctx.fillStyle = '#f2e6c8';
    ctx.font = 'italic 23px Georgia, serif';
    ctx.fillText('The Gull Rock ship passes safe beyond the rocks.', 640, 350);
    ctx.font = '19px Georgia, serif';
    ctx.fillText('Wren Halloway, keeper of Gull Rock, kept the light.', 640, 388);
    ctx.fillStyle = COLORS.uiDim;
    ctx.font = '16px Georgia, serif';
    ctx.fillText('Click to play again', 640, 440);
    ctx.textAlign = 'left';
  }

  function drawVignette() {
    const v = ctx.createRadialGradient(640, 360, 320, 640, 360, 780);
    v.addColorStop(0, 'rgba(0, 0, 0, 0)');
    v.addColorStop(1, 'rgba(0, 0, 0, 0.42)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.drawImage(grain, 0, 0, FIELD.width, FIELD.height);
    ctx.restore();
  }

  function draw(state, screen, mouse) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0e0a12';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
    drawRoom(state);
    drawSkyAndSea(state);
    drawWindowFrame();
    drawShelf(state);
    drawLogbook(state);
    drawLamp(state);
    drawWorkbench(state);
    drawDoor(state);
    drawPip(state);
    drawWren(state);
    drawHotspotGlints(state);
    drawTopBar(state);
    drawDialogue(state);
    drawInventory(state);
    drawHoverLabel(state, mouse);
    if (screen === SCREEN_TITLE) drawTitle(state);
    else if (screen === SCREEN_END) drawEnd(state);
    drawVignette();
    canvas.style.cursor = state.hover ? 'pointer' : 'default';
  }

  return { fit, draw, toLogical };
}
