// THE LAB'S CIRCULAR SAW (systems.js has it as `saw`). The game's maker, 2027-01-01: "you need to collect the hand saw before you can make things like the crate. The hand saw should also have a battery life." "I was thinking it
// would be on the table or something." "Instead of crafting the saw, it should be able to craft a battery charger for when it runs low on power. That way you can start out making a few things with the saw before it runs out."
//   It lies on a table in the lab with a full battery. What is built of cut logs (rules_things.js `saw`) wants it, on you or in a crate near by, and takes one cut; so does a batch of boards at the workbench, made only once it is found (with none left
//   the bench's own hand saw does it, slower). What leads to power wants no saw, so an empty battery never shuts anybody in. The charger is made at the fabricator and placed from above: the saw lies in it, filling, till you take it.
//   G.of.saw:  got: is it found        left: cuts in the battery        why(at): what is in the way of a cut there, in a few words, or null        spend(): one cut is gone        spot: where it lies in the lab, or null
// Numbers: rules_stations.js STATIONS.saw.
import * as THREE from 'three';
import { STATIONS } from './rules_stations.js?v=4';
import { ITEMS } from './goods.js?v=13';
import { circSaw, file, plank, real, CIRC } from './kinds.js?v=6';
import { Maker, CELL as C } from '../../labs/holo-ui/items.js?v=6';
import { makeShade } from './light.js?v=4';
import { cuts, filled, whyNot } from './sawleft.js?v=2';

const Q = STATIONS.saw, ID = 'circsaw', REST = 0.62;
export async function make(G) {
  const S = G.of.stations, { carry, me } = G, had = G.had || {}, mine = () => S.stores.have(ID, [me.pos.x, me.pos.z]) > 0 || S.boxes().some((c) => c.box.slots.some((s) => s && s.id === ID));
  let got = G.had ? !!had.got : mine(), left = had.left ?? Q.holds, lying = null, said = null; await file('circsaw');          // (a game from when it was made at the fabricator: that one is it, and its battery is full)
  const charger = () => S.all('charger').find((b) => b.data.saw) || null, say = () => { const n = cuts(left), t = `Cuts logs for what you build. Battery: ${n} of ${Q.holds} cuts.`; if (t !== said) ITEMS[ID].does = said = t; };
  const at = G.worldOf([Q.at[0], Q.up, Q.at[1]]), A = {
    get got() { return got; }, get left() { return left; }, get spot() { return got ? null : [at.x, at.z]; },
    why: (p) => whyNot({ got, here: S.stores.have(ID, p) > 0, inIt: !!charger(), left }),
    spend() { left = Math.max(0, left - 1); say(); if (cuts(left) < 1) carry.tell("The saw's battery is empty"); G.saved(); },
    step() { if (!got && !lying) lay(); if (lying) lying.visible = Math.hypot(me.pos.x - at.x, me.pos.z - at.z) < 40; },
    plain: () => ({ got, left: +left.toFixed(2) }),
  };
  function lay() { const o = circSaw(); if (!o) return; lying = new THREE.Group(); o.position.y = CIRC.plate; lying.add(o); lying.name = 'the saw'; lying.position.copy(at); lying.rotation.y = G.lab.heading + Q.turn; G.scene.add(lying); makeShade({ root: lying }, G.building.lit).set({ share: 0, dark: 1 }, { env: 0.5, secs: 0 }); }
  const more = {
    busy: false, before: () => null, mate: () => null, update() {},
    here(p, out) { if (!got && lying && Math.hypot(at.x - p.x, at.z - p.z) < 4) out.push({ kind: 'saw', id: 'saw', x: at.x, z: at.z, r: 0.2, half: 0, heading: 0, reach: 1.5, last: 0, use: true, by: more }); },
    sign(t, T) { T.text = 'Pick up the saw'; T.at = at.clone().setY(at.y + 0.45); if (carry.fits(ID, 1) === 0) { T.text = 'You cannot carry more'; T.dull = true; } return T; },
    use() { if (got || carry.fits(ID, 1) === 0) return; got = true; lying.removeFromParent(); lying = null; S.give(ID, 1, [[at.x, at.y + 0.1, at.z]], [at.x, at.z]); say(); G.saved(); },
  };
  G.gather.more.push(more);

  // ── its charger ── two short logs and a board over them, the lab's white box on it with a cradle, and a lamp: amber while it fills, green when it is full
  const LAMP = [0.24, REST + 0.06, 0.21];
  S.kind('charger', { tall: 0.95,
    model(foot) { const m = new Maker(), s = foot.seed; for (const x of [-0.3, 0.3]) for (const z of [-0.2, 0.2]) plank(m, x, REST / 2 - 0.1, z, 0.1, 0.1, REST, s + x + z, { cell: C.handle }); plank(m, 0, REST - 0.13, 0, 0.84, 0.6, 0.05, s + 5); plank(m, 0, REST - 0.05, 0, 0.66, 0.48, 0.1, s + 7, { cell: C.white }); for (const x of [-0.18, 0.18]) plank(m, x, REST + 0.02, -0.04, 0.05, 0.34, 0.05, s + 9 + x, { cell: C.dark }); return real(m); },
    at(b, o) { b.saw = null; b.lens = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), new THREE.MeshBasicMaterial({ color: 0x20242a })); b.lens.position.set(...LAMP); b.lens.userData.noLight = true; o.add(b.lens); },
    step(b, dt) {
      const on = S.powered(b), d = b.data; if (!!d.saw !== !!b.saw) { if (b.saw) { b.saw.removeFromParent(); b.saw = null; } else if ((b.saw = circSaw())) { b.saw.position.set(0.13, REST + 0.045 + CIRC.plate * 0.5, -0.02); b.saw.rotation.y = Math.PI / 2; b.obj.add(b.saw); } }
      if (d.saw && on && left < Q.holds) { const was = cuts(left); left = filled(left, dt + (S.slept || 0)); if (cuts(left) !== was) { say(); if (left >= Q.holds) S.play('made', b.to(0, REST, 0)); G.saved(); } }
      const full = d.saw && left >= Q.holds; b.lens.material.color.setHex(!on ? 0x20242a : full ? 0x58f08a : d.saw ? 0xffb040 : 0x2f6f8c);
    },
    sign(b, T) { const n = `${cuts(left)} of ${Q.holds} cuts`; if (b.data.saw) { T.text = `Take the saw\n${n}`; if (!S.powered(b) && left < Q.holds) T.text += '. ' + S.whyOff(b); return; } if (!S.stores.have(ID, [b.x, b.z])) { T.text = 'Charger\nneeds the saw'; T.dull = true; return; } T.text = left >= Q.holds ? 'Charger\nThe saw is full' : `Charge the saw\n${n}`; T.dull = left >= Q.holds; },
    use(b) { const p = [b.x, b.z]; if (b.data.saw) { delete b.data.saw; S.give(ID, 1, [b.to(0, REST + 0.2, 0).toArray()], p); S.play('switch', b.to(0, REST, 0)); G.saved(); return; } if (left >= Q.holds || !S.stores.have(ID, p)) return; const L = S.spend({ [ID]: 1 }, p); if (!L) return; G.saved(); S.fly(L, () => b.to(0, REST + 0.1, 0), { done: () => { S.play('switch', b.to(0, REST, 0)); } }); b.data.saw = 1; },
    empty: (b) => (b.data.saw ? { [ID]: 1 } : {}),
    gone(b) { b.lens?.material.dispose(); b.lens?.geometry.dispose(); } });
  say(); return A;
}
