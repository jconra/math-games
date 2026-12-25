// WHAT THE LAB'S SCREENS AND SIGNS SAY (plain words, no three.js, so the tests can read them). The station kit draws its
// screens and stencils on two sheets, with a space station's words; signs.js paints these over them for this page only.
export const SCREENS = {
  // each of the kit's four screens, by the kit's own name for its place on the sheet
  status: { title: 'WORMHOLE FIELD', bars: [['POWER', 0.84], ['FIELD', 0.92], ['COOLANT', 0.71], ['COILS', 0.55]] },
  terminal: { lines: ['> CAPACITOR BANK ..... CHARGED', '> FIELD STRENGTH ..... 11 T', '> COIL TEMPERATURE ... 4 K', '> COOLANT PUMPS ...... OK', '> MACHINE ROOM ....... CLEAR', '> CONTROL ROOM ....... READY', '> COUNTDOWN .......... HOLD', '> _'], waits: 'HOLD', field: '11 T' },
  radar: { title: 'FIELD MAP', side: ['UPPER COIL', 'GAP', 'LOWER COIL'] },
  math: { title: 'COUNTDOWN', clock: '00:10:00', foot: 'TEST 41' },
};
// stencils: [the kit's label whose place on the sheet it takes, what it says here]. Lockers and crates ask for the kit's
// CREW and CARGO by name; the rest are this lab's signs (parts.js labSign)
export const STENCILS = [['CREW', 'TOOLS'], ['CARGO', 'PARTS'], ['HAB-A', 'CONTROL ROOM'], ['DECK 1', 'MACHINE ROOM'], ['GALLEY', 'CONFERENCE'], ['DOCK-4', 'FABRICATORS'], ['ENG-1', 'CAPACITORS'], ['FUEL', 'PUMP ROOM'], ['HANGAR', 'STORE ROOM'],
  ['QUARTERS', 'CLOSET'], ['BUS-C', 'COIL POWER'], ['BUS-D', 'HIGH VOLTAGE'], ['BRIDGE', 'BANK 1'], ['KESTREL', 'BANK 2'],
  ['LAB-3', 'TEST 41'], ['O2', 'HELIUM'], ['AIR-2', 'COOLANT'], ['PAD 1', 'NO ENTRY'], ['TERMINAL', 'DATA'], ['DECK 2', 'ROOF']];
export const SIGNS = STENCILS.slice(2).map(([, w]) => w);
// the letters, on a sheet where each word has 512 x 128 dots: how high the type is at most, how much of its own width a long word's
// letters keep at least, and how many dots stay clear at the two ends together
export const LETTERS = { most: 112, thin: 0.72, edge: 24 };

// EACH ROOM'S NAME ON THE HALLWAY'S SIGNS, a line each, and its own colour: the bar on its signs and its line on the floor
// (rooms/hall.js)
export const ROOM_SIGNS = {
  conf: { lines: ['CONFERENCE', 'ROOM'], c: '#d2d1ca' }, machine: { lines: ['MACHINE', 'ROOM'], c: '#a8402b' }, cap: { lines: ['CAPACITORS'], c: '#cfa02c' }, store: { lines: ['STORE', 'ROOM'], c: '#c4c3bc' },
  closet: { lines: ['CLOSET'], c: '#7f868c' }, control: { lines: ['CONTROL', 'ROOM'], c: '#e3661c' }, fab: { lines: ['FABRICATORS'], c: '#5c8a62' }, pump: { lines: ['PUMP', 'ROOM'], c: '#4d84a0' }, lobby: { lines: ['LOBBY'], c: '#8a6a52' },
};
// the lab's own name, on the lobby's wall and over its front doors
export const LAB_NAME = 'WORMHOLE LAB';
// over the hallway's board of all the tests
export const TESTS = 'FORTY TESTS SO FAR';
// the safety posters: a picture (signs.js draws it) with a few large words over and under it
export const POSTERS = {
  goggles: { over: 'EYES ON', under: ['GOGGLES IN', 'THE LAB, ALWAYS'], c: '#e3661c' },
  rail: { over: 'STAY BACK', under: ['BEHIND THE', 'YELLOW LINE'], c: '#d6a21f' },
  lamps: { over: 'POWER OUT?', under: ['FOLLOW THE', 'RED LAMPS OUT'], c: '#b5321f' },
};
// what is pinned on the noticeboard, besides the map of the building: [title, its lines]
export const NOTICES = { test: ['TEST 41 TODAY', ['MEETING FIRST', 'THEN ALL TO THE', 'CONTROL ROOM']], shifts: ['SHIFTS', ['MON  PUMPS', 'TUE  COILS', 'WED  POWER', 'THU  CLEAN-UP']], glove: ['LOST', ['ONE LEFT', 'GLOVE']], cake: ['CAKE', ['FRIDAY AT 3', 'BRING A FORK']] };
