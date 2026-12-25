// THE ANIMAL CARD: the Real-time Ecosystem Lab's own card, word for word (labs/ecosystem-rt/main.js showCard, storyOf,
// meter, traitBars, span: copied here because that file is the lab's page and cannot be imported; the engine sends the
// same card to both pages). Only the buttons differ: Follow keeps the 3D camera on the animal, and Let go stops.
import { formName } from '../ecosystem-rt/real.js?v=34';
import { el, chip, row, group } from '../ecosystem-rt/ui.js?v=34';
import { DOING } from '../ecosystem-rt/animals.js?v=34';
import { WHY, CAUSES, WHY_TO_COVER, WHY_LIE_LOW, WHY_LIE_UP, WHY_TO_LIE, WHY_SLIP_AWAY, WHY_LEAVE, WHY_SPREAD, WHY_LEAVE_BODY, WHY_WARY, WHY_JOIN, WHY_EDGE, WHY_HERD_GO, WHY_DARE_LEAVE, WHY_DARE_STAY, WHY_HERD_FOLLOW, WHY_GROUP_UP, WHY_PACK_FIRST, WHY_PACK_WATER, WHY_PACK_BODY, WHY_PACK_WAIT, WHY_PACK_DRINK, WHY_FLED_BACK, WHY_PACK_SHOW, WHY_GAVE_PACK, WHY_TURN_PACK, WHY_LEAVE_TWO, WHY_WITH_SIB, WHY_GATHER, WHY_GATHER_JOIN, WHY_DRIVE, WHY_CATCH, WHY_WADE_IN, WHY_IN_WATER, WHY_BY_WATER, WHY_TOO_DEEP, WHY_COME_OUT, packWords } from '../ecosystem-rt/behaviour.js?v=34';
// (round eighteen: going to lie up, slipping away from raptors, leaving for good, moving apart from a crowd of its kind)
const DOING18 = { [WHY_LIE_UP]: 'lying up', [WHY_TO_LIE]: 'going to lie up', [WHY_SLIP_AWAY]: 'slipping away', [WHY_LEAVE]: 'leaving for good', [WHY_SPREAD]: 'moving apart', [WHY_LEAVE_BODY]: 'leaving the body', [WHY_WARY]: 'moving away from hunters', [WHY_JOIN]: 'looking for its own', [WHY_EDGE]: 'trying the herd\'s edge', [WHY_HERD_GO]: 'going to a herd with young',
  [WHY_DARE_LEAVE]: 'leaving the body: it dares no more', [WHY_DARE_STAY]: 'eating: it dares to', [WHY_HERD_FOLLOW]: 'following the herd', [WHY_GROUP_UP]: 'going back to its pack',
  [WHY_PACK_FIRST]: 'starving: back to its pack first',
  [WHY_PACK_WATER]: 'going to water with its pack', [WHY_PACK_BODY]: 'going to a body with its pack', [WHY_PACK_WAIT]: 'waiting for a pack mate at a body', [WHY_PACK_DRINK]: 'waiting for a pack mate at the water',
  [WHY_FLED_BACK]: 'going back to its pack', [WHY_PACK_SHOW]: 'making a show with its pack', [WHY_GAVE_PACK]: 'giving way to a raptor pack', [WHY_TURN_PACK]: 'turning on a raptor pack', [WHY_LEAVE_TWO]: 'leaving with a brother or sister', [WHY_WITH_SIB]: 'keeping with its brother or sister', [WHY_GATHER]: 'calling its pack to gather for a hunt', [WHY_GATHER_JOIN]: 'gathering for a hunt', [WHY_DRIVE]: 'running at the herd', [WHY_CATCH]: 'going for the one behind',   // (round twenty-six)
  [WHY_WADE_IN]: 'wading in from a hunter', [WHY_IN_WATER]: 'safe in the water', [WHY_BY_WATER]: 'going back to the water', [WHY_TOO_DEEP]: 'stopping at the deep water', [WHY_COME_OUT]: 'coming out of the water' };   // (round twenty-seven)   // (round twenty-two; round twenty-three; round twenty-five)
import { TPD, DPY, TPY, DAY_SECS } from '../ecosystem-rt/world.js?v=34';
import { SPECIES, WEAPONS } from '../ecosystem-rt/species.js?v=34';
import { TRAITS, LOOKS, KINDS, NT, G } from '../ecosystem-rt/traits.js?v=34';
import { nameOf, storyLines } from '../ecosystem-rt/story.js?v=34';

