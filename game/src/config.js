// The Last Light of Gull Rock — every tuning number, colour and hotspot in one place.
// The scene is a fixed 1280x720 logical area; the renderer scales it to the window,
// so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Where Wren walks: the floor line of the lamp room. */
export const FLOOR_Y = 596;

export const PLAYER = {
  startX: 640,
  speed: 230, // logical pixels a second
  bodyWidth: 46,
  bodyHeight: 118,
};

export const COLORS = {
  skyTop: '#2b2350',
  skyMid: '#7a4a6e',
  skyLow: '#e08a4e',
  seaFar: '#3d4a6b',
  seaNear: '#232c4a',
  wall: '#4a3428',
  wallDark: '#33241c',
  floor: '#5d4128',
  floorDark: '#46301d',
  wood: '#6e4a2f',
  brass: '#c9a227',
  brassDark: '#8a6d1a',
  glass: '#bcd8e8',
  coat: '#e8b921',
  coatDark: '#b98f12',
  skin: '#e8b98a',
  hair: '#5a3a22',
  cat: '#3a3f4a',
  catLight: '#565d6e',
  rug: '#7a2e2e',
  rugTrim: '#c9a227',
  paper: '#efe3c2',
  ink: '#2e2620',
  lampGlow: '#ffd97a',
  beam: 'rgba(255, 225, 140, 0.55)',
  uiBar: 'rgba(20, 14, 10, 0.92)',
  uiEdge: '#8a6d3a',
  uiText: '#f2e6c8',
  uiDim: '#b8a888',
  hotspot: '#ffe9a8',
  focusRing: '#ffffff',
};

export const ITEMS = {
  oil: {
    id: 'oil',
    name: 'Oil Can',
    blurb: 'A full can of lamp oil, heavy and sloshing.',
  },
  matches: {
    id: 'matches',
    name: 'Matches',
    blurb: 'A box of dry matches. Praise the saints.',
  },
};

/**
 * Hotspots of the lamp room. `rect` is the clickable area, `stand` is where Wren
 * walks to before interacting, `verb` is the label shown on hover (or with a
 * selected inventory item, `useVerb`).
 */
export const HOTSPOTS = [
  {
    id: 'window',
    label: 'Storm Window',
    verb: 'Look out the window',
    rect: { x: 96, y: 96, w: 300, h: 300 },
    stand: { x: 250, y: FLOOR_Y },
  },
  {
    id: 'shelf',
    label: 'Oil Shelf',
    verb: 'Take the oil can',
    rect: { x: 430, y: 150, w: 150, h: 120 },
    stand: { x: 505, y: FLOOR_Y },
  },
  {
    id: 'logbook',
    label: "Keeper's Logbook",
    verb: 'Read the logbook',
    rect: { x: 600, y: 330, w: 110, h: 90 },
    stand: { x: 655, y: FLOOR_Y },
  },
  {
    id: 'lamp',
    label: 'The Great Lamp',
    verb: 'Look at the lamp',
    useVerb: { oil: 'Pour oil into the lamp', matches: 'Strike a match for the lamp' },
    rect: { x: 800, y: 130, w: 220, h: 330 },
    stand: { x: 905, y: FLOOR_Y },
  },
  {
    id: 'drawer',
    label: 'Workbench Drawer',
    verb: 'Open the drawer',
    rect: { x: 1020, y: 430, w: 150, h: 90 },
    stand: { x: 1095, y: FLOOR_Y },
  },
  {
    id: 'pip',
    label: 'Pip the Cat',
    verb: 'Talk to Pip',
    rect: { x: 150, y: 520, w: 120, h: 80 },
    stand: { x: 210, y: FLOOR_Y },
  },
  {
    id: 'door',
    label: 'Gallery Door',
    verb: 'Try the door',
    rect: { x: 1180, y: 180, w: 90, h: 340 },
    stand: { x: 1175, y: FLOOR_Y },
  },
];

/** Inventory strip geometry, shared by the world, the renderer and the input. */
export const INV = { y: 648, h: 64, slot: 56, gap: 10, count: 6 };
export function slotX(i) {
  const total = INV.count * INV.slot + (INV.count - 1) * INV.gap;
  return Math.round(640 - total / 2 + i * (INV.slot + INV.gap));
}

/** The dialogue box, shared by the world (clicks on it only dismiss it) and the renderer. */
export const DIALOGUE_BOX = { x: 280, y: 512, w: 720, h: 124 };

/** The ship's distance, in leagues, at each stage of the night. */
export const SHIP_STAGES = [
  { leagues: 3, note: 'The ship is 3 leagues out' },
  { leagues: 2, note: 'The ship is 2 leagues out' },
  { leagues: 1, note: 'The ship is 1 league out — close to the rocks' },
  { leagues: 0, note: 'The ship passes safe beyond the rocks' },
];
