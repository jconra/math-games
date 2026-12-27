// THE DINOSAUR ARMOUR'S OWN NUMBERS (armour.js, oldbones.js): what each piece is good for, and where the old bones lie. What a piece is made of, and what it weighs, is rules_things.js. STAND-INS, all of it, till the
// game's maker says; his words: "yeah I really like the dinosaur armor. I think it would be cool to be able to craft it." and "But increased armor means increased caloric intake and reduced speed. Pretty much every
// advantage should have realistic disadvantage."
export const ARMOUR = {
  // less: which share of a blow each takes off (all four: half of it). says: that, on its card. plain: what the card says where nothing ever strikes you
  pieces: {
    bonehelmet: { piece: 'helmet', less: 0.1, says: 'A blow hurts a tenth less.', plain: 'You look out from under its teeth.' },
    bonechest: { piece: 'chest', less: 0.2, says: 'A blow hurts a fifth less.', plain: 'Scales in front, leather behind.' },
    bonebracers: { piece: 'bracers', less: 0.1, says: 'A blow hurts a tenth less.', plain: 'Spikes all down your arms.' },
    bonekilt: { piece: 'kilt', less: 0.1, says: 'A blow hurts a tenth less.', plain: 'Eight plates that swing as you walk.' },
  },
};
// what is left of a blow with these on (ids of the pack's)
export const leftOf = (on) => Math.max(0, 1 - [...on].reduce((s, id) => s + (ARMOUR.pieces[id]?.less || 0), 0));
// THE OLD SKELETONS, long dead, half in the ground: [x, z, how it is turned, how it lies (0 on its belly, the ribs into the ground; 1 on its back, the ribs up; 2 on its side), metres long]. Found by a rule, for every
// place where a new game may land: tools/bone_sites.mjs says it. Round and in each lie bones to pick up (each: how many); they do not come back: what three places have is enough for the whole set, and some
export const BONES = {
  each: 9, reach: 1.55, drawn: 140, known: 30, sinks: [0.3, 0.34, 0.4],          // (metres: from how far one is drawn, from how near it is on your map; how much of each lies in the ground, by how it lies)
  sites: [[779.4, -58.2, 5.9, 0, 3.7], [910.2, -54.9, 1.9, 2, 4.7], [718.6, 1, 1.4, 1, 3.5], [-615.6, -388.5, 0.5, 1, 4.2], [-591.7, -208.4, 4.9, 0, 4.9], [-634.5, -281.3, 5.8, 2, 4.4], [1189.9, -95.4, 4.8, 2, 4.1], [1103.9, -71.6, 3.9, 1, 4.8], [921.5, -487.9, 3.1, 0, 3.7], [920.1, -639.6, 5.7, 0, 3.6], [1039.8, -562.7, 4.7, 2, 4], [211.5, -951.4, 0.1, 1, 4.8], [190, -800.7, 3.5, 1, 3.5], [135.5, -924.9, 2.1, 0, 4.8], [-145.3, 827.2, 1.1, 2, 4.7], [-135.4, 1019.7, 4.9, 2, 4.6], [-213.2, 1026.5, 2.3, 1, 4.9], [-782.3, -589.1, 3.5, 0, 3.7], [-975.3, -527.1, 3.4, 0, 4.1], [-793.4, -455.5, 0.9, 2, 3.4]],
};
