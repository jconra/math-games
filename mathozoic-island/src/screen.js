// THE BIG SCREEN'S PICTURE in the conference room, plain numbers in the lab's plan: the projector's own (labs/wormhole/projector.js PICTURE, which needs three.js;
// tests/who.test.mjs holds the two together)
export const PICTURE = { x: [-1.48, 1.48], y: [0.91, 2.39], z: -19.674 };
// THE LAB'S MACHINE IN LIGHT (machine.js) before it: where its middle stands, in the plan (between the seat and the right half of the screen), and how many times smaller than the machine it is
// (glow: the light on the slides' own picture that shows between its two halves, slidepaint.js tunnel. From whoever's chair it is looked at it stands on the line from there to it, and is drawn as large before the
// screen as from the first seat; at one place in the room it hung beside the light for anyone but the one in that seat)
export const STANDS = { at: [1.026, 1.566, -18.72], size: 0.1, turn: 26, glow: [0.888, 1.706, -19.674], share: 0.707 };
export function standsFor(eye) { const [x, y, z] = STANDS.glow, t = Math.max(0.5, Math.min(0.95, (STANDS.at[2] - eye[2]) / (z - eye[2]))); return { at: [eye[0] + (x - eye[0]) * t, eye[1] + (y - eye[1]) * t, eye[2] + (z - eye[2]) * t], size: STANDS.size * t / STANDS.share }; }