const pc = (v) => Math.round(Math.max(0, Math.min(1, v)) * 100);
// (a span of the life clock, in years, as real time at this run's clocks)
export function span(years) { const s = years * DPY * DAY_SECS; return s >= 7200 ? (s / 3600).toFixed(1) + ' hours' : Math.round(s / 60) + ' minutes'; }
function meter(name, v, tip, bad) { const r = el('div', 'tb-row'); r.title = tip; const bar = el('span', 'tb-bar' + (bad ? ' bad' : '')), f = el('i'); f.style.width = pc(v) + '%'; bar.append(f); r.append(el('span', 'tb-name', name), bar, el('span', 'tb-v', String(pc(v)))); return r; }
function traitBars(g) {
  const box = el('div', 'tb');
  for (const kind of KINDS) {
    box.append(el('div', 'tb-kind', kind));
    TRAITS.forEach((t, i) => { if (t[2] !== kind) return; const r = el('div', 'tb-row'); r.title = t[1] + '. Gives: ' + t[3] + ' Costs: ' + t[4]; const bar = el('span', 'tb-bar'), fill = el('i'); fill.style.width = Math.round(g[i] * 100) + '%'; bar.append(fill); r.append(el('span', 'tb-name', t[1]), bar, el('span', 'tb-v', String(Math.round(g[i] * 100)))); box.append(r); });
  }
  return box;
}
export const groupWord = (k) => SPECIES[k].meat ? (SPECIES[k].g[G.herding] > 0.4 ? 'pack' : 'group') : 'herd';
let genesOpen = false, storyOpen = true;
function storyOf(c, open) {
  const d = group('Its story', open, 'The main things that have happened to it, newest last: hatching, mates, clutches and young, fights with other kinds, contests with its own, kills, grounds, and how it died. Each animal keeps its first line and its latest 27.');
  const kindName = (k) => SPECIES[k] ? SPECIES[k].name.toLowerCase() : 'animal', when = (t) => 'year ' + Math.floor(t / TPY + 1) + ', day ' + (Math.floor(t / TPD) % DPY + 1);
  const lines = storyLines(c.story, { kindName, causes: CAUSES, when });
  if (!lines.length) d.append(el('div', 'cw-note', c.fam && c.fam.gen === 0 ? 'One of the animals the run began with; nothing much has happened to it yet.' : 'Nothing yet.'));
  else { const ul = el('div', 'story'); for (const t of lines) ul.append(el('div', 'story-line', t)); d.append(ul); }
  d.addEventListener('toggle', () => { if (c.alive !== false) storyOpen = d.open; });
  return d;
}
// fill `cardEl` with card `c` (the engine's cardOf); `ui`: { following, follow(), letGo(), zoom(), watch(id) }
export function showCard(cardEl, c, ui) {
  cardEl.replaceChildren();
  if (!c) { cardEl.append(el('div', 'cw-note', 'Click or tap an animal to follow it and see its card: what it needs, what it is doing and why, what is wrong with it, its family and its genes.')); return; }
  const sp = SPECIES[c.k], yrs = (v) => v.toFixed(v < 1 ? 2 : 1) + ' years (' + span(v) + ')';
  const head = el('div', 'card-head'); head.append(el('b', '', nameOf(c.id) + ', ' + (/^[AEIOU]/.test(c.name) ? 'an ' : 'a ') + c.name + (c.form ? ' (' + formName(c.form) + ')' : '')), ' #' + c.id, ' · ' + (c.sex ? 'female' : 'male') + ' · ' + yrs(c.age) + ' old' + (c.grow < 1 ? ' (' + pc(c.grow) + '% grown)' : '') + ' · ' + (c.kg >= 100 ? Math.round(c.kg).toLocaleString('en-US') : c.kg.toFixed(1)) + ' kg'); cardEl.append(head);
  if (c.alive && c.fail > 0) cardEl.append(el('div', 'cw-sum', c.never && c.fail >= 1 ? 'Very old: at its weakest. It will not die of old age: it walks, but can hardly run or fight, and lives on until something kills it.' : 'Very old: its body is failing (' + pc(c.fail) + '% of the way to its ' + (c.never ? 'weakest' : 'end') + '). It runs, fights and lasts out a chase less and less, and a hunter will most likely take it ' + (c.never ? 'soon.' : 'before its time runs out.')));
  if (!c.alive) { cardEl.append(el('div', 'cw-sum', 'It has died, of ' + CAUSES[c.cause] + ', at ' + yrs(c.age) + ' old.')); cardEl.append(storyOf(c, true)); cardEl.append(row(chip('Let go', 'Stop watching this animal.', ui.letGo))); return; }
  const doing = el('div', 'cw-sum'); doing.append(el('b', '', (c.why === WHY_TO_COVER ? 'running for cover' : c.why === WHY_LIE_LOW ? 'lying low' : packWords(c) || DOING18[c.why] || DOING[c.state]).replace(/^./, (m) => m.toUpperCase())), (c.target ? ' (' + (c.target.young ? 'a young ' : 'a ') + (c.target.form ? formName(c.target.form) : c.target.name) + ', ' + Math.round(c.target.kg) + ' kg)' : '') + ', because ' + WHY[c.why] + '.'); cardEl.append(doing);
  const fol = chip(ui.following ? 'Following' : 'Follow', 'Keep the camera on this animal: drag to turn round it, the wheel or a pinch to come closer or go further.', ui.follow); fol.classList.toggle('on', ui.following);
  cardEl.append(row(fol, chip('Close up', 'Go close to it.', ui.zoom), chip('Let go', 'Stop watching this animal.', ui.letGo)));
  const needs = group('Needs', true, 'Each from 0 to 100. The pull of each need when it last chose what to do is in brackets: the strongest wins.');
  const pull = (i) => ' (pull ' + Math.round(Math.min(1.5, c.u[i]) * 100) + ')';
  needs.append(meter('Hunger', 1 - c.energy, 'How empty its reserves are. Full reserves would last it ' + (c.reserveDays / Math.max(0.01, c.energy)).toFixed(1) + ' days at rest.' + pull(2), true), meter('Thirst', 1 - c.water, 'How long since it drank.' + pull(1), true),
    meter('Tiredness', c.tired, 'It needs to rest about a third of each day, most of it when it sees worst.' + pull(3), true), meter('Breath', c.wind, 'What it has left for running.'), meter('Health', c.health, 'Blows, hunger, thirst and sickness take it down; rest and food bring it back.'),
    el('div', 'cw-note', 'Fear' + pull(0).replace(/[()]/g, '') + ' · urge to mate' + pull(4).replace(/[()]/g, '') + ' · ' + c.len.toFixed(1) + ' m long · walks ' + c.walkKmh.toFixed(1) + ' km/h, top speed now ' + Math.round(c.kmh) + ' km/h · burns ' + Math.round(c.restDay).toLocaleString('en-US') + ' kcal a day at rest · its step now ' + (c.step >= 1 ? Math.round(c.step) : c.step) + ' s' + (c.herd ? ' · ' + c.herd + ' of its kind near' : ' · alone')));
  cardEl.append(needs);
  // (round sixteen, "Each species lives by its own weight and speed": this animal's own grown weight and top speed against its species' usual)
  if (c.body && c.form) { const b = c.body, kg = (v) => (v >= 100 ? Math.round(v).toLocaleString('en-US') : v.toFixed(v < 10 ? 1 : 0)) + ' kg', d = Math.round((b.adult / b.usual - 1) * 100);
    const o = el('div', 'cw-note', 'Its own body: grown, ' + kg(b.adult) + ' and up to ' + Math.round(b.kmh) + ' km/h; ' + (/^[AEIOU]/.test(formName(c.form)) ? 'an ' : 'a ') + formName(c.form) + ' is usually ' + kg(b.usual) + ' and ' + Math.round(b.usualKmh) + ' km/h' + (d ? ' (this one ' + Math.abs(d) + '% ' + (d > 0 ? 'heavier' : 'lighter') + ', from its genes)' : '') + '.');
    o.title = 'Each species lives by its own real weight and length, and from them its food, strength and speed (Costs, "Species inside a kind"). Each animal is a little different from its species: its genes, from its parents.'; cardEl.append(o); }
  // (round twelve, a swimmer: how deep it is, the water under it, and its air)
  // (round thirteen: on the sand, where she is in her time ashore; her nest on the beach)
  const SHORE = ['', 'crawling up the beach', 'digging her nest', 'laying her eggs', 'covering her nest', 'crawling back down to the sea', 'running down the sand to the sea'];
  if (c.sea && c.sea.shore > 0) cardEl.append(el('div', 'cw-note', 'On the beach, ' + SHORE[c.sea.shore] + '. On the sand a land hunter may take ' + (c.grow < 1 ? 'it' : 'her if she is hurt or very old; a healthy grown turtle in her shell is too hard for any of them') + '.'));
  else if (c.sea) cardEl.append(el('div', 'cw-note', 'In the sea: ' + c.sea.depth.toFixed(1) + ' m down, ' + Math.max(0, c.sea.floor - c.sea.depth).toFixed(0) + ' m of water under it' + (c.sea.air >= 0 ? '; air left ' + pc(c.sea.air) + '% (it can stay under about ' + Math.round(c.sea.diveMin) + ' minutes between breaths)' : '; a shark breathes through its gills and never stops swimming') + '. Cruises at ' + (c.sea.cruise * 3.6).toFixed(1) + ' km/h, flat out ' + Math.round(c.sea.burst * 3.6) + ' km/h.'));
  if (c.sea && c.sea.nest) cardEl.append(el('div', 'cw-note', 'Her nest on the beach: ' + c.sea.nest.eggs + ' of her ' + c.sea.nest.laid + ' eggs left' + (c.sea.nest.dug > 0 ? ' (egg eaters and the small things of the sand have had ' + c.sea.nest.dug + ')' : '') + '; they hatch in about ' + c.sea.nest.days.toFixed(1) + ' days, and the hatchlings run down to the sea.'));
  const h = c.hurt, ills = [];
  if (h.bleed) ills.push('a bleeding wound'); if (h.leg > 0) ills.push('a broken leg (about ' + span(h.leg) + ' to mend): it limps'); if (h.jaw > 0) ills.push('a broken jaw (about ' + span(h.jaw) + '): it can hardly eat');
  if (h.ribs > 0) ills.push('broken ribs (about ' + span(h.ribs) + '): short of breath'); if (h.wound > 0) ills.push('an infected wound (' + (h.wound > 0.6 ? 'bad' : h.wound > 0.3 ? 'worsening' : 'mild') + ')');
  if (h.sick > 0) ills.push('the sickness (about ' + span(h.sick) + ' more)'); if (h.limp) ills.push('a limp for life from a leg that mended badly'); if (h.lost) ills.push('a broken ' + (WEAPONS[sp.weapon].one || 'weapon') + ' that will not regrow');
  if (h.worms > 0.15) ills.push('parasites (' + (h.worms > 0.6 ? 'a heavy load' : h.worms > 0.35 ? 'a middling load' : 'a light load') + ')');
  const ill = el('div', 'cw-note'); ill.textContent = (ills.length ? 'Wrong with it: ' + ills.join('; ') + '.' : 'Nothing wrong with it.') + (h.immune ? ' It has had the sickness and cannot catch it again for a while.' : '') + (h.scars ? ' Old injuries: ' + h.scars + '.' : ''); cardEl.append(ill);
  const f = c.fam, fam = el('div', 'cw-note'); fam.textContent = 'Family: ' + (f.gen === 0 ? 'one of the first of this run' : 'generation ' + f.gen + ', mother #' + f.mom + ', father #' + f.dad) + (f.withMom ? '; still at its mother\'s side' : '')
    + (c.sex ? '; ' + f.kids + ' young hatched' + (f.young ? ', ' + f.young + ' still at her side' : '') + (f.eggs ? '; a nest of ' + f.eggs + ' eggs' : '') + (f.gravid ? '; carrying eggs' + (f.mate ? ' by male #' + f.mate.id + (f.mate.form ? ', a ' + formName(f.mate.form) : '') : '') : '') : '') + (sp.meat ? '; ' + f.kills + ' kills' : '') + '.'; cardEl.append(fam);
  if (f.mom && f.gen > 0) cardEl.append(row(chip('Its mother', 'Watch its mother instead, if she is alive.', () => ui.watch(f.mom))));
  const q = c.grp, place = [], go = [], own = f.own && c.form ? formName(c.form) : '';   // (round fourteen: with species keeping to their own, its group is of its species)
  if (q.holds) { place.push((q.lead ? 'The pack\'s top male: he holds its ground' : 'A leading male: he holds a ground') + ' reaching ' + Math.round(q.holds.r) + ' map units from its middle, with ' + q.holds.females + (own ? ' ' + own : '') + ' female' + (q.holds.females === 1 ? '' : 's') + ' and ' + q.holds.young + ' young in it' + (q.lead ? ', fights for it, and has the first claim on its ready females; female #' + q.lead + ', its biggest, leads where the pack goes' : '')); if (q.lead) go.push(['Its leading female', q.lead]); }
  else if (c.grow >= 1 && !c.sex && q.inGround) { place.push('A pack male: born in the ground of ' + (q.inGround.male ? 'male #' + q.inGround.male : 'a male who has died') + ', he lives in it and hunts with it (packs like wolves)'); if (q.inGround.male) go.push([q.lead ? 'Its top male' : 'Its leading male', q.inGround.male]); }
  else if (c.grow >= 1 && !c.sex && q.kindHolds) place.push(q.landless ? 'A male without a ground' : 'A male looking for ground of his own');
  if (q.partner) { place.push('paired with male #' + q.partner + (own ? ', a ' + own : '') + (q.holds ? ', who shares his ground' : ': they keep together and hunt together')); go.push(['Its partner', q.partner]); }
  if (q.lead && q.lead === c.id) place.push('She leads her pack: its biggest grown female, the one the others keep to and follow');   // (round twenty-four, "The biggest female leads a raptor pack")
  else if (q.lead && !q.holds) { place.push('Its pack follows female #' + q.lead + ', its biggest'); go.push(['Its leading female', q.lead]); }
  if (c.sex && c.grow >= 1 && q.inGround) { place.push(q.inGround.male ? 'A female in the group of male #' + q.inGround.male + (own ? ', a ' + own : '') + ' (' + q.inGround.females + ' females in his ground)' : 'A female in a ground whose male has died'); if (q.inGround.male) go.push(['Her male', q.inGround.male]); }
  if (c.grow < 1 && q.fam) place.push('Young of a family group: it stays with ' + (q.fam === f.mom ? 'its mother' : 'a female of the group (#' + q.fam + ')') + ' and feeds where she feeds until ' + pc(q.until) + '% grown');
  else if (c.grow < 1 && q.inGround) place.push('Young of the group of ' + (q.inGround.male ? 'male #' + q.inGround.male : 'a ground whose male has died'));
  if (q.left && c.grow < 1) place.push('A young male that has left his family to find ground of his own');
  if (!place.length) place.push(c.grow < 1 ? 'Young, on its own' : q.kindHolds || c.sex ? 'Not in any male\'s ground' : 'Its kind holds no ground (its Territory is too low): it lives with the herd');
  const calls = (q.calledAgo >= 0 ? ' It last called ' + (q.calledAgo < 1 ? Math.round(q.calledAgo * 24) + ' hours' : q.calledAgo.toFixed(1) + ' days') + ' ago.' : '') + (q.contestAgo >= 0 && q.contestAgo < 5 ? ' It was in a contest ' + (q.contestAgo < 1 ? Math.round(q.contestAgo * 24) + ' hours' : q.contestAgo.toFixed(1) + ' days') + ' ago.' : '');
  const grpEl = el('div', 'cw-note'); grpEl.title = 'Who it lives with. Grown males whose Territory is above 0.3 hold grounds; the females that mate with one settle in his ground. In a kind that hunts, the young stay with their mother till nearly grown; the young males then leave, and males without ground pair up.';
  grpEl.textContent = 'Group: ' + place.join('; ') + '.' + calls; if (!c.sea) cardEl.append(grpEl);   // (round twelve: the sea's kinds hold no grounds)
  if (go.length) cardEl.append(row(...go.map(([t, id]) => chip(t, 'Watch it instead.', () => ui.watch(id)))));
  if (c.group) { const gp = c.group, kind = SPECIES[gp.k], word = groupWord(gp.k), lead = gp.lead === c.id;
    const hEl = el('div', 'cw-note'); hEl.title = 'A herd or pack is three or more of a kind within reach of one another (or of one another\'s neighbours), as last seen' + (gp.form ? ', all of one species ("Species keep to their own" is on: other species of its kind may be close by, in herds of their own)' : '') + '. It is named after its longest-lived member.';
    hEl.textContent = (lead ? 'It leads ' : 'It is in ') + nameOf(gp.lead) + '\'s ' + word + ': ' + gp.n + ' ' + (gp.form ? formName(gp.form) : kind.name.toLowerCase() + 's') + ', ' + gp.young + ' of them young.'; cardEl.append(hEl);
    if (!lead) cardEl.append(row(chip('Its ' + word + '\'s leader', 'Watch ' + nameOf(gp.lead) + ' instead.', () => ui.watch(gp.lead)))); }
  cardEl.append(storyOf(c, storyOpen));
  if (sp.meat && c.hunt && !c.sea) {
    const hu = c.hunt, hEl = el('div', 'cw-note'); hEl.title = 'Every hunter keeps a tally of how its trips to carcasses paid: the food it got against the walk (1 = each filled half its hunger or more after the walk). With "A hunter learns from carcasses" on, the worse they pay, the more it hunts instead. With "Hunger drives the hunt" on, the hungrier it is the readier it is to hunt and the more it risks. Both are in the Costs window, Hunting and fighting.';
    hEl.textContent = 'Hunting: its carcass trips have paid ' + Math.round(hu.pay * 100) + ' of 100 lately' + (hu.trips ? ' (' + hu.trips + ' trip' + (hu.trips === 1 ? '' : 's') + ')' : ' (no trips yet)') + (hu.onTrip ? '; it is on a trip to a carcass now' : '') + (hu.learn > 0 ? '' : ' (it does not lean on it: the rule is off)')
      + '. ' + (hu.hunger > 0 ? (hu.k > 0.02 ? 'Hunger is driving it at ' + Math.round(hu.k * 100) + ' of 100: it settles for slimmer chances, risks more and chases longer' : 'Hunger is not driving it: it is fed enough to rest or scavenge') : 'Hunger driving the hunt is off')
      + (hu.over ? '. It left a carcass to hunt this one' : '') + (c.grow < 1 && hu.help < 1 ? '. Young help hunt from ' + pc(hu.help) + '% grown' + (c.grow >= hu.help ? ': it goes with its mother on her hunts' : ': it is too young yet, and stays back') : '') + '.';
    const s7 = [];
    if (hu.mem) s7.push('it remembers ' + hu.mem.spots + ' place' + (hu.mem.spots === 1 ? '' : 's') + ' where it saw prey' + (hu.mem.water ? ' (' + hu.mem.water + ' by the water)' : '') + ', and has searched ' + hu.mem.searched + ' of the land\'s ' + hu.mem.squares + ' squares in the last 20 days');
    if (hu.ambush) s7.push('it is lying in wait where the plant eaters come to drink');
    if (hu.night) s7.push('it hunts by night, when the plant eaters sleep, and sleeps by day');
    if (hu.reach > 1.01) s7.push('on this smaller land it sees, smells and roams ' + hu.reach.toFixed(1) + ' times as far');
    if (s7.length) { const m7 = el('div', 'cw-note'); m7.title = 'Round seven\'s smarter hunters (Costs, "Smarter hunters"): each is its own number there.'; m7.textContent = s7.join('; ').replace(/^./, (m) => m.toUpperCase()) + '.'; cardEl.append(m7); }
    cardEl.append(hEl);
  }
  if (!sp.meat && c.herd7) { const h7 = c.herd7, s7 = [];
    if (h7.off) s7.push('the herd moves off after a kill, and it goes with them');
    if (h7.cycle > 0) s7.push(h7.alarm > 0.33 ? 'hunters have been about: it is alarmed (' + Math.round(Math.min(1, h7.alarm) * 100) + ' of 100) and keeps close to the herd' : 'it has seen few hunters lately: it is calm (alarm ' + Math.round(h7.alarm * 100) + ' of 100) and feeds spread out');
    if (h7.mingle) s7.push(h7.nearArmed ? 'it keeps near the three-horns, who stand and fight' : 'it keeps near the three-horns when it sees them');
    if (s7.length) { const m7 = el('div', 'cw-note'); m7.title = 'Round seven\'s herds and the hunted (Costs, "Herds and the hunted").'; m7.textContent = s7.join('; ').replace(/^./, (m) => m.toUpperCase()) + '.'; cardEl.append(m7); } }
  const genes = group('Its genes', false, 'Its own ' + NT + ' traits and 7 looks, each from 0 to 100. Hover a name for what the trait gives and costs.');
  genes.append(traitBars(c.genes)); const looks = el('div', 'tb'); looks.append(el('div', 'tb-kind', 'Looks'));
  LOOKS.forEach((t, i) => { const r = el('div', 'tb-row'); r.title = t[1] + ': ' + t[2]; const bar = el('span', 'tb-bar'), fl = el('i'); fl.style.width = pc(c.genes[NT + i]) + '%'; bar.append(fl); r.append(el('span', 'tb-name', t[1]), bar, el('span', 'tb-v', String(pc(c.genes[NT + i])))); looks.append(r); });
  genes.append(looks); genes.open = genesOpen; genes.addEventListener('toggle', () => { genesOpen = genes.open; }); cardEl.append(genes);
}
