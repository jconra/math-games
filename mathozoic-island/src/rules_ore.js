// DIGGING ORE, THE NUMBERS NOBODY HAS DECIDED YET (rules.js's rule: every one is a stand-in until the game's maker says, and is read from here only). The places themselves are the island's: labs/dino/ore.js (SITES, HOLDS).
export const ORE_RULES = {
  // STAND-IN: how many pieces one time at the seam gives, by the pick
  each: { pick: 4, ironpick: 8 },
  // STAND-IN: how many swings it takes (rules.js swings.site; half with an iron pick)
  // what it is called: on the sign, and in the question (mathwood-valley/src/math/gathering.js says iron)
  name: { iron: 'iron', copper: 'copper', sulfur: 'sulfur' },
  // STAND-IN: how near you must come before a place counts as found and is marked on the map: metres
  found: 35,
};
// (the question is asked of this ore, not always of iron)
export const askedOf = (q, name) => { const say = (v) => (typeof v === 'string' ? v.replace(/\biron\b/g, name) : Array.isArray(v) ? v.map(say) : v && Object.getPrototypeOf(v) === Object.prototype ? Object.fromEntries(Object.entries(v).map(([k, w]) => [k, say(w)])) : v); if (name !== 'iron') for (const k of ['lines', 'text', 'whys', 'slips', 'help']) if (q[k]) q[k] = say(q[k]); return q; };
