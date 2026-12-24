// THE THINGS IN THE ROOMS, as numbers only (no three.js, so the tests read it as it is): the maker's own models with the
// sizes they are drawn at, and how much floor every piece of furniture takes, so building.js can say when one thing stands
// in another, in a wall or in a rib, or when a small thing hangs over the edge of its table.

// HIS MODELS (models.js draws them; every one stands on y = 0 and faces +z). His files have no size of their own (the
// longest side of each is 1), so `scale` is metres to one of his units. A person is 1.75 m, a door 1.1 m wide and 2.2 m high.
//   the Fabricator: 0.9 m wide and 0.77 m high, on a machine stand 0.62 m high (labStand): its bed at 0.85 m, where a person
//   works standing, its top at 1.39 m, about the chest
//   the LargeFabricator: 3.2 m wide and 2.5 m high, just under the lamps: a person could stand in it
//   the lab equipment: the tall things about as high as a person, the bench things as they are on a real bench
// lights: [at, strength, colour, facing, reach], what each throws on the room round it (worked into the saved light)
const BLUE = [0.35, 0.7, 1];
// THE MOST TRIANGLES a room's own things may have, its walls and floor not counted (tools/remake.mjs check says what each has):
// the machine room, the fabricator lab and the capacitor room a little over what they hold today, every other room 30,000
export const BUDGET = { machine: 60000, fab: 50000, cap: 45000 }, budgetOf = (id) => BUDGET[id] || 30000;
// how bright their screens and lamps are with the power on, and with it out (models.js glowing: a dead screen only just shows)
export const GLOW = { on: 1.7, off: 0.012 };
export const MODELS = {
  makerFab: { name: 'Fabricator', kinds: { Fabricator: { scale: 0.9, lights: [[[0, 0.34, 0.05], 0.12, BLUE, [0, 1, 0], 2], [[0.16, 0.43, 0.38], 0.05, [0.3, 0.4, 1], [0, 0.2, 1], 1.4]] } } },
  makerLarge: { name: 'Large fabricator', kinds: { LargeFabricator: { scale: 3.2, lights: [[[0, 0.75, 0.2], 1.1, BLUE, [0, 0.6, 0.8], 4.5], [[0, 1.1, 1.3], 0.5, BLUE, [0, 0.2, 1], 4]] } } },
  makerLab: { name: 'Lab equipment', kinds: {
    SpecimenTank: { scale: 3.2, lights: [[[0, 1.1, 0.6], 0.8, [0.3, 0.75, 1], [0, 0, 1], 4]] }, Freezer: { scale: 5.3, lights: [[[0, 1.6, 0.7], 0.12, BLUE, [0, 0, 1], 2]] }, ComputerConsole: { scale: 3.1, lights: [[[0, 1.1, 0.5], 0.5, BLUE, [0, 0.2, 1], 3]] },
    Microscope: { scale: 1.1 }, Centrifuge: { scale: 1.15 }, PipetteStation: { scale: 1.6 }, RobotArm: { scale: 1.7 },
  } },
};
// HOW MUCH ROOM each takes, in its own frame: [x from, to, z from, to, y from, to] in metres, to the centimetre, measured from
// the built pieces (`tools/remake.mjs check` compares the two; `sizes` prints them). A part only one room has says its own size,
// in that room's file
export const FOOT_OF = {
  'makerFab:Fabricator': [-0.45, 0.45, -0.29, 0.3, 0, 0.77], 'makerLarge:LargeFabricator': [-1.6, 1.6, -1.23, 1.23, 0, 2.48],
  'makerLab:SpecimenTank': [-0.49, 0.49, -0.46, 0.46, 0, 1.9], 'makerLab:Freezer': [-0.51, 0.51, -0.53, 0.53, 0, 1.84],
  'makerLab:ComputerConsole': [-0.61, 0.61, -0.48, 0.48, 0, 1.47], 'makerLab:Microscope': [-0.15, 0.15, -0.2, 0.2, 0, 0.45],
  'makerLab:Centrifuge': [-0.2, 0.2, -0.2, 0.2, 0, 0.43], 'makerLab:PipetteStation': [-0.13, 0.13, -0.17, 0.17, 0, 0.3],
  'makerLab:RobotArm': [-0.18, 0.18, -0.26, 0.26, 0, 0.61], 'labThing:microscope': [-0.09, 0.09, -0.13, 0.14, 0, 0.42],
  'labThing:tubes': [-0.14, 0.14, -0.04, 0.04, 0, 0.15], 'labThing:supply': [-0.26, 0.14, -0.12, 0.24, 0, 0.16],
  'labThing:solder': [-0.15, 0.15, -0.1, 0.21, 0, 0.2], 'labThing:scope': [-0.17, 0.17, -0.07, 0.17, 0, 0.23],
  'labThing:meter': [-0.13, 0.13, -0.09, 0.13, 0, 0.05], 'labThing:tablet': [-0.13, 0.17, -0.09, 0.09, 0, 0.01],
  'labThing:cable': [-0.14, 0.27, -0.12, 0.12, 0, 0.06], 'labThing:mug': [-0.04, 0.07, -0.04, 0.04, 0, 0.1],
  'labThing:clipboard': [-0.12, 0.12, -0.16, 0.16, 0, 0.02], 'cabinet:double': [-0.6, 0.6, 0, 0.6, 0, 2.05],
  'crate:small': [-0.3, 0.3, -0.3, 0.3, 0, 0.6], 'crate:large': [-0.6, 0.6, -0.6, 0.6, 0, 1.1], 'crate:long': [-1, 1, -0.41, 0.41, 0, 0.75],
  'crate:cart': [-0.47, 0.47, -0.28, 0.29, 0, 1.16], 'labShelf:three': [-1.43, 1.43, -0.34, 0.34, 0, 2.3],
  'labBench:drawers': [-0.9, 0.9, 0, 0.66, 0, 1.01], 'bench:packing': [-1.8, 1.8, -0.45, 0.45, 0, 1.42], 'table:long': [-1, 1, -0.45, 0.45, 0, 0.76],
  'desk:': [-0.7, 0.7, 0, 0.62, 0, 1.34], 'chair:desk': [-0.29, 0.3, -0.32, 0.32, 0, 1.07], 'chair:stool': [-0.21, 0.21, -0.21, 0.21, 0, 0.51],
  'chair:bench': [-0.86, 0.86, -0.21, 0.21, 0, 0.47], 'pallet:boxes': [-0.6, 0.6, -0.5, 0.5, 0, 0.93],
  'dispenser:drinks': [-0.45, 0.45, 0, 0.57, 0, 1.95], 'planter:tall': [-0.55, 0.55, -0.54, 0.48, 0, 2.25],
  'planter:long': [-0.82, 0.82, -0.26, 0.27, 0, 1.19],
};
