// A CAPTAIN'S RUN, flown: the trip itself, from the pilot's seat (src/missions.js is the plain part: the contract, the
// steps, the money; src/mission.js starts this). Nothing here is built or loaded until a trip starts.
//
// THE GAME'S MAKER (2026-11-17): "you go on the contract and you get in the ship and you start the mission by talking
// to the captain or clicking on the pilot seat ... if you are the pilot then you take the ship out of the hanger, then
// calculate a jump (with maybe 3 questions). Then you arrive at an asteroid field." And for a pilot only: "Maybe there
// can just be a short cut-scene of the ship doing the work and then it will be giving you a problem to calculate the
// jump to get back to the station."
//
// HOW IT IS DONE, plainly (what a fuller version would take is in ~/pw/space-math/MINING_1.md):
//   - LEAVING AND LANDING ARE FLOWN (src/flying.js; the game's maker, 2026-11-18: "I want to see everything. If flying
//     by hand isn't made, then lets make it. If they want auto-pilot, then let it take off and leave automatically. I
//     defiantly don't want a dark screen with words"). The crew member sits in the Miner's own cockpit (its real cabin,
//     src/boarding.js) and the ship really lifts off its pad, goes out through the bay door and flies clear of the
//     station, by hand or on autopilot; with the pilot's seat left to the crew, the captain's own pilot flies and the
//     crew member rides and watches. Clear of the station the jump is offered (a button, and J). Home, the ship comes
//     out of its jump outside the station, in sight of it, and is flown in through the door and set down in its hangar.
//   - LANDING IS THE PILOT'S (2026-11-18, later: "I don't wan the ship taking over. That will annoy me. ... if the pilot
//     sets down and is still crooked then I would hope the crane can just compensate for it ... Even if they just come
//     straight in and land it nose-in, that should be okay (as long as the ship is not upside down). ... If they do have
//     the ship rolled over to much for a landing (like upside down) then it shouldn't allow them out of the seat until
//     they have corrected it"). Set down by hand the ship stands where and whichever way round the pilot put it, with a
//     guide that only asks (src/flying.js, src/flymodel.js); the autopilot, and the crew's own pilot, still park it in
//     its proper place. Down on the hangar's floor the seat's prompt comes up (Get up, E), not by itself, so the pilot
//     can lift off again and shuffle it. GETTING UP IS WHAT ENDS THE FLIGHT: the haul is aboard the ship where it
//     stands (crane.arrive: the crane takes the canisters off it there), the share is worked out, and the crew member
//     is on their feet in the cockpit of the ship as it landed.
//   - NO DARK SCREEN ANYWHERE BUT THE JUMP'S OWN FLASH (2026-11-18: "I defiantly don't want a dark screen with words",
//     and "I want as little of black screen, magically appear in the game as possible. In fact please let me know if
//     there is anything like that other than the jump"). The run starts only from the seat, by the crew member's own
//     sitting down (there was a dark moment that put them there from the captain's "Let's go": gone, with the
//     question). At the rocks the drill operator's view outside the ship is reached by moving the eye: as the jump's
//     flash clears it is already rising out of the seat and gliding back to the drill's view behind the ship; when the
//     drilling is done it goes round the ship to behind it and forward down into the seat, and there, the eye where
//     the crew member's eyes are, the view is their own cockpit again (that last moment is a plain cut: the drill's
//     ship is a second one, built for outside, in a scene of its own with its own sky and rocks; it has a cockpit of
//     its own, so the cut changes the sky outside and the screens' small print, not the whole picture).
//   - THE JUMP IS A WORMHOLE (src/wormhole.js, src/wormplan.js; the game's maker, 2026-11-18: "Hopefully we can have
//     some cool colorful plasma effect that looks like it rips open a wormhole in front of you and you see pretty
//     colors until the destination scene is loaded and then appears in front of you"). After the jump's cards a tear
//     opens in front of the ship, widens to a round mouth and comes over it; the colours stream by all round; the far
//     end opens ahead and the place there is seen through it. It is a thing in the scene, so it is the same from the
//     cockpit and from behind. THE PLACE IS CHANGED WHILE THE COLOURS ARE ALL ROUND (arriveField, arriveHome), and
//     they go on until the place ahead is made. Nothing is dark and nothing is said in words.
//   - AT THE ROCKS, SIGNED FOR THE DRILL (with or without the pilot's seat): the ship out there is the drill's own
//     Miner, in the field (src/drillview.js), and THE FLYING IS KEPT, flying that ship (src/fieldfly.js; 2026-11-18:
//     "the pilot flies if you are operating the drill. If you signed up for both there can be a button that lets you
//     switch tasks. Either way, you should be able to click on an asteroid to travel over to it (If you want to fly and
//     you signed up to be a pilot, you can click a button to fly manually if you want)"). The far end of the wormhole
//     opens on the field from the seat (or from behind, whichever view was on); then the eye glides out to the drill's
//     view. A tapped rock is where the ship flies; a crew member with both jobs has the button that hands them the
//     ship. When the drilling is done the eye glides back into the seat, of that same ship, and the jump home is
//     worked out and made from there: the parked ship is not seen again until the colours are all round.
//   - ONE FIELD FOR EVERYONE (2026-11-19: "I expected it to be the same asteroid field for everyone. If you are the
//     pilot then the drill guy will mark one for you to fly to. But I dont know why we would have two different sets of
//     rocks. It should all be the ones we just worked on. Natural looking with glowing dots"). Whatever the jobs, the
//     ship at the rocks is the drill's own Miner in its field (above), with the flying kept. Not signed for the drill,
//     the crew's driller works it (runCrew; src/drillview.js byCrew): they mark a rock, and with the pilot's seat the
//     crew member flies there by hand (2026-11-18: "I want the pilot to fly to the rocks that the driller requests, but
//     there should be a button that also lets the pilot skip this portion (like "Return Home") in that case it would
//     be cool to see a very short cut scene of a rock getting drilled ... Flying to the various asteroids might be fun,
//     but it's not math so you don't get money"); riding, the crew's pilot flies there. Two or three rocks fill the
//     canisters. The skip button plays that very short scene from outside the ship.
//   - HOOKS FOR THE NEXT PIECES: the flight itself knows nothing of a mission (src/flying.js: goal, onClear, onJump,
//     onLanded).
//   - THE STEPS are the mission's own data (MISSIONS[..].steps), one runner here for each kind: 'leave', 'jump' (the
//     job panel with the pilot's cards, src/jobs/pilot.js: three lamps, one lit by each right answer, and the jump
//     fires by itself after the third), 'work' (the drill operator's game, or the crew's driller at work in the same
//     field: a count of the canisters filling), 'land'.
//   - THE CARDS PAY NOTHING BY THEMSELVES (the panel's pay: false): the share at the smelter is the pay.
//   - THE CAPTAIN'S WORDS come up in a bubble on his side of the cockpit.
//   - THE CREW ABOARD (src/aboard.js): the captain and one of his crew, seen in the seats their jobs have, or along for
//     the ride: sitting, lying on a bed, walking from one to the next, out of the crew member's way.
//   - THE DRILL OPERATOR'S GAME (src/drillview.js, loaded only for a crew member who signed for the drill): at the
//     field the view goes outside the ship (the eye glides out of the seat: above) and the crew member finds the rocks and drills them
//     until the eight canisters are full, or heads home early with what is aboard (each part-full canister then
//     rounded to the nearest 1/8 of a tonne). What comes home is the store: the tonnes of each metal (land's `store`),
//     in the canisters as they are (the hangar's crane is told how full each came home).
//     That view has a Miner of its own, built for outside (legs up, its arms live), far from the parked one, of which
//     nothing is drawn meanwhile. With the pilot's seat left to the crew the jumps are the short version (the lamps
//     light by themselves) and the crew member rides in the other seat.
//   - THE CREW'S OWN DRILLING (the drill not signed for) is the same game on the same field's rocks (src/drill.js
//     CREW: one metal to a canister, all eight filled); it is watched from the seat, or from behind the ship.
//   - NO ANSWER CHANGES THE HAUL. The jump's lamps show where the pilot is in the jump, and nothing else.
//   - THE ENGINEER'S STEP, THE CORE'S TUNING, IS DONE ON FOOT OUT AT THE ROCKS (src/missions.js 'tune'; the game's
//     maker, 2026-11-16: "if you signed up for engineering then the captain tells you the core needs to be adjusted.
//     So you go back to mechanical and answer so questions there. Then you make your way back up to the pilot seat to
//     jump the ship back home"; 2026-11-19: "I was thinking it would be when you are at the foreign destination. So
//     either right after you arrive at the asteroids, or sometime before you jump back home", and "Tune at the remote
//     location (so its a more desperate situation)"). It is one of the trip's steps ('tune': RUN.tune), put by the
//     mission's data right after the jump out or right before the jump home (opts.tune: which, as picked when the
//     contract was signed). The ship says "Reactor imbalance.", the captain tells them, and a few words stay along the
//     top. In the seat a prompt comes up, Get up (E): pressed, they are on their feet in the cockpit and walk the ship
//     as they do in the hangar, back to Engineering; at the core, its prompt and its cards (src/tune.js). Tuned, the
//     captain asks them back, and in the cockpit the prompt is Sit down (E); seated, the run goes on from where it
//     was: the drilling, or the jump home. THE SHIP STAYS WHERE IT IS all the while, and nothing else happens: the
//     drilling waits for an engineer who is tuning on arrival.
//     WHAT THEY WALK is the ship's one cabin, the rooms built where it is parked (src/boarding.js), since those are
//     the only rooms and walls there are: nothing is built twice. WHAT IS OUTSIDE THE GLASS is where the run is:
//       whatever the jobs, the ship at the rocks is the drill's own, out in the field: built for outside, with a
//       cockpit and no rooms. While they are on their feet that ship is put away (drillview's `aboard`) and the ship
//       with its rooms, hull and cabin, is DRAWN in its very place, as it is drawn when it is flown about the station
//       (crane.fly, boarding.fly); the crew member's own figure and the eye are drawn there with it, all by the one
//       matrix from the ship where it stands in its hangar to the drill's ship among the rocks (afield). So the
//       field's own rocks and dust and sky are outside the glass, and the crew member's feet never leave the walls
//       they know. Seated again, the drill's own ship is back.
//     The ship's lift carries nobody from the moment the run begins until it ends (boarding.ride).
//   - ON THEIR FEET WHILE IT FLIES, ANYWHERE ON THE RUN (ON THEIR FEET ABOARD, below): anyone not at the controls just
//     then may get up and walk the ship's rooms; whoever flies flies on; their next move waits for them in their seat;
//     V looks from outside. The same one matrix as the tuning's, now every frame, wherever the ship is.
//   - A PART THE CREW MEMBER TAKES NO PART IN CAN BE SKIPPED (the game's maker, 2026-11-19, of a crew member signed
//     only as engineer: "it can just show basically the cinematic of the ship jumping, the cinematic of the ship
//     drilling ... we can just play through the cinematic and show the ship from the outside for now. ... If the ship
//     is doing something that you aren't taking part in, then there should be a button to "Go Home" or whatever to
//     make it just play the cinematic instead"). So, signed for neither the pilot's seat nor the drill, they ride as a
//     drill operator rides today and watch what a pilot alone watches today, seen from behind the ship where that view
//     exists (leaving and coming home; V still changes it) and through the glass at the rocks. And for anyone, while
//     the crew's pilot flies out, while the crew drills, and while the crew's pilot flies home, one button (K) skips
//     that part: clear of the station at once and straight into the jump; the canisters full at once and the jump
//     home; down on the pad at once. The wormhole itself is never skipped. Nothing else changes: the same haul comes
//     home either way.
//
//   - CAPTAIN HALE'S RESCUE RUN (src/missions.js 'rescue') is these same steps with one of its own: out of the Medic's
//     hangar ('leave'), the jump ('jump', its cards told of the Medic and the crashed ship: src/jobs/pilot.js reword),
//     out of the wormhole above a planet ('rescue': src/rescue.js, the far place as the drill's view is the mining
//     run's; made unseen while the jump is worked out, so the wormhole's far end opens on it), the core's tuning there
//     ('tune', in the Medic's own Engineering), the jump home and the landing in its own hangar ('land'). Its three jobs
//     (the game's maker, RESC3-1): THE PILOT's sensors' card over the planet and the Medic flown down beside the wreck,
//     by hand or on autopilot; THE PARAMEDIC's walk down the ramp to the pods and each pod's lock (on foot out on the
//     planet: ON THEIR FEET ABOARD, below, and src/rescue.js); THE ENGINEER's core. A job not theirs is her crew's, seen
//     from the seat, from behind, or on foot out there, or skipped (K). The rescued wake, walk aboard and take their
//     places by themselves, and are counted as they do; home, the pay is so much for each of them (src/missions.js
//     RESCUE), and they come down the Medic's ramp and walk to the station's ward (src/people.js THE WARD: in bed already
//     if the crew member has gone off), the station's news has the rescue, how many came home and from where (news.js,
//     announce.js).
//
//   - CAPTAIN VEGA'S EXPLORING RUN (src/missions.js 'explore'; what each run is about: src/exploreplan.js) is these same
//     steps again: out of the Explorer's hangar, and then, once for each place the run goes to (1 to 3), the jump
//     ('jump', its cards told of the lead it follows) and the sensor operator's scan there ('scan'). Each place is made
//     unseen while its jump is worked out (src/explore.js: above land, or out in space), as a rescue's planet is, and
//     shown as the colours are all round. The scan is on foot at the Explorer's survey table when it is the crew
//     member's (the core's walk: src/tune.js), or done by his own sensor operator in plain sight (or skipped, K); its
//     answer is the next lead, or at the last place the finding: lit (the beam on a find on the ground), flown over to
//     or round, and said. Then the jump home and the landing. Home, so much is paid for each place explored, and what
//     was found is kept with the crew member (a new world is the station's news).
//
//   - THE HAULER'S SUPPLY RUN TO THE OLD STATION (src/missions.js 'supply') is these same steps once more, from a dock
//     instead of a hangar (the game's maker, HAUL3-6: "It does have a dock, that is what the bridge is for"): in the
//     seat at our bridge's end the Hauler lets go of the bridge (the dock's job's own docking run backward: its stair
//     up, the tunnel drawn back, its crew door shut: src/dockwalk.js seal), and is flown clear by the same flying
//     ('leave': src/flymodel.js cfg.dock); the jump ('jump', its cards told of the old station); out of the wormhole by
//     the old station ('deliver': src/oldstationsite.js, the far place as a rescue's planet is): flown to its old
//     bridge and docked (the pilot's, by hand or the autopilot; or the crew's pilot's), across their bridge on foot to
//     its people (on foot out at a far place, below), its supplies off and its lights back up, aboard again, let go and
//     clear; the core's tuning out there; the jump home and the docking at our own bridge ('land'), where the bridge
//     takes the Hauler again. Its captain speaks from the other seat, as every captain does. Home, so much is paid for each pallet
//     delivered (src/missions.js SUPPLY), at the shipping computer in Cargo.
//
//   - A RUN OF THE CREW MEMBER'S OWN, IN A SHIP THEY BOUGHT (opts.own; src/own.js has the game's maker's words, and
//     src/missions.js OWN RUNS where each job's extra cards come): these same steps, with NO CAPTAIN ABOARD (he stays in
//     the station): aboard are the crew member and their own crew who came (opts.crew: src/missions.js signOwn), each
//     in their own look, doing the job they were given as the captain's own would, or along for the ride; each is taken
//     out of the station while aboard (people.aboard). The few words that guide a run are the ship's own (ctx.captainName:
//     "The Miner"). Their own jobs ask half as many cards again: the steps come with their cards already so (stepsFor
//     `own`), a jump of 4 or 5 cards still lighting its three lamps (lampPlan), and the drill operator's rock scans and
//     the paramedic's locks are told how many (rockCards). With every job their crew's they ride along and are asked
//     nothing. Home, the pay is all the run brought but the operating costs and their crew's shares (src/missions.js land).
//   - JUST FLYING, IN A SHIP THAT IS THEIRS (opts.free; src/missions.js freeFlight): the first and the last of these
//     steps and nothing between: out of its hangar or off its dock, by hand or on autopilot, and home again. Nobody else
//     is aboard, nothing is said, asked or paid, and no jump is offered: once the ship has been clear of the station (or
//     has been set down again inside) the flying's goal is to land, its guide asking as when coming home from a run, and
//     the autopilot, if it has the ship, turns for home. Getting up ends it, as ever; got up before it ever lifted, it is
//     over before it began.
//
//   const T = startTrip(ctx, { mission, roles, tune, onEnd, own, free })     ctx: { W, walls, boarding, crane, keeper (the run's
//       ship's hull keeper: the crane, or its own hull), jobs, guide, people, crew, save, body, put, walk(on), onCredits,
//       seed (a run to a planet: which), lib (the crew kit), plan (an exploring run's: src/exploreplan.js planOf) };
//       the crew member is in the ship's cockpit
//       tune: when the core's tuning comes on this run ('arrive' | 'leave'), or null (missions.js tuneWhen)
//       walk(on): the crew member's own walking handed back to them (on their feet at the rocks) and taken again
//   T.update(dt) each frame; T.aim(camera, dt) after the game's own camera; T.late() just before the picture
//   T.holds     the trip has the crew member (in the seat, or at the core with its card up): no walking, its camera;
//               false while they are on their feet out at the rocks
//   T.tune      the core's tuning, while it is on (src/tune.js)
//   T.abort()   given up (the crew screen): back in the parked ship, the contract still signed
//   T.skipPart()   the skip button, pressed (true if there was a part to skip); T.state().skip: its words now, or null
//   T.fly       the flying, while there is one (src/flying.js): its own state, its keys by name (the rigs)
//   T.state()   for the rigs
import * as THREE from 'three';
import { openPanel } from './jobs/panel.js';
import { JOB as PILOT } from './jobs/pilot.js';
import { CARRIES, sellsFor, lotsWords, inEighths, eighthsText } from './jobs/smelter.js';
import { stepsFor, land, LAMPS, lampPlan, lampAt, rockCards, aboardOf, roleOf } from './missions.js';
import { restOrder, MEDIC } from './rescueplan.js';
import { RUN_TALK } from './lines.js';
import { HAULER_CAPTAIN } from './life.js';
import { news } from './news.js';
import { kept, numberWord, fromWords } from './wardplan.js';
import { SLEEPERS } from './sleeper.js';
import { MINER, FIELD as FIELD_FLIGHT, flyingOf, setFlying } from './flymodel.js';
import { flightOf, seatView } from './fleet.js';
import { makeWormhole } from './wormhole.js';
import { makeAboard } from './aboard.js';
import { makeDash, stepDash } from './dash.js';
import { recipeOf } from './looks.js';
import { shine } from './player.js';
import { peopleLight } from './planet/inside.js';
import { keepFind, findNews } from './exploreplan.js';
import { petOf, adopt } from './pets/found.js';
import { engines } from './engines.js';
import { engineSpot } from './sounds.js';
// (a point, for the steps heard out on a planet: walkers below)
const _hp = new THREE.Vector3();


// the pilot's eyes and where they look, in the ship's own frame (x to port, y up from its ground line, z to the nose:
// ~/pw/space-math/SHIP_miner_arms.md), wide and on a phone, with the job panel up (it covers the right of a wide
// screen and the bottom of a phone's) and without
// (the Miner's own facts now: src/fleet.js, as every ship's; the flying's cockpit view is the same seat. A run's own
// ship's: SHIP below)
export const SEAT = MINER.seat;
// the eye's glide between the seat and the drill's view outside the ship: out (once the wormhole's far end has opened),
// back in, and out for the short scene of a part skipped at the rocks (s)
export const GLIDE = { out: 2.4, back: 1.6, skip: 1.3 };
// on their feet in the drill's own ship, out in the field: how near and how far the eye sees (m: a wall at arm's
// length, as walking in the hangar, and the furthest rocks of the field)
const AFIELD = { near: 0.03, far: 6000 };
// (a seated person's eyes over the floor their seat stands on, m: so the cockpit's seats' floor is the flying's own
// seat's eye less this, for the crew seen in them: src/aboard.js)
const SIT_EYE = 1.27;
// (a ship at the dock: how long it takes to let go of its bridge as the run begins, and for the bridge to take it again
// at home, s: the dock's job's own docking is 4 s, src/jobs/docklink.js DOCKING)
const UNDOCK = 3, DOCK_SECS = 4;

const CSS = `
.pmt { position: fixed; inset: 0; z-index: 22; pointer-events: none; font: 400 16px/1.35 "Segoe UI", system-ui, -apple-system, "Helvetica Neue", Roboto, Arial, sans-serif; color: #eef1f4; user-select: none; -webkit-user-select: none; }
.pmt-chip { position: absolute; left: 50%; top: max(12px, env(safe-area-inset-top)); transform: translateX(-50%); height: 40px; padding: 0 16px; display: flex; align-items: center; gap: 8px; white-space: nowrap;
  font-size: 13px; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; background: rgba(15, 19, 25, 0.86); box-shadow: inset 0 0 0 1.5px rgba(255, 205, 60, 0.7);
  clip-path: polygon(9px 0, calc(100% - 9px) 0, 100% 9px, 100% calc(100% - 9px), calc(100% - 9px) 100%, 9px 100%, 0 calc(100% - 9px), 0 9px); }
.pmt-chip b { color: #ffd560; } .pmt-chip span { color: #cfd8e2; }
.pmt-say { position: absolute; right: max(18px, 4vw); top: 86px; max-width: min(300px, 44vw); opacity: 0; transition: opacity 0.25s ease; }
.pmt.has-panel .pmt-say { right: auto; left: max(18px, 4vw); }
.pmt-say.is-on { opacity: 1; }
.pmt-say small { display: block; margin-bottom: 3px; font-size: 11px; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: #ffd560; }
.pmt-say p { margin: 0; padding: 8px 12px 9px; font-size: 15px; font-weight: 600; background: rgba(13, 17, 23, 0.9); box-shadow: inset 0 0 0 2px rgba(255, 205, 60, 0.85);
  clip-path: polygon(8px 0, calc(100% - 8px) 0, 100% 8px, 100% calc(100% - 8px), calc(100% - 8px) 100%, 8px 100%, 0 calc(100% - 8px), 0 8px); }
.pmt-count { position: absolute; left: 50%; bottom: max(30px, env(safe-area-inset-bottom)); transform: translateX(-50%); padding: 10px 20px; text-align: center; background: rgba(15, 19, 25, 0.88); box-shadow: inset 0 0 0 1.5px rgba(196, 220, 240, 0.4);
  clip-path: polygon(12px 0, calc(100% - 12px) 0, 100% 12px, 100% calc(100% - 12px), calc(100% - 12px) 100%, 12px 100%, 0 calc(100% - 12px), 0 12px); }
.pmt-count[hidden] { display: none; }
.pmt-count small { display: block; font-size: 12px; letter-spacing: 0.1em; text-transform: uppercase; color: #a7b0ba; }
.pmt-count b { font-size: 26px; font-weight: 800; }
.pmt-count em { display: block; font-style: normal; font-size: 14px; color: #cfe6ff; min-height: 1.35em; }
/* (a part the crew member takes no part in: the button that skips it, over the flying's own row of buttons; and, not at
   the controls, the button to get up, and on their feet the one to look from outside the ship and back) */
.pmt-acts { position: absolute; right: max(14px, env(safe-area-inset-right)); bottom: calc(max(14px, env(safe-area-inset-bottom)) + 52px); display: flex; flex-direction: column-reverse; align-items: flex-end; gap: 8px; pointer-events: none; }
.pmt-skip, .pmt-up, .pmt-view { height: 44px; padding: 0 16px; display: inline-flex; align-items: center; gap: 8px; pointer-events: auto; cursor: pointer; border: 0; margin: 0;
  font: inherit; font-size: 14px; font-weight: 700; letter-spacing: 0.04em; color: #eef1f4; background: rgba(15, 19, 25, 0.88); box-shadow: inset 0 0 0 1.5px rgba(196, 220, 240, 0.45); -webkit-tap-highlight-color: transparent;
  clip-path: polygon(8px 0, calc(100% - 8px) 0, 100% 8px, 100% calc(100% - 8px), calc(100% - 8px) 100%, 8px 100%, 0 calc(100% - 8px), 0 8px); }
.pmt-skip[hidden], .pmt-up[hidden], .pmt-view[hidden] { display: none; }
.pmt-acts kbd { font: 700 12px/1 ui-monospace, "SF Mono", Consolas, monospace; padding: 3px 6px; color: #10151c; background: #cfd8e2; border-radius: 3px; }
@media (hover: none) and (pointer: coarse) { .pmt-acts kbd { display: none; } }
@media (max-width: 640px) { .pmt-acts { right: 50%; transform: translateX(50%); align-items: center; bottom: calc(max(20px, env(safe-area-inset-bottom)) + 112px); } .pmt-skip, .pmt-up, .pmt-view { height: 46px; } }
/* (on their feet aboard, nothing of the flying's own on the screen: the buttons sit lower, clear of the walking stick on a phone) */
.pmt.is-afoot .pmt-acts { bottom: max(14px, env(safe-area-inset-bottom)); }
/* (a seat's or a bed's prompt is up where the count of canisters sits: the count is put away under it meanwhile) */
.pmt.has-seat .pmt-count { display: none; }
@media (max-width: 640px) { .pmt.is-afoot .pmt-say { top: 132px; } .pmt.is-afoot .pmt-acts { right: max(12px, env(safe-area-inset-right)); transform: none; align-items: flex-end; bottom: calc(max(14px, env(safe-area-inset-bottom)) + 150px); } }
/* (at the drill: under the trip's own word along the top, clear of the store and the chart at the side; on a phone above the game's buttons (Fly manually over Scan) and line, and put away while the question is up) */
.pmt.is-drill .pmt-say, .pmt.is-drill.has-panel .pmt-say { top: 62px; right: auto; left: 50%; transform: translateX(-50%); width: max-content; max-width: min(300px, 40vw); }
@media (max-width: 640px) { .pmt.is-drill .pmt-say, .pmt.is-drill.has-panel .pmt-say { top: auto; bottom: 226px; left: 50% !important; max-width: 78vw; } .pmt.is-drill.has-panel .pmt-say { display: none; } }
/* (flown by hand at the rocks on a phone: above the flying's own row of buttons, View, Controls, Back to the drill) */
@media (max-width: 640px) { .pmt.is-drill.is-hand .pmt-say { bottom: 290px; } }
/* (the count stays up while the jump home is worked out: beside the jump computer's panel on a wide screen, put away under it on a phone) */
@media (min-width: 641px) { .pmt.has-panel .pmt-count { left: 31%; max-width: 56vw; } }
@media (max-width: 640px) { .pmt.has-panel .pmt-count { display: none; } }
/* (a phone on its side: the count at the top left, clear of the dashboard's display at the bottom middle) */
@media (max-height: 480px) { .pmt .pmt-count, .pmt.has-panel .pmt-count { left: max(14px, env(safe-area-inset-left)); top: 60px; bottom: auto; transform: none; max-width: 40vw; padding: 6px 14px; } .pmt-count b { font-size: 20px; } .pmt-count em { font-size: 12px; } }
@media (max-width: 640px) { .pmt-chip { top: max(60px, calc(env(safe-area-inset-top) + 56px)); font-size: 12px; left: 3vw; right: 3vw; transform: none; margin: 0 auto; width: fit-content; white-space: normal; height: auto; min-height: 40px; padding: 6px 12px; column-gap: 8px; row-gap: 0; flex-wrap: wrap; justify-content: center; text-align: center; line-height: 1.25; } .pmt-say { top: 108px; left: 10px !important; right: auto; max-width: 78vw; } .pmt-say p { font-size: 14px; } .pmt-count b { font-size: 22px; } }
/* (the core's tuning: its card lies along the bottom of a phone and may reach nearly to its top: the strip and the captain's words are put away under it) */
@media (max-width: 640px) { .pmt.is-tune.has-panel .pmt-chip, .pmt.is-tune.has-panel .pmt-say { display: none; } }
/* (the seat's prompt out at the rocks, and the core's: as wide as their words need, up to the screen's width, so on a phone the words are a line or two and not a column of single words) */
.pnj-prompt.pmt-wide { width: max-content; max-width: 94vw; }
/* (on foot out on a planet: a pod's lock offered over where the count sits, the count put away under it; a pod's lock up:
   the strip and the captain's words put away under it) */
.pmt.has-pod .pmt-count { display: none; }
/* (over a planet, the pilot's radar up in the top right corner: the captain's words under it) */
.pmt.has-radar .pmt-say, .pmt.has-radar.has-panel .pmt-say { top: 226px; right: max(18px, 4vw); left: auto; }
@media (max-width: 640px) { .pmt.has-radar .pmt-say, .pmt.has-radar.has-panel .pmt-say { top: 232px; left: 10px !important; right: auto; } }
.pmt.has-lock .pmt-chip, .pmt.has-lock .pmt-say, .pmt.has-lock .pmt-count, .pmt.has-lock .pmt-acts { display: none; }
`;

export function startTrip(ctx, { mission: M, roles, tune = null, onEnd = () => {}, own = false, free = false, crew: mates = null }) {
  const { W, walls, boarding, crane, jobs, guide, crew, save } = ctx;
  // (who keeps the run's ship's hull where it is flown and stands: the Miner's crane, or the ship's own shared hull:
  // src/mission.js keeperOf)
  const keeper = ctx.keeper || crane;
  // (where the run goes: the rocks, or a planet (a rescue run: src/rescue.js); and the captain's own pilot, by name)
  // (SUPPLY: the Hauler's supply run, to the old station: src/oldstationsite.js)
  // (a run of your own: whoever of your crew has the pilot's seat, by their own name)
  const ownPilot = own && Array.isArray(mates) ? mates.find((p) => (p.jobs || []).includes('pilot')) : null;
  const PLANET = M.place === 'planet', SUPPLY = M.place === 'oldstation', TO = PLANET ? 'the planet' : SUPPLY ? 'Tangent Station' : 'the rocks', flier = ownPilot ? ownPilot.name : roleOf(M, 'pilot').crew, flierShort = ownPilot ? ownPilot.name : String(flier).split(' ').pop();
  // (an exploring run: its places, one after another (src/explore.js), and its plan; the jump to a place is to the lead
  // it follows. FIELD: the mining run's rocks)
  // (FREE: just flying, in a ship that is theirs: no far place at all)
  const FREE = !!free, EXPLORE = M.place === 'explore', FIELD = !PLANET && !EXPLORE && !SUPPLY && !FREE, plan = EXPLORE ? ctx.plan || null : null;
  // (the jump home's cards speak of the last lead followed)
  const toOf = (st) => (EXPLORE && plan && plan.legs.length ? plan.legs[st && st.leg != null && plan.legs[st.leg] ? st.leg : plan.legs.length - 1].lead : TO);
  // ON FOOT AT A PART OF THE SHIP (RUN.tune): the core's tuning, and an exploring run's scan at the survey table when it
  // is the crew member's: the strip's words, the seat's prompt; the phases of it; how long the captain's own sensor
  // operator scans (s); what a place's scan is of (the land below, or out in space the rocks), and what its card's top says
  const FOOT = { tune: { chip: 'Reactor imbalance', small: 'Go back to Engineering and adjust the core' }, scan: { chip: 'Survey table', small: 'Go back to the survey table and scan the land below' } };
  const FOOT_PHASES = new Set(['call', 'seat', 'afoot', 'back']), SCAN = { crew: 8 };
  const onFoot = (st) => !!st && (st.kind === 'tune' || (st.kind === 'scan' && st.mine && !!st.cards && (!T.phase || FOOT_PHASES.has(T.phase))));
  const scanWhat = (st) => (plan && st && plan.legs[st.leg] && plan.legs[st.leg].place.where === 'space' ? 'the rocks' : 'the land below');
  const scanAbout = (st) => ({ small: `Scan ${scanWhat(st)}`, away: `Scan ${scanWhat(st)} at the survey table`, head: `Following ${toOf(st)}` });
  if (!document.getElementById('pmt-css')) { const st = document.createElement('style'); st.id = 'pmt-css'; st.textContent = CSS; document.head.appendChild(st); }
  const S = boarding.ships.find((s) => s.id === M.ship);
  // (the run's ship's own facts, as the shared ship piece flies it: src/fleet.js)
  const SHIP = flightOf(M.ship) || MINER;
  const steps = stepsFor(M, roles, tune, plan, { own }), TALK = { ...(RUN_TALK[M.id] || {}), ...((plan && plan.talk) || {}) };
  // (the run as the strip along the top names it: a run of their own says so)
  const RUN_NAME = own ? `Your ${M.name[0].toLowerCase()}${M.name.slice(1)}` : M.name;
  const el = document.createElement('div'); el.className = 'pmt';
  el.innerHTML = `<div class="pmt-chip"><b></b><span></span></div><div class="pmt-say"><small></small><p></p></div><div class="pmt-count" hidden><small>${PLANET ? 'Rescued aboard' : SUPPLY ? 'Pallets unloaded' : 'Canisters full'}</small><b></b><em></em></div><div class="pmt-acts"><button type="button" class="pmt-skip" hidden></button><button type="button" class="pmt-up" hidden>Get up <kbd>E</kbd></button><button type="button" class="pmt-view" hidden></button></div>`;
  document.body.appendChild(el);
  const $ = (s) => el.querySelector(s), sayEl = $('.pmt-say'), countEl = $('.pmt-count'), skipEl = $('.pmt-skip'), upEl = $('.pmt-up'), viewEl = $('.pmt-view');
  $('.pmt-chip b').textContent = RUN_NAME;
  // (the seat's own prompt, when the jump computer has been put away for a moment)
  const prompt = document.createElement('div'); prompt.className = 'pnj-prompt'; prompt.hidden = true;
  prompt.innerHTML = '<div class="pnj-pw"><b>Jump computer</b><small>Work out the jump</small></div><button type="button" class="pnj-go">Start<kbd>E</kbd></button>';
  document.body.appendChild(prompt);
  prompt.querySelector('.pnj-go').addEventListener('click', () => openCards());
  // (the seat's prompt out at the rocks, for the core's tuning: Get up, and afterwards Sit down)
  const seatEl = document.createElement('div'); seatEl.className = 'pnj-prompt pmt-wide'; seatEl.hidden = true;
  seatEl.innerHTML = '<div class="pnj-pw"><b></b><small></small></div><button type="button" class="pnj-go"></button>';
  document.body.appendChild(seatEl);
  seatEl.querySelector('.pnj-go').addEventListener('click', () => seatGo());
  // (over a planet, the pilot's sensors' card put away unanswered: its prompt, to ask the sensors again)
  const findEl = document.createElement('div'); findEl.className = 'pnj-prompt pmt-wide'; findEl.hidden = true;
  findEl.innerHTML = '<div class="pnj-pw"><b>Sensors</b><small>Find the wreck</small></div><button type="button" class="pnj-go">Start<kbd>E</kbd></button>';
  document.body.appendChild(findEl);
  findEl.querySelector('.pnj-go').addEventListener('click', () => { if (site) site.findAgain(); });

  const T = { i: -1, t: 0, phase: '', clock: 0, space: false, inField: false, done: false, aborted: false, afoot: false, filled: 0, lamps: [], lit: 0, n: null, paused: false, store: null, cans: null, early: false, log: [] };
  // (signed for which: the pilot's seat, the drill; for neither, the ship's engineer alone: they ride and watch)
  const iPilot = roles.includes('pilot'), iDrill = steps.some((s) => s.kind === 'work' && s.mine) && roles.includes('drill'), iWatch = !iPilot && !iDrill;
  // (a rescue: signed as its paramedic, the pods' locks are theirs: src/rescue.js)
  const iMedic = PLANET && steps.some((s) => s.kind === 'rescue' && s.mine);
  // WHO IS ABOARD (src/missions.js aboardOf: the ship's crew of three, the captain and one of his crew with the crew
  // member) and which of them does each job left to the crew: the one who drills (their name as said), the one who
  // is the run's engineer, whom the captain speaks to (the crew member, signed for it, or his own; null: himself)
  // (a run of their own: no captain, their own crew who came, each doing their job or along for the ride; just flying:
  // nobody)
  const aboard = FREE ? [] : aboardOf(M, roles, { id: M.captain, name: ctx.captainName || 'The captain' }, { own, crew: mates || [] });
  const doer = (job) => aboard.find((a) => a.jobs.includes(job)) || null;
  const driller = doer('drill'), engineer = roles.includes('engineer') ? null : doer('engineer') && !doer('engineer').captain ? doer('engineer').short : '';
  let drill = null, drillKit = null, drillErr = null, drillOn = false;
  let panel = null, hidden = null, stand = null, sayT = 0, fireIn = -1;
  // (the crew aboard, src/aboard.js: made as the crew member sits down)
  let crewA = null;
  // (the flying, src/flying.js: fetched as the crew member sits down; it lives from the seat to the landing)
  let fl = null, flMod = null, flErr = null, flAsked = false;
  // (the wormhole: one for the trip, made as the crew member sits down. The flying at the rocks, src/fieldfly.js: from
  // the far end of the jump out until the colours of the jump home are all round)
  let wh = null, ff = null;
  // (a rescue's far place, the planet: src/rescue.js, fetched as the crew member sits down and made as the jump out is
  // worked out, unseen, so the wormhole's far end opens on it)
  let site = null, siteMod = null, siteErr = null;
  // (a rescue's rescued, from the jump home until they are the station's: src/rescued.js ride; THE RESCUED ABOARD, below)
  let riders = null;
  // (an exploring run's next place, being made while the jump to it is worked out: src/explore.js)
  let nextSite = null;
  // THE DASHBOARD'S NUMBERS FOR THE WHOLE RUN (src/dash.js; the dashboard itself is the flying's, src/flying.js): one tank
  // and one count of how far and how long, from the lift-off to the landing at home, whichever flying shows them (the
  // station's, the one at the rocks); stepped here each frame from wherever the ship is (shipNow), the jump through the
  // wormhole not flown. The canisters full are the run's own (T.filled)
  const dash = makeDash(), dashRun = () => (FIELD ? { cans: [T.filled, CARRIES] } : {}), _dw = new THREE.Vector3();
  // (the core's tuning, src/tune.js: fetched as the crew member sits down, if this run has one; `tn` while it is on)
  let tuneMod = null, tuneErr = null, tuneAsked = false, tn = null;
  const name = crew.name || 'pilot';
  // (who opens a rescue's pods: the crew member, signed for it, or one of the captain's own)
  const medicShort = roles.includes('medic') ? name : doer('medic') ? doer('medic').short : 'the medic';
  // (who scans at the survey table on an exploring run: the crew member, one of the captain's own, or the captain himself,
  // who then says he will: "I'll scan the land below")
  const sensorDoer = roles.includes('sensor') ? null : doer('sensor'), sensorShort = roles.includes('sensor') ? name : sensorDoer ? sensorDoer.short : 'the sensor operator', sensorCap = !!(sensorDoer && sensorDoer.captain);
  // (a run of their own: what waits for them at home is their pay, nobody's share of anything)
  const fill = (s, more = {}) => String(sensorCap ? String(s).replace(/Scan ([^,.]+), \{sensor\}/g, 'I\'ll scan $1') : s).replace(/\{(\w+)\}/g, (_, k) => ({ player: name, engineer: engineer || name, driller: driller ? driller.short : name, pilot: flierShort, medic: medicShort, sensor: sensorShort, name: (plan && plan.name) || '', ...more }[k] ?? '')).replace(/\bYour share is\b/g, own ? 'Your pay is' : 'Your share is');
  const pick = (L) => (L && L.length ? L[Math.floor(Math.random() * L.length)] : '');
  function say(key, more) { const w = fill(pick(TALK[key]), more); if (!w) return; $('.pmt-say small').textContent = ctx.captainName || 'The captain'; $('.pmt-say p').textContent = w; sayEl.classList.add('is-on'); sayT = Math.min(8, 2.4 + w.length * 0.06); T.log.push('says: ' + w); }
  // LINES IN TURN (an exploring run's: the finding's two lines, the radio, one after the other, each as long as a bubble
  // stays): queued, and said as the one before goes. at: the line for this place (its leg) of a list, in story order;
  // who: who says it (the captain, or the radio)
  const sayQ = [];
  function queue(key, { who = null, at = null, all = false } = {}) {
    const L = TALK[key]; if (!L || !L.length) return;
    for (const w of at != null ? [L[Math.min(at, L.length - 1)]] : all ? L : [pick(L)]) sayQ.push({ w: fill(w), who });
  }
  function sayNext() {
    const q = sayQ.shift(); if (!q || !q.w) return;
    $('.pmt-say small').textContent = q.who || ctx.captainName || 'The captain'; $('.pmt-say p').textContent = q.w; sayEl.classList.add('is-on'); sayT = Math.min(8, 2.4 + q.w.length * 0.06); T.log.push((q.who ? q.who + ' says: ' : 'says: ') + q.w);
  }
  const talking = () => sayT > 0 || sayQ.length > 0;
  const words = (w) => { $('.pmt-chip span').textContent = w; };
  const P = () => ctx.body();
  const inShip = (v) => new THREE.Vector3(...v).applyMatrix4(S.M);

  // ── out there: the station put away, and back ──
  function space(on) {
    if (on === T.space) return;
    T.space = on;
    if (on) {
      // (a ship that is no room of the station's, the Hauler: nothing of the station is drawn; its hull is its keeper's
      // own group, kept in the picture with its cabin)
      W.alone = S.zone ? [S.zone.id] : [];
      // (the crew aboard are aboard: drawn out there too, where they stand in the way as ever)
      const keep = new Set([W.sky.object, S.cabin && S.cabin.group, keeper && keeper.group, P() && P().c.root, wh && wh.ball, ...(crewA ? crewA.list.map((w) => w.c.root) : [])].filter(Boolean));
      hidden = W.scene.children.filter((o) => !o.isLight && !keep.has(o) && o !== W.built.group && o.visible);
      for (const o of hidden) o.visible = false;
    } else {
      W.alone = null;
      for (const o of hidden || []) o.visible = true; hidden = null;
    }
  }

  // ── the jump computer: the job panel with the pilot's cards, its three lamps on the card's top ──
  // (a jump of more than three cards, on a run of their own: each lamp takes its share of the cards and lights with the
  // last of them, src/missions.js lampPlan; a lamp with two cards has two small pips, one filled by each. T.lamps: how each card
  // went, in turn. Three cards: a lamp a card, as ever)
  const lampsHtml = () => {
    const n = (steps[T.i] && steps[T.i].cards) || LAMPS.length, P = lampPlan(n); let at = 0;
    return `<div class="pnj-lamps" aria-label="The jump's three lamps">${LAMPS.map((name, k) => {
      const from = at; at += P[k];
      const cards = T.lamps.slice(from, at), done = P[k] > 0 && cards.length >= P[k], s = done ? (cards.includes('late') ? 'late' : 'lit') : '', now = !done && T.lit >= from && T.lit < at;
      // (a lamp with more than one card: a small pip for each, filled as each is answered)
      const pips = P[k] > 1 ? `<u class="pnj-pips" aria-hidden="true">${Array.from({ length: P[k] }, (_, j) => `<b${j < cards.length ? ' class="is-on"' : ''}></b>`).join('')}</u>` : '';
      return `<span class="pnj-lamp${s ? ' is-' + s : now ? ' is-now' : ''}${pips ? ' has-pips' : ''}" title="${name}${s === 'lit' ? ': lit at the first try' : s === 'late' ? ': lit' : now && P[k] > 1 ? `: card ${T.lit - from + 1} of ${P[k]}` : ''}"><i></i><span>${name}</span>${pips}</span>`;
    }).join('')}</div>`;
  };
  const link = {
    // (where the jump goes, and the ship and crew the cards speak of: src/jobs/pilot.js)
    // (the supply run's: told of the old station as an exploring run's are of the lead they follow)
    now: () => ({ lamp: LAMPS[lampAt(T.lit, steps[T.i].cards || LAMPS.length)].toLowerCase(), to: SUPPLY && steps[T.i].to !== 'home' ? 'lead' : steps[T.i].to, ship: SHIP.name, far: SUPPLY ? 'explore' : M.place, folk: M.folk || null, ...(EXPLORE ? { lead: toOf(steps[T.i]) } : SUPPLY ? { lead: TO } : {}) }),
    head: () => `<header class="pnj-cardtop is-jump"><span class="pnj-icon is-jump" aria-hidden="true"></span><b>Jump computer</b><small>${steps[T.i].to === 'home' ? 'The jump home' : `The jump to ${toOf(steps[T.i])}`}</small></header>${lampsHtml()}`,
    right(q) {
      const first = q.misses === 0, st = steps[T.i];
      T.lamps[T.lit] = first ? 'lit' : 'late'; T.lit++;
      const box = panel && panel.el.querySelector('.pnj-lamps'); if (box) box.outerHTML = lampsHtml();
      if (T.lit >= st.cards) fireIn = 0.95;      // (the third lamp: the jump fires by itself)
    },
  };
  function openCards() {
    if (panel || T.done || steps[T.i].kind !== 'jump' || T.phase !== 'cards') return;
    T.paused = false; prompt.hidden = true; el.classList.add('has-panel');
    panel = openPanel(document.body, { job: PILOT, crew, live: link, pay: false, onSave: () => save(crew), onCredits: () => {},
      onClose: () => { panel = null; el.classList.remove('has-panel'); if (T.phase === 'cards' && fireIn < 0) { T.paused = true; prompt.hidden = false; } } });
  }
  function onKey(e) {
    if (!prompt.hidden && !panel && (e.key === 'e' || e.key === 'E' || e.key === 'Enter')) { e.preventDefault(); openCards(); }
    else if (!seatEl.hidden && !e.repeat && (e.key === 'e' || e.key === 'E' || e.key === 'Enter')) { e.preventDefault(); seatGo(); }
    else if (!findEl.hidden && !e.repeat && (e.key === 'e' || e.key === 'E' || e.key === 'Enter')) { e.preventDefault(); if (site) site.findAgain(); }
    else if (!upEl.hidden && !e.repeat && (e.key === 'e' || e.key === 'E')) { e.preventDefault(); getUp(); }
    else if (e.code === 'KeyK' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && skipWhat()) { e.preventDefault(); skip(); }
    // (on their feet aboard: V looks from outside the ship, and back; seated, the flying's own V changes its views)
    else if (e.code === 'KeyV' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && T.afoot && !T.ground && !(tn && tn.busy)) { e.preventDefault(); outside(!T.out); }
  }
  upEl.addEventListener('click', () => { getUp(); upEl.blur(); });
  viewEl.addEventListener('click', () => { outside(!T.out); viewEl.blur(); });
  addEventListener('keydown', onKey);

  // ── THE SKIP BUTTON (the top of this file): the part of the run now going on, if the crew member takes no part in
  // it and it can be skipped: the button's words, or null ──
  function skipWhat() {
    if (T.done || T.i < 0 || T.i >= steps.length) return null;
    const k = steps[T.i].kind;
    if (k === 'leave' && !iPilot && T.phase === 'fly' && fl && fl.on && !T.clear) return 'Skip the flying';
    // (at the rocks with the crew's driller: a pilot's own button, in the game's maker's words: "there should be a
    // button that also lets the pilot skip this portion (like "Return Home")"; riding, the part they take no part in)
    if (k === 'work' && !iDrill && T.phase === 'crew' && drill && drill.crew && !drill.crew.hurried) return iPilot ? 'Return home' : 'Skip the drilling';
    if (k === 'land' && !iPilot && T.phase === 'fly' && fl && fl.on && !fl.S.landed) return 'Skip the landing';
    // (at the planet: what is not theirs of the crew's setting down, the pods and everyone coming aboard, all at once)
    if (k === 'rescue' && T.phase === 'crew' && site && site.canSkip) return site.skipWords;
    // (an exploring run: the captain's own sensor operator's scan; the flying over to the finding, or round it)
    if (k === 'scan' && T.phase === 'crewScan') return 'Skip the scan';
    if (k === 'scan' && (T.phase === 'find' || T.phase === 'down') && site && site.canSkip) return site.skipWords || 'Skip ahead';
    // (at the old station: the crew's pilot's docking and flying clear; the visit and the unloading)
    if (k === 'deliver' && T.phase && T.phase !== 'wantSeat' && site && site.canSkip) return site.skipWords;
    return null;
  }
  function skip() {
    const what = skipWhat(); if (!what) return false;
    const k = steps[T.i].kind;
    // (leaving: clear of the station at once, and the crew's pilot's jump with it. Drilling: the canisters full, and the
    // jump home plotted at once if it is the crew's pilot's. Landing: down on its pad as it is parked)
    if (k === 'leave') { fl.skip(); T.hurry = true; }
    // (at the rocks: a very short scene of a rock being drilled, seen from outside the ship: the eye glides out to the
    // drill's own view, the marked rock is flown to at once and drilled, a hole, and the rest of the load is the crew's)
    else if (k === 'work') { drill.crew.hurry(); T.hurry = true; if (ff && !T.afoot) { T.scene = true; T.viewWas = ff.fl.view; ff.out(GLIDE.skip); } }
    else if (k === 'rescue') { site.skip(); T.hurry = true; }
    else if (k === 'deliver') { site.skip(); T.hurry = true; }
    else if (k === 'scan') { if (T.phase === 'crewScan') T.scanT = 1e9; else site.skip(); }
    else fl.skip();
    T.log.push('skipped: ' + what); skipEl.hidden = true;
    return true;
  }
  skipEl.addEventListener('click', () => { skip(); skipEl.blur(); });
  let skipShown = null;
  function paintSkip() { const w = skipWhat(); if (w === skipShown) return; skipShown = w; skipEl.hidden = !w; if (w) skipEl.innerHTML = `${w} <kbd>K</kbd>`; }


  // ── the steps ──
  function next() { T.i++; T.t = 0; T.phase = ''; if (T.i >= steps.length) { finish(); return; } T.log.push('step ' + steps[T.i].id); }
  const RUN = {
    // out of the hangar: the crew member at the controls (or riding, the captain's own pilot flying), the ship really
    // flown out through the bay door and clear of the station (src/flying.js). Then the jump: the pilot's own button,
    // or by itself for the crew's pilot.
    leave(dt, st) {
      if (!T.phase) {
        // (only ever from the seat: the crew member walked to the ship, rode its lift up and sat down. Nobody is put
        // there behind a dark screen)
        if (S.state !== 'in' || boarding.where(P().pos) !== M.ship + '/cockpit') { console.error('trip: the crew member is not in the ' + M.ship + '\'s cockpit'); abort(); return; }
        T.phase = 'sit'; words('');
      }
      if (T.phase === 'sit') {
        if (!flAsked) { flAsked = true; import('./flying.js').then((m) => { flMod = m; }).catch((e) => { flErr = e; console.error(e); if (window.oops) window.oops(e); }); }
        if (flErr) { abort(); return; }
        if (!flMod) return;
        stand = P().pos.clone();
        if (!keeper || !keeper.depart()) { abort(); return; }
        jobs.show(false); if (guide.active) guide.clear();
        if (!wh) wh = makeWormhole({ scene: W.scene, quality: W.quality, rand: ctx.rand || Math.random });
        // (the field and its ship, the drill's game, for everyone (the same field whatever the jobs): fetched and its
        // ship built now, so the field does not wait)
        // (the core's tuning, if this run has one: fetched now too, and the ship's own words for it)
        if (!tuneAsked && steps.some((s) => s.kind === 'tune' || (s.kind === 'scan' && s.mine && s.cards))) { tuneAsked = true; import('./tune.js').then((m) => { tuneMod = m; m.readyTune(M); }).catch((e) => { tuneErr = e; console.error(e); if (window.oops) window.oops(e); }); }
        // (a rescue: the planet's own piece instead, src/rescue.js; the planet itself is made as the jump out is worked out)
        if (PLANET && !siteMod && !siteErr) import('./rescue.js').then((m) => { siteMod = m; }).catch((e) => { siteErr = e; console.error(e); if (window.oops) window.oops(e); });
        // (an exploring run: its places' own piece, src/explore.js; each place is made as the jump to it is worked out)
        if (EXPLORE && !siteMod && !siteErr) import('./explore.js').then((m) => { siteMod = m; }).catch((e) => { siteErr = e; console.error(e); if (window.oops) window.oops(e); });
        // (the supply run: the old station's own piece, src/oldstationsite.js; made as the jump out is worked out)
        if (SUPPLY && !siteMod && !siteErr) import('./oldstationsite.js').then((m) => { siteMod = m; }).catch((e) => { siteErr = e; console.error(e); if (window.oops) window.oops(e); });
        if (!drillKit && FIELD) Promise.all([import('./drillview.js'), import('./fieldfly.js')]).then(async ([m, f]) => { const ship = await m.buildShip(); if (T.done) ship.dispose(); else drillKit = { m, f, ship }; }).catch((e) => { drillErr = e; console.error(e); if (window.oops) window.oops(e); });
        fl = flMod.startFlying({ W, boarding, crane, hull: keeper, outside: ctx.outside || null, people: ctx.people || (() => null), visit: ctx.visit || null }, { cfg: SHIP, goal: 'leave', pilot: iPilot, flier, words,
          dash, run: dashRun,
          // (taking no part in the flying or the drilling: the ship seen from outside, where that view exists)
          view: iWatch ? 'behind' : 'cockpit',
          settings: flyingOf(crew), onSettings: (set) => { setFlying(crew, set); save(crew); },
          // (just flying: clear of the station, the goal from here on is to come home and land, and no jump is offered;
          // the autopilot, if it has the ship, is to turn for home: T.replan)
          onClear: () => { T.clear = true; if (FREE) { if (fl) { fl.goal = 'land'; T.replan = fl.auto; } return; } if (steps[T.i] && steps[T.i].kind === 'leave') say(iPilot ? 'out' : 'crewOut'); }, onJump: () => { T.jumpAsked = true; },
          onLanded: () => { if (steps[T.i] && steps[T.i].kind === 'land') T.landed = true; },
          // (the ship stands somewhere else than it did: the crew member's body, in its seat, goes with it)
          // (on their feet aboard, it is they who go with it, wherever they stand)
          onStand: (moved) => { if (!stand || !P()) return; stand.applyMatrix4(moved); const at = T.afoot ? P().pos.clone().applyMatrix4(moved) : stand, h = P().heading || 0, v = new THREE.Vector3(Math.sin(h), 0, Math.cos(h)).transformDirection(moved); ctx.put(at, Math.atan2(v.x, v.z)); },
          // (the seat's prompt: getting up is what ends the flight)
          onGetUp: () => { if (steps[T.i] && steps[T.i].kind === 'land') T.gotUp = true; } });
        api.fly = fl; T.sat = true; T.phase = 'fly'; T.t = 0;
        // (a ship at the dock: first it lets go of the bridge, its controls put away meanwhile: 'undock' below)
        if (SHIP.dock && ctx.dock) { fl.lock(true); T.phase = 'undock'; words('Letting go of the bridge'); say('letGo'); }
        // (the lift carries nobody while the ship is theirs: on its pad it is about to go, and then it is away)
        if (boarding.ride) boarding.ride(M.ship, false);
        // (signed only as engineer: on their feet from the start, the two chairs the crew's)
        if (startAfoot) { T.afoot = true; T.out = false; T.outK = 0; goAfoot(); }
        // THE CREW ABOARD (src/aboard.js; the game's maker: "it is fine to just have them pop into existence on the
        // ship once you click the pilots seat"): the captain and one of his crew, here from now on. The captain is
        // taken out of the station meanwhile (he waited by the ship's lift); on a run of your own, your crew who came
        // (hideIds)
        const pp = ctx.people ? ctx.people() : null;
        if (pp && pp.figure && S.bpData) makeAboard({ people: pp, ship: S, crew: aboard.map((a) => ({ id: a.id, name: a.name, look: a.look, jobs: a.jobs })), cockpitFloor: SHIP.seat.eye[1] - SIT_EYE - S.space.deck, mine: seatOf(), rand: ctx.rand || Math.random, walls })
          .then((A) => { if (T.done) { A.dispose(); return; } crewA = A; api.crew = A; if (pp.aboard) for (const id of hideIds) pp.aboard(id, true); T.log.push('aboard: ' + (A.list.map((w) => w.name).join(', ') || 'nobody else')); })
          .catch((e) => { console.error(e); if (window.oops) window.oops(e); });
      }
      // (the Hauler letting go of its bridge: the dock's job's own docking, backward; then the flying is whoever's it is)
      if (T.phase === 'undock') { const k = Math.max(0, 1 - T.t / UNDOCK); ctx.dock.seal(k); if (k <= 0) { T.phase = 'fly'; T.t = 0; fl.lock(false); words(''); } }
      // (clear of the station: on to the jump, when the pilot asks for it; the crew's own pilot goes straight on; a
      // pilot on their feet is asked back to their seat for it)
      // JUST FLYING: no jump. Up out of the seat with the ship still down where it started: over before it began. Clear
      // of the station, or set down again inside after a hop: on to coming home ('land'), its goal the pad
      if (FREE) {
        if (T.phase !== 'fly' || !fl) return;
        if (!fl.S.landed) T.flew = true;
        if (T.afoot && fl.S.landed) { endFree(); return; }
        if (T.clear || (T.flew && fl.S.landed)) { fl.goal = 'land'; next(); }
        return;
      }
      if (T.phase === 'fly' && T.clear && (!iPilot || T.jumpAsked || T.afoot)) { T.jumpAsked = false; next(); }
    },
    // the jump computer: three cards, three lamps, and the jump fires by itself
    jump(dt, st) {
      // (the pilot's jump, the pilot on their feet: it waits for them, the ship holding where it is)
      if (waitSeat(st.mine, 'backJump')) return;
      if (!T.phase) {
        // (the ship steadies itself and holds where it is while the jump is worked out: the flying's controls put away)
        if (fl && fl.on) fl.lock(true);
        T.lamps = []; T.lit = 0; fireIn = -1; words(st.mine ? (st.to === 'home' ? 'Work out the jump home' : `Work out the jump to ${toOf(st)}`) : (st.to === 'home' ? `${flierShort} plots the jump home` : `${flierShort} plots the jump`));
        if (st.mine) { T.phase = 'cards'; T.hurry = false; openCards(); } else T.phase = 'crew';
      }
      // (a pilot of the captain's own: the lamps light by themselves; all at once after a part skipped: T.hurry)
      if (T.phase === 'crew' && T.hurry && fireIn < 0) { T.hurry = false; while (T.lit < st.cards) T.lamps[T.lit++] = 'lit'; fireIn = 0.3; }
      else if (T.phase === 'crew' && T.lit < st.cards && T.t > 1.2 * (T.lit + 1)) { T.lamps[T.lit] = 'lit'; T.lit++; if (T.lit >= st.cards) fireIn = 0.6; }
      if (fireIn >= 0 && T.phase !== 'jumping') {
        fireIn -= dt;
        if (fireIn <= 0) { fireIn = -1; T.phase = 'jumping'; prompt.hidden = true; if (panel) panel.close(true), panel = null, el.classList.remove('has-panel'); words('Jumping'); startJump(st); }
      }
      // (the wormhole itself is stepped with everything else: api.update. Its far end, opened, moves the run on)
      // (the place ahead not made by the time the colours are all round: they go on, and it is opened as soon as it is)
      if (FIELD && T.phase === 'jumping' && T.inField && !drill && wh && wh.jump && wh.jump.shut) { if (drillErr) { abort(); return; } if (drillKit) openDrill(); }
      // (a rescue's planet: made as soon as its piece has come, while the jump out is worked out)
      if (PLANET && st.to !== 'home' && !site) { if (siteErr) { abort(); return; } if (siteMod) makeSite(); }
      // (the supply run's old station: the same)
      if (SUPPLY && st.to !== 'home' && !site) { if (siteErr) { abort(); return; } if (siteMod && flMod) makeOld(); }
      // (an exploring run's next place: made as soon as its piece has come, while the jump to it is worked out)
      if (EXPLORE && st.to !== 'home' && T.legMade !== st.id) { if (siteErr) { abort(); return; } if (siteMod && flMod) makeLeg(st); }
    },
    // at the rocks: the crew member's own drilling (signed for the drill: runDrill), or the crew's (runCrew)
    work(dt, st) {
      // (the drill operator on their feet: the drilling waits for them; seated, the eye glides out to the drill's view)
      if (iDrill && waitSeat(true, 'backDrill')) return;
      if (iDrill && T.phase === 'seated') { T.phase = ''; if (ff) ff.out(GLIDE.out); }
      if (iDrill) { runDrill(dt, st); return; }
      runCrew(dt, st);
    },
    // home: flown in through the bay door and set down on its pad, by hand or on autopilot (src/flying.js); down, the
    // haul is aboard and the share is worked out
    // (down on the hangar's floor the seat's prompt comes up, Get up, and nothing ends until it is pressed: the pilot
    // may lift off again and set it down better. Got up: the ship stands where it was set down (the flying told the
    // crane and the cabin as it came down), the haul is aboard it there, and the share is worked out)
    land(dt, st) {
      if (!T.phase) { T.phase = 'fly'; T.landed = false; T.gotUp = false; T.sealT = 0; if (!fl) { console.error('trip: nothing to fly home in'); abort(); return; } }
      // (a ship that docks, docked at home: the bridge takes it again, the dock's job's own docking; off it again, let go)
      if (SHIP.dock && ctx.dock && T.phase === 'fly') { T.sealT = fl.S.landed ? T.sealT + dt : 0; ctx.dock.seal(Math.min(1, T.sealT / DOCK_SECS)); }
      // (just flying, the autopilot flying as it came clear: its way is planned again, now home: its switch off and on,
      // the flying's own; with the pilot on their feet it waits until they sit down)
      if (FREE && T.replan && T.phase === 'fly') { if (!fl.auto || fl.S.landed) T.replan = false; else if (!T.afoot) { T.replan = false; fl.press('autopilot'); fl.press('autopilot'); } }
      // (on their feet aboard as it comes down: they are up already, and the flight ends as it is down)
      if (T.phase === 'fly' && (T.gotUp || T.afoot) && fl.S.landed) {
        T.stood = !!keeper.standing;
        fl.close(); fl = null; api.fly = null;
        // (just flying: nothing came home with it and nothing is paid; the ship stands where it was set down)
        if (FREE) { keeper.back(); if (SHIP.dock && ctx.dock) ctx.dock.seal(1); words(''); next(); return; }
        // (the hangar's canisters are the ones that came home: how full each is; the payout is their plain sum. A rescue:
        // so much for each person brought home)
        T.n = keeper.arrive({ flown: true, fills: T.cans ? T.cans.map((c) => c.t) : null });
        if (SHIP.dock && ctx.dock) ctx.dock.seal(1);
        T.payout = land(crew, { n: T.n, store: T.store, people: T.rescued || 0, places: plan ? plan.places : 0, find: plan ? plan.scenario : null, pallets: ctx.pallets || 0 }); save(crew);
        if (drillKit) { drillKit.ship.dispose(); drillKit = null; }
        // (the station's news: a haul, or the rescue (its people talk of it, and the speakers say so: src/announce.js))
        // (an exploring run: what it found kept with the crew member, and the station's news of it: src/exploreplan.js findNews)
        if (EXPLORE) { try { keepFind(crew, plan); save(crew); const N = findNews(plan); if (N && own && N.text) N.text = N.text.replace(/Captain Vega's crew has/, `${name}'s Explorer has`); if (N) news.add(N);
          // (the old station found: where its supply run begins, said once over the speakers: src/missions.js 'supply')
          if (plan && plan.scenario === 'distress') news.add({ kind: 'call', ship: 'Hauler', text: `A word from Cargo. Gus at the shipping desk is getting supplies together for Tangent Station. ${HAULER_CAPTAIN.name} of the Hauler needs a crew.` }); } catch (e) { console.error(e); } }
        else if (PLANET) rescuedHome();
        // (the supply run that saved the old station: the station's news of it, a text line over the speakers)
        else if (SUPPLY) { try { if (T.payout && T.payout.first) news.add({ kind: 'supply', ship: SHIP.name, text: 'News from the Hauler. Its supplies have reached Tangent Station. Tangent Station has power again.' }); } catch (e) { /* no news */ } }
        else try { news.add({ kind: 'haul', ship: 'Miner', ore: T.payout.lots.length > 1 ? 'mixed ore' : T.payout.lots[0].metal, tons: Number.isInteger(T.payout.tonnes) ? ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'][T.payout.tonnes] || String(T.payout.tonnes) : inEighths(T.payout.lots) ? eighthsText(T.payout.tonnes) : String(T.payout.tonnes) }); } catch (e) { /* no news */ }
        words('Home'); say(iPilot ? 'landed' : 'landedCrew');
        next();
      }
    },
    // AT THE PLANET, A RESCUE (src/rescue.js): the captain's own crew sets the Medic down beside the wreck, opens the
    // pods and brings everyone aboard, then lifts it clear for the jump home; watched from the seat or from behind (V),
    // or skipped (K). The rescued are counted aboard as they come.
    rescue(dt, st) {
      // (the pilot on their feet as it begins, the core tuned on arrival: the sensors' card and the flying down wait for
      // them in their seat, the ship holding where it is)
      if (iPilot && waitSeat(true, 'backFind')) return;
      if (!T.phase) {
        if (!site || site.failed) { console.error('trip: the planet never came'); abort(); return; }
        // (still being made: a moment more where the ship is, as at the rocks)
        if (!site.fl) return;
        T.phase = 'crew'; T.rescued = 0; site.go(); countEl.hidden = false; countEl.querySelector('em').textContent = '';
        say(iPilot ? 'find' : 'down');
      }
      const c = site.count; T.rescued = c.aboard;
      countEl.querySelector('b').textContent = `${c.aboard} of ${c.of}`;
      if (site.words) words(site.words);
      // (the pilot's sensors' card: up, the trip's words and bubbles to its side; put away unanswered, its prompt)
      const sens = site.sensors; el.classList.toggle('has-panel', sens.up); findEl.hidden = !(site.phase === 'find' && !sens.up && !sens.found);
      if (iPilot && sens.found && !T.saidFound) { T.saidFound = true; say('found'); }
      el.classList.toggle('has-radar', iPilot && sens.found && !site.down);
      // (down, and the ground walkable: the pods are theirs, or her paramedic's; the places the rescued take kept for them)
      // (on a world with no air the Medic's airlock is the way out and in, not its ramp: the captain says so)
      const lockWay = site.medic ? site.medic.air === false : false;
      if (site.ground && !T.saidSite) { T.saidSite = true; say(iMedic ? (lockWay ? 'sitePodLock' : 'sitePod') : 'site'); }
      if (site.phase === 'wait' && !T.saidBack) { T.saidBack = true; say(lockWay ? 'backAboardLock' : 'backAboard'); }
      el.classList.toggle('has-pod', !!(T.ground && site.lockOffered));
      if (site.phase === 'up') {
        // (who came aboard, and from what kind of planet: for the ward and the news at home)
        T.who = site.who; T.kind = (site.state() || {}).kind || null;
        countEl.querySelector('em').textContent = c.of ? 'Everyone from the pods' : ''; words(''); findEl.hidden = true; el.classList.remove('has-pod', 'has-radar'); say(iPilot ? 'aboard' : 'aboardCrew'); next();
      }
    },
    // THE CORE'S TUNING, out at the rocks (the top of this file; src/tune.js): the ship says so, then the captain; the
    // seat's prompt, Get up; on their feet to the core and its cards; tuned, back to the cockpit and Sit down; then
    // the run goes on. The ship stays where it is.
    tune(dt, st) {
      if (!T.phase) {
        if (tuneErr) { abort(); return; }
        if (!tuneMod) return;      // (still on its way: a moment more in the seat)
        T.phase = 'call'; T.t = 0; el.classList.add('is-tune'); $('.pmt-chip b').textContent = FOOT[st.kind].chip;
        // (the count of canisters is put away until they are seated again: the seat's prompt comes up where it is)
        T.countUp = !countEl.hidden; countEl.hidden = true;
        // (tuned: the captain asks them back to their seat only if the next part is theirs; else they carry on as they like)
        const then = steps[T.i + 1], theirs = !!then && ((then.kind === 'jump' && then.mine) || (then.kind === 'work' && iDrill) || (then.kind === 'rescue' && iPilot));
        tn = tuneMod.startTune({ boarding, crew, save, usable: ctx.usable }, { mission: M, step: st, say: (key, more) => say(key === 'tuned' && !theirs ? 'tunedFree' : key, more), strip: words, about: st.kind === 'scan' ? scanAbout(st) : null,
          onPanel: (up) => { el.classList.toggle('has-panel', up); if (ctx.walk) ctx.walk(!up && T.afoot && !T.out); },
          // (tuned: the strip is the run's own again, and asks them back if the next part is theirs)
          onDone: () => { T.phase = 'back'; $('.pmt-chip b').textContent = RUN_NAME; words(theirs ? 'Back to your seat' : ''); el.classList.remove('is-tune'); } });
        api.tune = tn; T.log.push(st.kind === 'scan' ? 'the scan: ' + st.id : 'the core needs tuning: ' + st.at);
      }
      const busy = tn.update(dt, P(), T.afoot);
      // (the captain has told them: the seat lets them up; already on their feet, they go straight to the core)
      if (T.phase === 'call' && tn.told) T.phase = T.afoot ? 'afoot' : 'seat';
      // (tuned: the run goes on at once, with them on their feet; the next part asks them back to their seat if it is
      // theirs: needSeat)
      // (the scan done, at the survey table: what it found, next: RUN.scan)
      if (T.phase === 'back' && !busy) { if (tn) { tn.close(); tn = null; api.tune = null; } countEl.hidden = !T.countUp; if (st.kind === 'scan') { T.phase = 'reveal'; T.t = 0; } else next(); return; }
      if (T.phase === 'seat' && seatEl.dataset.as !== 'tune') {
        seatEl.dataset.as = 'tune'; seatEl.hidden = false;
        seatEl.querySelector('b').textContent = FOOT[st.kind].chip; seatEl.querySelector('small').textContent = st.kind === 'scan' ? `Go back to the survey table and scan ${scanWhat(st)}` : FOOT.tune.small;
        seatEl.querySelector('.pnj-go').innerHTML = 'Get up<kbd>E</kbd>';
      }
    },
  };
  // ── AN EXPLORING RUN'S SCAN, at each place (src/missions.js 'scan'; the plan: src/exploreplan.js). The crew member's,
  // signed as the sensor operator: on foot at the survey table, as the core's tuning (RUN.tune, src/tune.js), its
  // cards the surveyor's; else the captain's own sensor operator scans while they watch (SCAN.crew s, or K). Then what
  // it found: at a place on the way, the next lead (his line, and on to its jump); at the last, the finding, lit and
  // flown over to (or round), his lines (and the radio's, at the old station; and, the station's radio tower not
  // repaired, his word that with it they might hear more), then the jump home. A place with nothing to scan (the old
  // station, out in open space) has the finding alone.
  RUN.scan = function scan(dt, st) {
    const L = (plan && plan.legs[st.leg]) || { last: true };
    // (the place not shown yet: a moment more where the ship is)
    if (!T.phase && (!site || !site.fl)) { if (!site || site.failed) { console.error('trip: the place never came'); abort(); } return; }
    if (st.mine && st.cards && (!T.phase || FOOT_PHASES.has(T.phase))) { RUN.tune(dt, st); return; }
    if (!T.phase) {
      if (!st.cards) T.phase = 'reveal';
      else { T.phase = 'crewScan'; T.scanT = 0; words(`${sensorCap ? 'The captain' : sensorShort} scans ${scanWhat(st)}`); countEl.querySelector('small').textContent = 'The scan'; countEl.querySelector('em').textContent = ''; countEl.hidden = false; }
    }
    // (his sensor operator's scan, as it goes: how much of it is done, where the canisters' count is on a mining run)
    if (T.phase === 'crewScan') { T.scanT += dt; countEl.querySelector('b').textContent = `${Math.min(100, Math.floor(T.scanT / SCAN.crew * 100))}%`; if (T.scanT < SCAN.crew) return; T.phase = 'reveal'; words(''); countEl.hidden = true; }
    if (T.phase === 'reveal') {
      T.phase = L.last ? 'find' : 'lead'; T.t = 0; T.log.push('found: ' + (L.last ? plan && plan.find.what : 'the next lead'));
      // (at the old station its people speak first, on the radio, and then he answers)
      if (L.last) { site.reveal(); site.go(); queue('radio', { who: 'Radio', all: true }); queue('found', { all: true }); queue('tower'); }
      else queue('lead', { at: st.leg });
    }
    // (a lead: said, and on to the jump it points to at once)
    if (T.phase === 'lead') { next(); return; }
    if (T.phase === 'find') {
      if (site.words) words(site.words);
      // (PETS 6 A: held over what was found, on a world with air: set down there (its ground made ahead: a moment more
      // for it if it is not quite made yet); else, as before, home)
      if (site.held && !talking()) {
        if (site.canLand && site.land()) { T.phase = 'down'; T.log.push('set down'); return; }
        T.landWait = (T.landWait || 0) + dt;
        if (site.willLand && T.landWait < 12) return;
        words(''); queue(iPilot ? 'homeward' : 'homewardCrew'); next();
      }
    }
    // (down on the ground: on foot out there, as long as they like; lifted off (K) and up, home. A pet aboard as it
    // lifted is theirs from now on, kept with them)
    if (T.phase === 'down') {
      words(site.words || '');
      if (site.petCame && !T.petKept) { T.petKept = true; keepPet(site.petCame); }
      if (site.phase === 'up' && !talking()) { words(''); queue(iPilot ? 'homeward' : 'homewardCrew'); next(); }
    }
  };
  function keepPet(p) {
    if (!p.own && adopt(crew, p)) { save(crew); T.log.push('a pet found: ' + p.id); }
    if (ctx.onPet) try { ctx.onPet(p); } catch (e) { console.error(e); }
  }
  // ── AT THE OLD STATION, THE SUPPLY RUN (src/missions.js 'deliver'; src/oldstationsite.js): flown to its old bridge and
  // docked (the pilot's, by hand or the autopilot, from the seat; else the crew's pilot's, or skipped, K); docked, anyone on
  // their feet walks out across their bridge into the old station (on foot out at a far place, as on a rescue's planet:
  // enterGround), where its people thank them and its lights come back up, while the supplies come off (counted); done,
  // and the crew member aboard again, the Hauler lets go of their bridge and is flown clear (the pilot's again, from the
  // seat), and on to the jump home. The visit can be skipped (K) by anyone.
  RUN.deliver = function deliver(dt, st) {
    if (iPilot && (!T.phase || T.phase === 'wantSeat') && waitSeat(true, 'backDock')) return;
    if (!T.phase) {
      if (!site || site.failed) { console.error('trip: the old station never came'); abort(); return; }
      if (!site.fl) return;
      T.phase = 'in'; site.go(); say(iPilot ? 'dock' : 'dockCrew'); countEl.querySelector('em').textContent = '';
    }
    if (site.words) words(site.words);
    // (its people's words, in turn, each in a bubble of its own)
    for (const l of site.lines()) sayQ.push(l);
    if (T.phase === 'in' && site.phase === 'docked') { T.phase = 'there'; T.t = 0; say(ctx.again ? 'dockedAgain' : 'docked'); countEl.hidden = false; }
    if (T.phase === 'there') {
      const c = site.count; countEl.querySelector('b').textContent = `${c.aboard} of ${c.of}`; countEl.querySelector('em').textContent = site.lit && !ctx.again ? 'Its lights are back on' : '';
      // (everything there is done: back aboard; aboard (never having left, or back in the Hauler's rooms), it lets go)
      if (site.doneHere) {
        const inShip = !T.ground || site.footIn;
        if (!T.saidDone && !inShip) { T.saidDone = true; say('done'); }
        T.doneT = inShip ? (T.doneT || 0) + dt : 0;
        if (T.doneT > (T.hurry ? 0.2 : 2.5) && !talking()) { T.phase = 'leaving'; T.t = 0; T.hurry = false; countEl.hidden = true; site.leave(); say(iPilot ? 'away' : 'awayCrew'); }
      }
    }
    if (T.phase === 'leaving') {
      // (the pilot on their feet: the Hauler waits at their bridge for them)
      if (iPilot && T.afoot && site.phase === 'away' && !T.askedBack) { T.askedBack = true; words('The Hauler is yours to fly: back to your seat'); say('backAway'); }
      if (site.phase === 'up') { words(''); say(iPilot ? 'clear' : 'clearCrew'); next(); }
    }
  };
  // ── ON THEIR FEET ABOARD WHILE IT FLIES (the game's maker, 2026-11-19, in chat: "We already have walking on the ship.
  // In order to walk on it while it flies wouldn't we just need to add its position and rotation with the player?";
  // 2026-11-18: "The best case is that you can walk around the ship as it flies ... If you only sign up as an
  // engineer then you would basically be hanging out inside the ship the whole time ... If you are a driller or pilot
  // I think it's fine to have to press the "Get Up" button. It's no big deal"; "It would be best if the pilot or
  // driller could "Get Up" at any time, but if they are expected to do the next move then it will request them to get
  // back to the seat"). So:
  //   - ANYONE NOT AT THE CONTROLS JUST THEN MAY GET UP (upEl, E): a rider, and the pilot while the autopilot or the
  //     jump has the ship. Not the pilot flying by hand, nor the drill operator at the drill, nor anyone with the jump's
  //     cards up. Signed only as engineer they are on their feet from the start: the two chairs are the crew's.
  //   - WHO FLIES MEANWHILE: whoever flew it, the autopilot or the crew's pilot (the flying is put aside: src/flying.js
  //     `aside`); at the rocks, to the driller's marked rock, the autopilot (src/fieldfly.js `ride`).
  //   - THEIR NEXT MOVE (needSeat): the pilot's jump, the drill operator's drilling. The run waits there, the ship
  //     holding, the strip and the captain ask them back to their seat, and Sit down (E) in the cockpit carries on.
  //   - THE ONE MATRIX, NOW EVERY FRAME (aboard): they walk the ship's one cabin where it stands in its hangar, its
  //     walls as they know them; the eye and their own figure are drawn by the matrix from there to where the ship is
  //     now: flying about the station (the flying draws the hull and the cabin there already), in the wormhole, or out
  //     in the field (where the hull and the cabin are drawn in the drill's own ship's place, that ship put away).
  //   - V (and a button) LOOKS FROM OUTSIDE, from wherever they stand: a quick glide out to behind the ship, and back.
  //     Meanwhile they stand still. (At the rocks, from outside, the drill's own ship is drawn, its arms at work.)
  //   - THE CANOPY: from inside the rooms it is the cabin's own smoked glass, wherever they stand (the drill's ship,
  //     with its glass dark from outside, is never drawn round them).
  const seatOf = () => (iPilot ? 'pilot' : iDrill ? 'drill' : null);      // (whose seat in the cockpit is theirs: none signed only as engineer)
  const startAfoot = !seatOf();
  // (the next part is theirs and wants them seated: its words, or null)
  function needSeat() {
    const st = steps[T.i]; if (!st || T.done) return null;
    if (st.kind === 'jump' && st.mine && T.phase !== 'jumping' && fireIn < 0) return 'The jump is yours: back to your seat';
    if (st.kind === 'work' && iDrill && (!T.phase || T.phase === 'wantSeat')) return 'The drill is yours: back to your seat';
    // (a rescue: finding the wreck and flying down to it is the pilot's: from the seat)
    if (st.kind === 'rescue' && iPilot && (!T.phase || T.phase === 'wantSeat')) return 'The wreck is yours to find: back to your seat';
    // (the supply run: docking at the old station's bridge, and flying clear of it again, are the pilot's: from the seat)
    if (st.kind === 'deliver' && iPilot && (!T.phase || T.phase === 'wantSeat')) return 'The docking is yours: back to your seat';
    if (st.kind === 'deliver' && iPilot && T.phase === 'leaving') return 'The Hauler is yours to fly: back to your seat';
    return null;
  }
  // (at the controls just now: flying by hand, at the drill, with the jump's cards, or the core's card, up)
  function atControls() {
    const st = steps[T.i]; if (!st || T.done || !T.sat || T.afoot) return true;
    if (panel || (tn && tn.busy) || (st.kind === 'jump' && st.mine && T.phase === 'cards')) return true;
    // (on foot at the core or the survey table, or asked to go there: the seat's own prompt has Get up meanwhile)
    if (onFoot(st)) return true;
    // (just flying, the ship still down where it started or set down again: Get up (E), and the flight is over)
    if (FREE && st.kind === 'leave' && fl && fl.on && fl.S.landed && T.phase === 'fly') return false;
    if (st.kind === 'land' && fl && fl.S.landed) return true;      // (down: the flying's own Get up ends the flight)
    if (site && site.fl) return site.atControls;      // (at the planet: the sensors' card up, or flying down by hand)
    if (ff) return ff.mode === 'hand' || ff.mode === 'drill' || (drill && drill.gliding);
    if (fl && fl.on) return iPilot && !fl.auto && !fl.locked;
    return false;
  }
  const canUp = () => !T.done && T.sat && !T.afoot && !atControls();
  // THE SEAT'S PROMPT, pressed: up out of the seat, or down into it again
  function seatGo() {
    if (seatEl.hidden || T.done) return;
    const as = seatEl.dataset.as;
    if (as === 'tune') getUp(true); else if (as === 'down') sitDown(); else if (as === 'rest' && T.near) rest(T.near); else if (as === 'rise') rise();
  }
  // ANY OTHER SEAT OR BED ABOARD (the game's maker: "it would be great if the seats and beds on the ships could be used
  // by the npcs or the player"; src/aboard.js): a free one within reach, Sit down or Lie down (E), and Get up again.
  // Meanwhile they stay there, seen from behind as they walk; the run goes on round them (their next move still asks
  // them back to their own seat). Lying, they are laid on their back along the bed, not seen climbing in.
  const _rp = new THREE.Matrix4(), _rv = new THREE.Vector3();
  function rest(p) {
    if (!T.afoot || T.rest || !crewA || !P()) return;
    T.rest = p; T.restFrom = P().pos.clone(); T.restHeading = P().heading || 0; crewA.take(p, 'player'); seatEl.dataset.as = '';
    if (ctx.walk) ctx.walk(false);
    const at = _rv.set(p.x, p.y + (p.kind === 'sit' ? p.up || 0 : 0), p.z).applyMatrix4(S.M), f = new THREE.Vector3(Math.sin(p.heading), 0, Math.cos(p.heading)).transformDirection(S.M);
    ctx.put(p.kind === 'lie' ? new THREE.Vector3().set(p.stand[0], S.space.deck, p.stand[1]).applyMatrix4(S.M) : at.clone(), Math.atan2(f.x, f.z));
    T.log.push((p.kind === 'lie' ? 'lies down: ' : 'sits down: ') + p.id);
  }
  function rise() {
    if (!T.rest) return;
    const p = T.rest; T.rest = null; seatEl.dataset.as = ''; if (crewA) crewA.free('player');
    const at = new THREE.Vector3(p.stand[0], S.space.deck, p.stand[1]).applyMatrix4(S.M), s2 = walls.snap(at.x, at.y + 0.4, at.z, 0.8);
    ctx.put(s2 ? new THREE.Vector3(s2.x, s2.y, s2.z) : T.restFrom, T.restHeading);
    if (ctx.walk) ctx.walk(!T.out);
    T.log.push('gets up from ' + p.id);
  }
  // ON THEIR FEET in the cockpit, where they stood as they sat down, turned to the cabin behind the seats. Their walking
  // is their own from here (ctx.walk), in the ship's cabin where it stands.
  const _X = new THREE.Matrix4(), _Xq = new THREE.Quaternion(), _m = new THREE.Matrix4(), _o = new THREE.Vector3(), _oq = new THREE.Quaternion(), _oe = new THREE.Vector3(), _ol = new THREE.Vector3(), _ou = new THREE.Vector3(), _om = new THREE.Matrix4();
  function getUp(tune = false) {
    if (T.afoot || (!tune && !canUp()) || (tune && T.phase !== 'seat')) return;
    T.afoot = true; T.out = false; T.outK = 0; seatEl.hidden = true; seatEl.dataset.as = ''; if (tune) T.phase = 'afoot';
    if (stand && P()) { const v = new THREE.Vector3(0, 0, -1).transformDirection(S.M); ctx.put(stand, Math.atan2(v.x, v.z)); }
    goAfoot();
    T.log.push('got up');
  }
  function goAfoot() {
    // (whoever flies, flies on: nothing of the flying is theirs meanwhile)
    if (fl) fl.aside(true); if (ff) ff.fl.aside(true); if (site && site.fl) site.fl.aside(true);
    W.camera.up.set(0, 1, 0); el.classList.add('is-afoot');
    // (the captain's words have their ordinary place while they walk: the drill's own boxes are not on the screen)
    el.classList.remove('is-drill');
    if (ctx.walk) ctx.walk(true);
  }
  // ── ON FOOT OUT ON A PLANET (a rescue, the Medic down beside the wreck: src/rescue.js `ground`): the rooms they walk
  // are no longer the ship's as it is parked in its hangar, drawn where it is (the one matrix), but the Medic set down out
  // there, its ramp down onto the planet's ground: the very same rooms, built where it stands (src/planet/medicdown.js),
  // with the ground, the wreck, the pods and the rocks walkable round it (src/planet/onfoot.js). Their own figure, in
  // their own look, walks there with the game's own walking and camera (the keys, the thumb stick; their input, its
  // look and zoom taken here before the station's own camera can). Meanwhile their body in the ship as it is parked
  // stands where they last stood in it, unseen. Into it the moment the ship is down with them on their feet aboard, or
  // they get up; out of it into the rooms as parked as they sit down in their seat, or as the ramp comes up to leave.
  // (where they are, as if aboard the ship as it is parked in its hangar: what boarding, the crew aboard and the seats ask)
  const stationPos = () => (T.ground && site && site.foot ? site.toStation(site.foot.pos.clone()) : P() ? P().pos : null);
  // (a heading turned by the one matrix's turn: from the ship as parked to where it is, or back)
  const turnBy = (h, back) => { const M = site.matrix, a = Math.atan2(M.elements[8], M.elements[10]) - Math.atan2(S.M.elements[8], S.M.elements[10]); return h + (back ? -a : a); };
  function enterGround() {
    if (!site || !site.ground || T.ground || !P()) return;
    T.ground = true; T.out = false; T.outK = 0;
    fromField();
    site.putFoot(site.toPlanet(P().pos.clone()), turnBy(P().heading || 0, false));
    el.classList.add('is-afoot'); if (ctx.walk) ctx.walk(!T.lockUp);
    T.log.push('on foot out on the planet');
  }
  function leaveGround(sit = false) {
    if (!T.ground) return;
    T.ground = false;
    if (site && site.foot) {
      if (!sit) { const f = site.foot; ctx.put(site.toStation(f.pos.clone()), turnBy(f.heading || 0, true)); }
      site.hideFoot();
    }
    T.log.push('back in the rooms as the ship is parked');
  }
  // THE PLACES THE RESCUED TAKE, kept for them from the crew aboard (src/aboard.js take), from the moment the planet is
  // made (how many pods it has) until the Medic is down: each as it is free. One of the crew resting in one (a bunk they
  // lie on) gets up a moment later of their own accord and goes elsewhere, while the Medic is still in the air; one
  // still in it when the rescued come is passed over (busy), the rescued taking the next in the order. (Bumped out of
  // them at once as the Medic came down, two of the crew set off for the same narrow door the crew member was walking
  // through, with nowhere to turn back to: they stood in it for good)
  function reserve() {
    if (!crewA || !site || !site.ready || !S.bpData) return;
    const n = site.count.of; if (!n) return;
    T.restOrder = T.restOrder || restOrder(S.bpData, S.space.deck, crewA.places);
    T.restOrder.slice(0, n).forEach((c, k) => {
      const p = crewA.places.find((q) => q.id === c.place.id); if (!p) return;
      const u = crewA.user(p);
      if (u) { const w = !String(u).startsWith('rescued') && crewA.list.find((x) => x.id === u); if (w && w.place === p && Number.isFinite(w.stay) && !site.down) w.stay = Math.min(w.stay, w.t + 3); return; }
      if (crewA.list.some((w) => w.target === p && w.doing === 'walk')) return;
      crewA.take(p, 'rescued-' + k);
    });
  }
  const crewBusy = (id) => { if (!crewA) return false; const p = crewA.places.find((q) => q.id === id), u = p && crewA.user(p); return !!u && !String(u).startsWith('rescued'); };
  // (the crew aboard as people on foot out there: where each stands, in the world as it is out there)
  const crewOut = () => (crewA && site ? crewA.list.filter((W) => !W.out).map((W) => ({ pos: site.toPlanet(W.posW.clone()), walking: W.doing === 'walk', hidden: false, away: false })) : []);
  // V: out to behind the ship and back, with a quick glide (aboard() draws it)
  function outside(v) {
    if (!T.afoot || T.done || v === T.out) return;
    T.out = v; if (ctx.walk) ctx.walk(!v && !(tn && tn.busy) && !T.rest); T.log.push(v ? 'looks from outside' : 'looks from inside again');
  }
  // WHERE THE SHIP IS NOW, its kit frame in the world: out in the field, flying about the station, or where it stands
  // (out in the field it is where the drill's view has it: the flying is told only when it is flown)
  const _sw = new THREE.Matrix4();
  // THE SHIP'S ENGINE HEARD FROM ITS ENGINEERING ROOM (SOUNDS 2; src/engines.js from): its drive in the ship's own frame
  // (its blueprint: src/sounds.js engineSpot), once; each frame where the ship is drawn now (shipNow)
  let engLocal = null; const _eng = new THREE.Vector3();
  function engineFrom() {
    if (engLocal === null && S && S.bpData && S.space) { const e = engineSpot(S.bpData, S.space.deck); engLocal = e ? new THREE.Vector3(...e) : false; }
    if (engLocal) engines.from(_eng.copy(engLocal).applyMatrix4(shipNow()));
  }
  const shipNow = () => (ff && drill ? _sw.multiplyMatrices(drill.at, drill.ship.M) : ff ? ff.matrix : site && site.fl ? site.matrix : fl && fl.on ? fl.matrix : S.M);
  const OUT = { secs: 0.7, swap: 0.4 };      // (the glide out and back, s; how far out the drill's own ship is drawn in place of the rooms)
  // ABOARD, each frame after the game's own walking and camera have had their say (the top of this part)
  function drawAboard(dt) {
    const cam = W.camera, root = P() && P().c.root, Mn = shipNow();
    T.outK = Math.max(0, Math.min(1, T.outK + (T.out ? 1 : -1) * dt / OUT.secs));
    const k = T.outK * T.outK * (3 - 2 * T.outK);
    // (out in the field: the hull and the cabin drawn where the drill's own ship is, that ship put away; seen from
    // outside, the drill's own ship again, its arms at work)
    if (ff) {
      const rooms = k < OUT.swap;
      if (rooms) { _m.multiplyMatrices(Mn, _m.copy(S.M0).invert()); keeper.fly(_m); boarding.fly(M.ship, _m); W.alone = [S.zone.id]; if (drill) drill.aboard = true; }
      else if (T.afield) { keeper.fly(null); boarding.fly(M.ship, null); W.alone = []; if (drill) drill.aboard = false; }
      T.afield = rooms;
    }
    _X.multiplyMatrices(Mn, _m.copy(S.M).invert()); _Xq.setFromRotationMatrix(_X);
    cam.position.applyMatrix4(_X); cam.quaternion.premultiply(_Xq);
    if (k > 0) {
      // (behind the ship, as the flying's own view from behind has it)
      const b = SHIP.behind; _oe.set(b.look[0], b.up, -b.back).applyMatrix4(Mn); _ol.set(...b.look).applyMatrix4(Mn); _ou.set(0, 1, 0).transformDirection(Mn);
      _om.lookAt(_oe, _ol, _ou); _oq.setFromRotationMatrix(_om);
      cam.position.lerp(_oe, k); cam.quaternion.slerp(_oq, k);
    }
    if (cam.near !== AFIELD.near || cam.far !== AFIELD.far) { cam.near = AFIELD.near; cam.far = AFIELD.far; cam.updateProjectionMatrix(); }
    cam.updateMatrixWorld(true);
    // (their own figure; lying on a bed, laid along it: src/aboard.js poseOf, the ship's own frame)
    if (root && T.rest && T.rest.kind === 'lie' && crewA) { root.matrixAutoUpdate = false; root.matrix.multiplyMatrices(Mn, crewA.poseOf(T.rest, _rp)); root.matrixWorldNeedsUpdate = true; }
    else if (root) { root.matrixAutoUpdate = false; root.updateMatrix(); root.matrix.premultiply(_X); root.matrixWorldNeedsUpdate = true; }
    if (drill) drill.aim(cam, 0);      // (what the field draws by the eye: the size of its ore's glow)
  }
  function fromField() {
    if (T.afield) { T.afield = false; keeper.fly(null); boarding.fly(M.ship, null); W.alone = []; if (drill) drill.aboard = false; }
    if (drill && drillOn && iDrill) el.classList.add('is-drill');
    const root = P() && P().c.root; if (root) { root.matrixAutoUpdate = true; root.updateMatrix(); root.matrixWorldNeedsUpdate = true; }
  }
  // IN THE SEAT AGAIN: the view from it as it was, and the run goes on (a part that waited for them, from there)
  function sitDown() {
    if (!T.afoot || T.done) return;
    leaveGround(true);
    T.afoot = false; T.out = false; T.outK = 0; seatEl.hidden = true; seatEl.dataset.as = ''; el.classList.remove('is-afoot');
    if (ctx.walk) ctx.walk(false);
    fromField();
    if (fl) fl.aside(false); if (ff) ff.fl.aside(false); if (site && site.fl) site.fl.aside(false);
    camFresh = true;
    T.log.push('sat down');
    // (their body put back in the seat brings the game's own camera to it, in the hangar's own place: the eye is kept
    // where it was drawn, aboard, so whatever sets off from it next (the glide out to the drill) sets off from there)
    const cp = W.camera.position.clone(), cq = W.camera.quaternion.clone();
    if (stand && P()) ctx.put(stand, P().heading || 0);
    W.camera.position.copy(cp); W.camera.quaternion.copy(cq); W.camera.updateMatrixWorld(true);
  }
  // THEIR NEXT MOVE, with them on their feet: the part waits, the strip and the captain ask them back (needSeat)
  function waitSeat(theirs, line) {
    if (!theirs) return false;
    if (T.afoot && (!T.phase || T.phase === 'wantSeat')) {
      if (T.phase !== 'wantSeat') { const w = needSeat() || 'Back to your seat'; T.phase = 'wantSeat'; T.t = 0; words(w); say(line); T.log.push('waits for them: ' + steps[T.i].id); }
      return true;
    }
    if (T.phase === 'wantSeat') T.phase = steps[T.i].kind === 'work' ? 'seated' : '';
    return false;
  }
  // the seat's prompt while they are on their feet: Sit down, in the cockpit, with a seat of their own (the tuning's
  // own prompt has it while the core is being seen to)
  function paintSeat() {
    if (T.done || (onFoot(steps[T.i]) && T.phase === 'seat')) return;
    // (at the core with its prompt up, its prompt alone: the Medic has a stool within reach of its core)
    const me = stationPos(), inCockpit = T.afoot && !!me && boarding.where(me) === M.ship + '/cockpit', free = !(tn && (tn.busy || (tn.prompting && !T.rest))) && !T.out;
    // (their own seat in the cockpit; else any free seat or bed within reach; resting, getting up again)
    const near = T.afoot && !T.ground && free && !T.rest && crewA && P() && !(seatOf() && inCockpit) ? crewA.near(P().pos) : null;
    const want = T.rest ? (free ? 'rise' : '') : T.afoot && free && seatOf() && inCockpit ? 'down' : near ? 'rest' : '';
    if (want !== seatEl.dataset.as || (want === 'rest' && near !== T.near)) {
      seatEl.dataset.as = want; seatEl.hidden = !want; T.near = near;
      const ask = needSeat(), name = (p) => String(p.name || '').split(/[,(]/)[0].trim().replace(/^Bunks?\b.*$/i, 'Bunk');
      if (want === 'down') { seatEl.querySelector('b').textContent = iPilot ? 'Pilot\'s seat' : 'Your seat'; seatEl.querySelector('small').textContent = ask ? ask.replace(/: back to your seat$/, '') : 'Sit down'; seatEl.querySelector('.pnj-go').innerHTML = 'Sit down<kbd>E</kbd>'; }
      else if (want === 'rest') { seatEl.querySelector('b').textContent = name(near); seatEl.querySelector('small').textContent = near.kind === 'lie' ? 'Lie down for a while' : 'Sit down for a while'; seatEl.querySelector('.pnj-go').innerHTML = (near.kind === 'lie' ? 'Lie down' : 'Sit down') + '<kbd>E</kbd>'; }
      else if (want === 'rise') { seatEl.querySelector('b').textContent = name(T.rest); seatEl.querySelector('small').textContent = ask ? ask.replace(/: back to your seat$/, '') : T.rest.kind === 'lie' ? 'Lying down' : 'Sitting down'; seatEl.querySelector('.pnj-go').innerHTML = 'Get up<kbd>E</kbd>'; }
    }
    upEl.hidden = !canUp(); el.classList.toggle('has-seat', !seatEl.hidden);
    viewEl.hidden = !T.afoot || T.ground || !!(tn && tn.busy);
    const vw = T.out ? 'Inside' : 'Outside'; if (viewEl._w !== vw) { viewEl._w = vw; viewEl.innerHTML = `${vw} <kbd>V</kbd>`; }
  }
  // THE JUMP ITSELF: the wormhole (src/wormhole.js). The tear opens in front of the ship where it is; when the colours
  // are all round the place is changed, unseen; they go on until the place ahead is made; then the far end opens on it.
  function startJump(st) {
    const toField = st.to !== 'home';
    countEl.hidden = true;
    wh.begin({
      onShut() { T.inField = toField; if (toField) (EXPLORE ? arriveLeg() : PLANET || SUPPLY ? arrivePlanet() : arriveField()); else arriveHome(); },
      // (out to the rocks: the field and its ship have to be there; to a planet, the planet made)
      // (an exploring run's: the next place, being made; once the colours are all round it is the place: arriveLeg)
      ready: () => !toField || (EXPLORE ? !!siteErr || (!!(nextSite || site) && ((nextSite || site).ready || (nextSite || site).failed)) : PLANET || SUPPLY ? !!siteErr || (!!site && (site.ready || site.failed)) : !!drill || !!drillErr),
      onOpen() {
        // (at the rocks his word that the drill is theirs is only for a crew member who signed for the drill)
        // (an exploring run: what is there, said as each place's own line; the last place's own)
        if (EXPLORE && toField) { const L = plan && plan.legs[st.leg]; queue(L && L.last ? 'there' : 'arrive', { at: st.leg }); }
        else say(toField ? (SUPPLY && ctx.again ? 'thereAgain' : st.mine || !iDrill ? 'there' : 'crewJump') : iPilot ? 'home' : 'homeCrew');
        // (home: the flying at the station is the pilot's again as the far end opens on the station)
        if (!toField && fl) fl.lock(false);
      },
      onDone() {
        // (at the rocks, signed for the drill: now the eye glides out of the seat to the drill's view; with the core
        // to tune first, on arrival, it stays in the seat until that is done: sitDown)
        const then = steps[T.i + 1];
        if (toField && ff && iDrill && !T.afoot && !(then && then.kind === 'tune')) ff.out(GLIDE.out);
        next();
      },
    });
  }
  // ARRIVING at the rocks (the colours all round): the station is put away from here on
  function arriveField() {
    T.view = fl ? fl.view : 'cockpit';
    if (fl) { fl.away(); fl.view = 'cockpit'; }
    space(true); camFresh = true;
    // (whatever the jobs: the drill's own Miner in the field, and the flying kept, flying it; the far end opens on the
    // field from the seat or from behind, as the view was)
    if (drillKit && !drillErr) openDrill();
  }
  // ARRIVING above a rescue's planet (the colours all round): the station put away, the planet shown, the ship above it
  // (src/rescue.js), seen from the seat or from behind as the view was
  function makeSite() {
    site = siteMod.makeSite({ W, boarding, keeper, ship: S, cfg: SHIP, lib: ctx.lib || null, startFlying: flMod.startFlying, usable: ctx.usable || null },
      { seed: ctx.seed, pilot: iPilot, medic: iMedic, locksFor: own && iMedic ? rockCards : null, flier: iPilot ? 'The autopilot' : flierShort, medicName: medicShort, settings: flyingOf(crew), onSettings: (set) => { setFlying(crew, set); save(crew); }, dash, run: dashRun,
        // (the crew member: their levels on the sensors' card and the locks, and their own look on foot out there)
        crew, save: () => save(crew), recipe: ctx.lib && crew.look ? recipeOf(crew.look, ctx.lib) : null,
        // (a pod's lock up: their walking rests meanwhile)
        onLock: (up) => { T.lockUp = up; el.classList.toggle('has-lock', up); if (ctx.walk) ctx.walk(!up && T.ground); },
        // (the crew aboard on their feet, for the rescued and her paramedic to walk round: one sitting or lying is in
        // their seat or bed, beside the way, and is walked up to (the crew room's stools are 0.5 m apart: her paramedic,
        // sent back to the stool beside the captain's, stood off it for good, the Medic never lifting)
        busy: crewBusy, crewAt: () => (crewA && site ? crewA.list.filter((w) => !w.out && (w.doing === 'walk' || w.doing === 'stand')).map((w) => { const v = site.toPlanet(w.posW.clone()); return { x: v.x, y: v.y, z: v.z, walking: w.doing === 'walk' }; }) : []), paramedic: lendMedic, medicRecipe: () => { const w = crewA ? crewA.list.find((x) => x.jobs.includes('medic')) : null; return w && w.c ? w.c.recipe : null; },
        walking: () => !!T.ground, outside: () => !!T.ground && !!site && !site.footIn,
        // (anyone on foot in the rooms as the ship is parked, where they are there: the crew aboard walking, the crew member
        // not out on the planet)
        eyes: () => [...(crewA ? crewA.list.filter((w) => w.doing === 'walk').map((w) => w.posW) : []), ...(T.afoot && !T.ground && P() ? [P().pos] : [])] });
    api.site = site;
  }
  // HER PARAMEDIC, the pods left to the captain's crew: whoever of the crew aboard has that job (her paramedic, or the
  // captain herself when her pilot came along instead: src/missions.js aboardOf) is lent to the planet's part, which walks
  // them down the ramp to the pods and back (src/aboard.js lend, src/rescued.js paramedic): where they stand and the way
  // they face out there, the seat kept for them, and aboard again
  function lendMedic() {
    const w = crewA && site ? crewA.list.find((x) => x.jobs.includes('medic')) : null, L = w ? crewA.lend(w.id) : null; if (!L) return null;
    const Mn = site.matrix, lit = cabinLit && cabinLit.find((q) => q.c === L.c);
    return { c: L.c, name: w.name, pos: L.pos.clone().applyMatrix4(Mn), heading: L.heading + Math.atan2(Mn.elements[8], Mn.elements[10]), home: L.home, light: lit ? lit.L : null, back: () => { if (crewA) crewA.back(w.id); } };
  }
  // THE PEOPLE ABOARD, LIT AS THE CABIN IS while the planet's sun is out there (src/planet/inside.js): the crew aboard and
  // the crew member's own figure, from the planet shown until the colours of the jump home are all round. (Lit by the
  // scene's lights as they are, the planet's sun lit them through the hull. One of them out on the ground, her
  // paramedic, is lit by it out there: src/rescued.js)
  let cabinLit = null;
  function lightAboard(on) {
    if (on && !cabinLit) cabinLit = [...(crewA ? crewA.list.map((w) => w.c) : []), ...(P() ? [P().c] : [])].map((c) => ({ c, L: peopleLight(c, (S.cabin && S.cabin.env) || null) }));
    if (cabinLit) for (const q of cabinLit) q.L.set(on ? 1 : 0);
    // (home: in the station's own light again, the room's picture of itself their shine as it was)
    if (!on && cabinLit) { for (const w of crewA ? crewA.list : []) if (S.cabin && S.cabin.env) shine(w.c, S.cabin.env); const b = P(); if (b) { b.zone = null; shine(b.c, W.envAt(b.pos)); } }
  }
  // THE RESCUED ABOARD FOR THE FLIGHT HOME (the game's maker's rescued "take a bed or seat aboard": they stay in it): as
  // the jump home's colours are all round and the planet is put away, the rescued are kept (src/rescue.js ride), the same
  // figures where they settled, lit as the crew aboard are, their places kept from the crew; each frame their moves and
  // the one matrix that draws them where the ship is. Home, they are the ward's (rescuedHome)
  function keepRiders() {
    riders = site && site.ride ? site.ride(W.scene) : null; api.riders = riders;
    if (!riders) return;
    for (const R of riders.list) {
      if (S.cabin && S.cabin.env) shine(R.c, S.cabin.env);
      const p = crewA && R.place ? crewA.places.find((q) => q.id === R.place.place.id) : null;
      if (p && !crewA.user(p)) crewA.take(p, 'rescued-in-' + R.i);
    }
  }
  // THE OLD STATION, the supply run's far place (src/oldstationsite.js): made unseen as the jump out is worked out
  function makeOld() {
    site = siteMod.makeSite({ W, boarding, keeper, ship: S, cfg: SHIP, lib: ctx.lib || null, startFlying: flMod.startFlying, people: ctx.people || (() => null), dock: ctx.dock },
      { pilot: iPilot, flier: iPilot ? 'The autopilot' : flierShort, settings: flyingOf(crew), onSettings: (set) => { setFlying(crew, set); save(crew); }, dash, run: dashRun,
        crew, recipe: ctx.lib && crew.look ? recipeOf(crew.look, ctx.lib) : null, pallets: ctx.pallets || 3, again: !!ctx.again, name });
    api.site = site;
  }
  function arrivePlanet() {
    T.view = fl ? fl.view : 'cockpit';
    if (fl) { fl.away(); fl.view = 'cockpit'; }
    space(true); camFresh = true;
    // (the planet not made yet by the time the colours are all round: they go on, and it is shown as soon as it is: the
    // jump's runner, below)
    openPlanet();
  }
  function openPlanet() {
    if (!site || site.fl || !site.ready) return;
    if (!site.open(T.view || 'cockpit')) { console.error('trip: the planet could not be shown'); abort(); return; }
    if (PLANET) lightAboard(true);
  }
  function endSite() { if (site) { site.close(); site = null; api.site = null; } }
  // HOME FROM A RESCUE: the rescued to the station's ward (src/people.js THE WARD: down the Medic's ramp one after
  // another and to their beds, or home with no bed free; kept in the crew member's save while they are in bed), and the
  // station's news (its people talk of it; the speakers say so: the recorded line, then how many came home, from where,
  // and how many are resting in the ward: src/announce.js)
  function rescuedHome() {
    const n = T.payout ? T.payout.people : T.rescued || 0;
    // (everyone counted aboard; who each was, as the pods had them (an older save's run with none: looks of the pods' own)
    const who = Array.from({ length: n }, (_, i) => (T.who && T.who[i]) || { look: null, position: null });
    let resting = 0;
    try {
      const pp = ctx.people ? ctx.people() : null;
      if (pp && pp.ward && n > 0) {
        // (the very people aboard: posed where the ship now stands, on the station's own walls; each gets up in their
        // turn and walks down the ramp nearest the ward (once it is down), round the crew still aboard: the ward's from
        // here on, src/people.js THE WARD)
        const R = riders, A = crewA; riders = null; api.riders = null;
        if (R) {
          const foot = pp.ward.foot(), ramps = (S.ways || []).filter((D) => /ramp/i.test(D.piece || '')), at = (D) => (S.moved ? D.sense.clone().applyMatrix4(S.D) : D.sense);
          const ramp = foot && ramps.length ? ramps.reduce((a, b) => (at(b).distanceTo(foot) < at(a).distanceTo(foot) ? b : a)) : null;
          R.home({ M: S.M, walls, foot: ramp ? foot : null, inside: (v) => String(boarding.where(v) || '').startsWith(M.ship + '/'), open: () => !!ramp && ramp.t >= MEDIC.wayOpen,
            crew: () => (A ? A.list.filter((w) => !w.out && (w.doing === 'walk' || w.doing === 'stand')).map((w) => ({ x: w.posW.x, y: w.posW.y, z: w.posW.z, walking: w.doing === 'walk' })) : []) });
        }
        const r = pp.ward.admit(who.map((w, i) => ({ look: w.look || SLEEPERS[i % SLEEPERS.length], position: w.position, rider: R && R.list[i] ? R.list[i].i : null })), R);
        resting = r.beds;
        // (those already home kept by the friends' rule, src/friends.js: people.js ward.keep)
        crew.ward = [...(pp.ward.keep ? pp.ward.keep(crew.ward) : kept(crew.ward)), ...r.saved]; save(crew);
      }
    } catch (e) { console.error('trip: the rescued did not come to the ward', e); }
    if (riders) { riders.dispose(); riders = null; api.riders = null; }
    try {
      // (a run of the crew member's own: the station's news of the Medic is as it is of any rescue of hers)
      news.add({ kind: 'rescue', ship: SHIP.name, captain: own ? 'Captain Hale' : ctx.captainName || 'Captain Hale', crew: `${numberWord(n)} stranded crew`,
        people: n === 1 ? 'one person' : `${numberWord(n)} people`, from: fromWords(T.kind), count: n, resting });
    } catch (e) { /* no news */ }
  }
  // AN EXPLORING RUN'S PLACES (src/explore.js): the next one made, unseen, as the jump to it is worked out; ARRIVING (the
  // colours all round): the place before put away, this one shown, seen from the seat or from behind as the view was
  function makeLeg(st) {
    T.legMade = st.id;
    if (nextSite) nextSite.close();
    const L = plan.legs[st.leg];
    nextSite = siteMod.makePlace({ W, boarding, keeper, ship: S, cfg: SHIP, lib: ctx.lib || null, startFlying: flMod.startFlying, usable: ctx.usable || null },
      { place: L.place, leg: st.leg,
        // (PETS 6: the last place, on a world with air, set down on: on foot out there as on a rescue, their own pet with
        // them, or now and then one waiting to be found: src/explore.js)
        last: !!L.last, runSeed: ctx.seed || 0, own: petOf(crew), recipe: ctx.lib && crew.look ? recipeOf(crew.look, ctx.lib) : null,
        walking: () => !!T.ground, outside: () => !!T.ground && !!site && !site.footIn,
        eyes: () => [...(crewA ? crewA.list.filter((w) => w.doing === 'walk').map((w) => w.posW) : []), ...(T.afoot && !T.ground && P() ? [P().pos] : [])], pilot: iPilot, flier: iPilot ? 'The autopilot' : flierShort, settings: flyingOf(crew), onSettings: (set) => { setFlying(crew, set); save(crew); }, dash, run: dashRun });
    api.next = nextSite;
  }
  function arriveLeg() {
    const view = site && site.fl ? site.fl.view : fl ? fl.view : 'cockpit';
    if (!site && fl) { fl.away(); fl.view = 'cockpit'; }
    endSite();
    site = nextSite; nextSite = null; api.site = site; api.next = null;
    T.view = view;
    space(true); camFresh = true;
    openPlanet();
  }
  // ARRIVING home (the colours all round): outside the station, in sight of it; the flying there is back, to come in and land
  function arriveHome() {
    // (whoever only watches comes home in the view they went out in: from behind the ship, unless they changed it)
    const view = ff ? ff.fl.view : site && site.fl ? site.fl.view : iWatch ? T.view || 'cockpit' : 'cockpit';
    if (PLANET) { keepRiders(); lightAboard(false); }
    endDrill(); endSite();
    space(false);
    // (the haul is in its canisters from here on: it is seen flown home with them as full as they came)
    if (keeper.aboard) keeper.aboard(T.cans ? T.cans.map((c) => c.t) : null);
    // (its controls and its guide stay put away until the far end has opened)
    if (fl) { fl.view = view; fl.arrive(); fl.lock(true); words('Jumping'); }
  }

  // THE DRILL OPERATOR'S GAME at the field (src/drillview.js): the view outside the ship, the game until the eight
  // canisters are full or the crew member heads home early, and back to the seat. What it filled is what comes home.
  // NO DARK SCREEN AND NO WORDS between the seat and that view (the top of this file): the eye glides out of the seat
  // and back (drill.glideFrom, glideTo). The view begins under the jump's flash (openDrill, from ARRIVING); if the
  // drill's own ship was not built by then, from the seat as soon as it is.
  const DRILL_AT = new THREE.Matrix4().makeRotationY(-0.62).setPosition(0, 4000, 0);
  // (the crew member's eyes in their seat, in a ship's own frame: the pilot's seat, or the other one across the ship.
  // Asked for at the rocks only, where the eye glides back into the drill's own Miner: that ship's seat, which stands
  // 13 cm higher in its frame than the hangar's (src/flymodel.js FIELD), the same one the flying there sees from)
  const seatEye = () => seatView(FIELD_FLIGHT.seat, { pilot: iPilot, tall: innerHeight > innerWidth * 1.05 || innerWidth <= 640 });
  // (the flying's own view from behind, in the same frame: where the eye goes back to for whoever came out to the rocks
  // in that view, so the jump home is theirs to watch from behind too)
  const behindEye = () => { const tall = innerHeight > innerWidth * 1.05 || innerWidth <= 640, b = SHIP.behind; return { eye: [b.look[0], b.up, -b.back], look: b.look, fov: tall ? b.fovTall : b.fov }; };
  function openDrill() {
    if (drill || !drillKit) return;
    // (nothing of the parked ship or its cabin is drawn out there: the game's own Miner is far from them)
    W.alone = [];
    drill = drillKit.m.makeDrillView({ scene: W.scene, camera: W.camera, renderer: W.renderer, ship: drillKit.ship, at: DRILL_AT, crew, save, rand: ctx.rand || Math.random,
      // (who flies the ship over to a rock: the captain's pilot, or the autopilot for a crew member with the pilot's seat
      // too, who also has the button that hands them the ship: src/fieldfly.js)
      flier: iPilot ? 'The autopilot' : flier, pilot: iPilot && iDrill, onFly: iPilot && iDrill ? () => { if (ff) ff.fly(); } : null,
      // (a run of their own: the rock scan asks two cards at the first rock, one at the next, two at the third ...)
      cardsFor: own && iDrill ? rockCards : null,
      // (not signed for the drill: the crew's driller, in the same field: the drill's view `byCrew`. They mark a rock;
      // riding, the crew's pilot flies to it; with the pilot's seat, the crew member does, by hand)
      byCrew: iDrill ? null : { driller: driller ? driller.short : 'The driller', auto: !iPilot },
      onSay: (key, more) => { if (TALK[key] && key !== 'full' && key !== 'early') say(key, more); },
      // (the store comes home: the tonnes of each metal, in the canisters as they are; the haul's facts when it lands)
      onDone: (r) => { T.store = r.store; T.cans = r.cans; T.early = !!r.early; T.drillStats = r.stats; T.drillSecs = r.secs; T.phase = 'drillDone'; T.t = 0; say(r.early ? (iPilot ? 'early' : 'earlyCrew') : iPilot ? 'full' : 'fullCrew'); } });
    drillOn = true; if (iDrill) el.classList.add('is-drill');
    // THE FLYING, KEPT: the same flying as at the station, flying the drill's own ship. From the seat (or from behind,
    // as the view was) while the wormhole's far end opens; then the drill's view has the eye (the crew member at the
    // drill), or the flying keeps it (the crew's driller: by hand to the marked rock with the pilot's seat, `ride`
    // otherwise)
    ff = drillKit.f.makeFieldFlying({ W, drill, startFlying: flMod.startFlying, pilot: iPilot, flier, view: T.view || 'cockpit', words,
      settings: flyingOf(crew), onSettings: (set) => { setFlying(crew, set); save(crew); },
      byCrew: iDrill ? null : { hand: () => iPilot && !T.afoot && !drill.crew.hurried }, dash, run: dashRun });
    api.field = ff;
  }
  // THE CREW'S DRILLING, in the field itself (the crew member did not sign for the drill; the game's maker, 2026-11-19:
  // "I expected it to be the same asteroid field for everyone. If you are the pilot then the drill guy will mark one for
  // you to fly to"; and, 2026-11-18, of a pilot-only contract: "I want the pilot to fly to the rocks that the driller
  // requests, but there should be a button that also lets the pilot skip this portion (like "Return Home") in that
  // case it would be cool to see a very short cut scene of a rock getting drilled, and then it can either initiate the
  // reactor maintenance mission (if under contract for it), or it can start the jump calculation home. Flying to the
  // various asteroids might be fun, but it's not math so you don't get money"). The driller marks a rock (the drill's
  // view, byCrew); with the pilot's seat the crew member flies there by hand and the claw takes it; riding, the crew's
  // pilot flies there. The driller drills it and marks the next, two or three rocks, until the canisters are full.
  // Nothing of it pays more or less: the share is of what comes home, and all eight come home full. The skip button
  // (skip) plays the short scene: from outside the ship, the marked rock flown to and drilled, and the rest of the
  // load the crew's; then the eye glides back into the seat.
  function runCrew(dt, st) {
    if (!T.phase) {
      T.filled = 0; T.store = null; T.cans = null; T.early = false;
      if (drillErr || !drill || !ff || !drill.crew) { console.error('trip: the field never came'); abort(); return; }
      T.phase = 'crew'; T.marked = 0; drill.crew.go(); ff.ride(); countEl.hidden = false;
    }
    // (who flies to the marked rock: the crew member at the controls, by hand; on their feet, or riding, the crew's
    // pilot or the autopilot)
    if (drill.crew) drill.crew.auto(!iPilot || T.afoot || drill.crew.hurried);
    if (T.phase === 'crew') {
      const cs = drill.crew.state(), ds = drill.stage, who = driller ? driller.short : 'The driller';
      if (cs.mark != null && cs.rocks === 0 && !T.saidField) { T.saidField = true; say(iPilot ? 'fieldFly' : driller && driller.captain ? 'fieldMine' : 'field'); }
      words(ds === 'grab' || ds === 'drill' ? `${who} drills the rock` : ds === 'release' || ds === 'breakUp' || ds === 'back' ? `${who} looks for the next rock`
        : cs.mark == null && ds !== 'fly' ? `${who} looks for a rock` : iPilot && !T.afoot && !cs.hurry ? `Fly to ${who}'s rock` : `${iPilot ? 'The autopilot' : flierShort} flies to ${who}'s rock`);
    }
    T.filled = drill.run.full;
    countEl.querySelector('b').textContent = `${T.filled} of ${CARRIES}`;
    countEl.querySelector('em').textContent = T.filled >= CARRIES && drill.run.store ? lotsWords(sellsFor(drill.run.store()).lots) : '';
    // (the mark is on the screen while the eye is the flying's, not while they walk the rooms)
    drill.crew.shown(!T.afoot);
    // (full: the eye glides back into the seat from the short scene; already there, the run goes on)
    if (T.phase === 'drillDone') {
      if (T.scene && ff.mode === 'drill') { T.phase = 'fromDrill'; T.t = 0; drill.glideTo(T.viewWas === 'behind' ? behindEye() : seatEye(), GLIDE.back); }
      else { ff.sit(ff.fl.view); next(); return; }
    }
    if (T.phase === 'fromDrill' && (drill.glided || T.t > GLIDE.back * 2 + 2)) { ff.sit(T.viewWas === 'behind' ? 'behind' : 'cockpit'); next(); }
  }
  function runDrill(dt, st) {
    if (!T.phase) {
      T.filled = 0; T.store = null; T.cans = null; T.early = false; words('At the rocks');
      if (drillErr || !drill || !ff) { console.error('trip: the drill never came'); abort(); return; }
      T.phase = 'drill'; say('drillField');
    }
    if (drill && drillOn) { T.filled = drill.run.full; el.classList.toggle('has-panel', !!drill.panel); }
    // (done: the eye glides back down into the seat, the seat of this same ship out at the rocks; there the flying's
    // own view from the seat has it, and the jump home is worked out and made from there)
    // (back to whichever of the flying's two views they came out to the rocks in: into the seat, or behind the ship)
    if (T.phase === 'drillDone' && T.t > 2.6) { T.phase = 'fromDrill'; T.t = 0; if (ff.mode === 'hand') ff.drill(); drill.glideTo(T.view === 'behind' ? behindEye() : seatEye(), GLIDE.back); }
    if (T.phase === 'fromDrill' && (drill.glided || T.t > GLIDE.back * 2 + 2)) { ff.sit(T.view === 'behind' ? 'behind' : 'cockpit'); el.classList.remove('has-panel'); next(); }
  }
  function endDrill() {
    if (ff) { ff.close(); ff = null; api.field = null; }
    if (!drill) return;
    drillOn = false; drill.close(); drill = null; el.classList.remove('is-drill', 'is-hand'); camFresh = true;
  }
  // A MOUSE ABOARD (src/usable.js): over the seat or bed its prompt offers, on their feet (their own seat, another, or
  // the one they are on), the hand, and a click does what E does; taken away as the run ends
  const seatPlace = () => {
    const as = seatEl.dataset.as;
    if (as === 'rest') return T.near || null;
    if (as === 'rise') return T.rest || null;
    if (as === 'down') return (crewA && crewA.mine) || boarding.places(M.ship).find((p) => p.job === seatOf()) || null;
    return null;
  };
  const offMouse = ctx.usable ? ctx.usable.add({ name: 'seat aboard', held: true, ready: () => !seatEl.hidden && !T.done && ['down', 'rest', 'rise'].includes(seatEl.dataset.as), use: () => seatGo(),
    shape: () => { const p = seatPlace(); return p ? boarding.placeShape(M.ship, p) : null; } }) : () => {};
  function cleanUp() {
    offMouse();
    // (given up on their feet out at the rocks: the cabin and their own figure drawn where the ship stands again)
    // (on their feet when the run ends at home: they stay where they stand, in the ship as it now stands)
    if (T.rest) rise();
    const wasAfoot = T.afoot && !T.aborted;
    // (given up while out on foot in the old station: back aboard, where they sat down, not left standing in whatever
    // of our own station is in that place)
    if (T.ground) { const out = SUPPLY && site && !site.footIn; leaveGround(); if (out && stand && P()) ctx.put(stand, P().heading || 0); }
    // (a ship at the dock: whatever was going on, it is docked as it stands again)
    if (SHIP.dock && ctx.dock) ctx.dock.seal(1);
    fromField(); T.afoot = false; T.out = false; el.classList.remove('is-afoot'); if (boarding.ride) boarding.ride(M.ship, true);
    if (tn) { tn.close(); tn = null; api.tune = null; }
    seatEl.remove(); upEl.hidden = true; viewEl.hidden = true;
    endDrill(); if (drillKit) { drillKit.ship.dispose(); drillKit = null; }
    endSite(); if (nextSite) { nextSite.close(); nextSite = null; api.next = null; }
    if (riders) { riders.dispose(); riders = null; api.riders = null; }
    lightAboard(false);
    if (fl) { fl.close(); fl = null; api.fly = null; }
    jobs.show(true);
    if (panel) { panel.close(true); panel = null; }
    removeEventListener('keydown', onKey); prompt.remove(); findEl.remove();
    if (wh) { wh.dispose(); wh = null; }
    space(false);
    // (back on their feet where they stood in the cockpit, in the ship as it now stands, turned to the cabin behind the
    // seats: the way out. Short and plain: they are not seen getting up)
    if (stand && P() && !wasAfoot) { const v = new THREE.Vector3(0, 0, -1).transformDirection(S.M); ctx.put(stand, Math.atan2(v.x, v.z)); }
  }
  // (home, the crew stay aboard where they are until the crew member has left the ship: src/mission.js keeps them;
  // given up, they are gone at once and the captain is back in the station)
  // (just flying, got up with the ship still down where it started: put away as it stands, and the flight is over)
  function endFree() { if (fl) { fl.close(); fl = null; api.fly = null; } keeper.back(); T.i = steps.length; finish(); }
  // (who is taken out of the station for the run while they are aboard: the captain on his contract; on a run of
  // their own, their own crew who came (station people and the rescued alike); just flying: nobody)
  const hideIds = FREE ? [] : own ? aboard.map((a) => a.id) : M.captain ? [M.captain] : [];
  function finish() { if (T.done) return; T.done = true; cleanUp(); T.endT = 0; const A = crewA; crewA = null; api.crew = null; onEnd({ payout: T.payout || null, aborted: false, secs: T.clock, aboard: A, hide: A ? hideIds : [] }); }
  function abort() { if (T.done) return; T.done = true; T.aborted = true; cleanUp(); keeper.back(); el.remove(); if (crewA) { crewA.dispose(); crewA = null; api.crew = null; } const pp = ctx.people ? ctx.people() : null; if (pp && pp.aboard) for (const id of hideIds) pp.aboard(id, false); onEnd({ payout: null, aborted: true, secs: T.clock }); }

  const _eye = new THREE.Vector3(), _look = new THREE.Vector3(), camLook = new THREE.Vector3(); let camFresh = true;
  const api = {
    get done() { return T.done; },
    // (the run's ship: PETS 6, your own pet aboard it, src/pets/ownpet.js)
    get shipId() { return M.ship; },
    // (on foot off the ship out there, on a planet or in the old station: the music is not heard, src/music/game.js)
    get ground() { return !T.done && !!T.ground; },
    // (in the seat, or at the core with its card up: seen through their own eyes, their body put away; and the trip
    // has them: no walking. On their feet out at the rocks neither is so)
    // (on foot out on a planet: their own figure out there is theirs, walked by the trip; their body as parked unseen)
    get seated() { return !T.done && !!T.sat && (!T.afoot || !!(tn && tn.busy) || !!T.ground); },
    get holds() { return !T.done && (!T.afoot || !!(tn && tn.busy) || !!T.rest || !!T.ground); },
    // (sitting on a seat or a bench aboard: the sitting clip for their own figure; lying: standing, laid along the bed)
    get clip() { return !T.done && T.rest ? (T.rest.kind === 'sit' ? 'Sit_Listen' : 'Stand_Listen') : null; },
    // (SOUNDS 2: away from the station, out in space, at the far place or on foot there: the station's people are not about
    // the ears; and this run's own walkers, for the footsteps (src/footsteps.js): on foot on a planet her own figure there
    // and the rescued, the planet's ground under them (src/rescue.js surface); the crew aboard, on its deck, or out on
    // the ground with the ship down. Her body aboard is the game's own: src/main.js)
    get away() { return !T.done && !!(T.space || T.inField || T.ground); },
    walkers(out) {
      if (T.done) return out;
      const ground = site && site.surface ? site.surface : null;
      if (T.ground && site && site.foot && site.foot.c) out.push({ c: site.foot.c, own: true, surface: ground || 'metal' });
      // (on a world with no air, nobody's steps but hers outside the ship: src/rescue.js heardStep, src/sounds.js stepHeard)
      const heard = (c) => { if (!site || !site.heardStep) return true; const r = c.root; r.updateWorldMatrix(true, false); const e = r.matrixWorld.elements; _hp.set(e[12], e[13], e[14]); return site.heardStep(_hp); };
      if (site && site.rescuedList && ground) for (const R of site.rescuedList) if (heard(R.c)) out.push({ c: R.c, surface: ground });
      if (crewA) for (const W of crewA.list) { const c = W.out && site && site.paraC ? site.paraC : W.c; if (heard(c)) out.push({ c, surface: ground || 'metal' }); }
      return out;
    },
    crew: null,    // (the crew aboard, while they are: src/aboard.js)
    fly: null,      // (the flying, while there is one: src/flying.js)
    field: null,    // (the flying at the rocks, while there is one: src/fieldfly.js)
    tune: null,     // (the core's tuning, while it is on: src/tune.js)
    site: null,     // (a rescue's planet, while there is one: src/rescue.js)
    riders: null,   // (the rescued aboard, from the jump home to the landing: src/rescued.js)
    update(dt) {
      T.clock += dt; T.dt = dt;
      // (the captain's bubble outlives the trip a moment)
      if (sayT > 0) { sayT -= dt; if (sayT <= 0) sayEl.classList.remove('is-on'); }
      if (sayT <= 0 && sayQ.length) sayNext();
      if (T.done) { if (!T.aborted && (T.endT += dt) > 7 && el.parentNode) el.remove(); else if (!T.aborted) $('.pmt-chip').style.display = 'none'; return; }
      if (T.i < 0) next();
      T.t += dt;
      RUN[steps[T.i].kind](dt, steps[T.i]);
      // (a rescue, the Medic down: on foot aboard, out onto the planet's ground; the ramp coming up, back in the rooms as
      // the ship is parked. On foot out there, the input's look and zoom are theirs, taken before the station's camera)
      if (!T.done && site && site.ground && T.afoot && !T.ground && !T.rest && !T.out && !(tn && tn.busy)) enterGround();
      if (!T.done && T.ground && (!site || !site.ground)) leaveGround();
      if (T.ground && ctx.input) { T.look = ctx.input.takeLook(); T.zoom = ctx.input.takeZoom(); }
      if (T.done) { skipEl.hidden = true; return; }
      paintSkip(); paintSeat();
      if (fl) { fl.panel = !!panel; fl.update(dt); if (T.done) return; }
      // (at the rocks: the drill's view, the flying kept there; and the wormhole, whose two ends change the place)
      if (drill && drillOn) drill.update(dt);
      if (ff) { ff.fl.panel = !!panel; ff.update(dt); el.classList.toggle('is-hand', ff.mode === 'hand'); }
      // (at a rescue's planet: the ship where the captain's crew has it. Made after the colours came all round (they
      // go on for it, up to the wormhole's longest: src/wormplan.js JUMP.most): shown as soon as it is; it could not be
      // made: the run given up)
      if (site) { if (site.fl) site.fl.panel = !!panel; site.update(dt); }
      if (riders) riders.update(dt, { camera: W.camera });
      if ((PLANET || EXPLORE || SUPPLY) && T.inField && site && !site.fl) { if (site.failed) { console.error('trip: the planet never came'); abort(); return; } openPlanet(); }
      if (wh) { wh.update(dt); if (T.done) return; }
      // (the crew aboard: what each is doing, out of the way of the crew member on their feet)
      // (a rescue, the Medic down: the crew aboard stay where they sit or lie meanwhile (one on their way somewhere gets
      // there first), so the rescued and the crew member come and go round them. Left to wander, one met the crew member
      // in a narrow door with the place they had left taken by one of the rescued: nowhere to turn back to, and the two
      // stood there for good)
      if (crewA && site && site.down) for (const w of crewA.list) if (w.doing !== 'walk') w.t = 0;
      if (crewA && site && site.phase !== 'up') reserve();
      if (crewA) { const me = T.afoot ? (T.ground ? (site && site.footIn ? { pos: stationPos() } : null) : P()) : null; crewA.update(dt, { player: me }); }
      // (the dashboard's numbers: in the air from the lift-off until it is down at home, wherever it is)
      if (T.sat) { _dw.setFromMatrixPosition(shipNow()); stepDash(dash, { p: [_dw.x, _dw.y, _dw.z], dt, flying: site && site.fl ? !site.down : fl && fl.on ? !fl.S.landed : !!(T.space || T.inField || (wh && wh.on)) }); }
    },
    // the camera: the pilot's eyes, looking out over the nose (turned clear of the job panel while it is up)
    aim(camera, dt = 1 / 60) {
      // (on their feet out at the rocks: the game's own camera follows them; at the core with its card up, the core's)
      // (on foot out on a planet: their own figure walks there, the camera behind them: src/rescue.js walk)
      if (T.ground && site) {
        const inp = ctx.input, mv = inp && inp.enabled && !T.lockUp ? inp.move : null;
        site.walk(dt, { move: mv, run: !!(inp && inp.run), look: T.look || null, zoom: T.zoom || 0, others: crewOut() }); T.look = null; T.zoom = 0;
        camFresh = true; return;
      }
      if (T.afoot) { if (tn) tn.aim(camera, dt); camFresh = true; return; }
      // (at the rocks, signed for the drill: the drill's view, or the flying's own from the seat and flown by hand)
      if (ff) { ff.aim(camera, dt); camFresh = true; return; }
      // (above a rescue's planet, or down on it: the flying's own two views of the ship there)
      if (site && site.fl) { site.aim(camera, dt); camFresh = true; return; }
      if (drill && drillOn) { drill.aim(camera, dt); return; }
      // (near the station: the flying's own two views)
      if (fl && fl.on) { fl.aim(camera, dt); camFresh = true; return; }
      if (!api.seated || !S.M) return;
      const sv = seatView(SHIP.seat, { pilot: iPilot, tall: innerHeight > innerWidth * 1.05 || innerWidth <= 640, panel: !!panel });
      _eye.copy(inShip(sv.eye)); _look.copy(inShip(sv.look));
      if (camFresh) { camLook.copy(_look); camFresh = false; } else camLook.lerp(_look, 1 - Math.exp(-3 * dt));
      camera.position.copy(_eye); camera.lookAt(camLook);
      const fov = sv.fov; if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
    },
    // just before the picture: no haze out there (after the boarding's light has had its say)
    late() {
      // (on their feet aboard: the eye and their figure drawn where the ship is now; first, so the haze is that eye's)
      if (T.afoot && !T.ground && !T.done) drawAboard(T.dt || 1 / 60);
      if (!T.done) engineFrom();
      else if (T.afield) fromField();
      if (!ff) T.afield = false;
      // (a rescue's planet: laid out round the eye, wherever it is drawn from; seen as far as its sky)
      if (site && !T.done) site.late(T.dt || 1 / 60);
      if (fl && fl.on) fl.late(); else if (T.space && W.scene.fog) { W.scene.fog.near = 1e4; W.scene.fog.far = 2e4; }
      // (the wormhole, round the eye: ahead is the way the nose of the ship points, whichever ship is being drawn)
      if (wh && wh.on) wh.place(W.camera, ff ? ff.matrix : site && site.fl ? site.matrix : fl && fl.on ? fl.matrix : S.M);
      // (the crew aboard, drawn where the ship is just now; and the rescued aboard on the flight home)
      if (crewA && !T.done) crewA.late(shipNow(), W.scene);
      if (riders && !T.done) riders.late(shipNow());
    },
    abort,
    // (the rigs: the cut-scene hurried on)
    skip(secs = 1) { T.t += secs; },
    // (the skip button, pressed: a part the crew member takes no part in)
    skipPart: () => skip(),
    get panel() { return panel; }, get drill() { return drill; },
    rig: {},
    get own() { return !!own; }, get free() { return FREE; },
    state: () => ({ own: !!own, free: FREE, cards: T.i >= 0 && steps[T.i] ? steps[T.i].cards || 0 : 0, steps: steps.map((q) => q.id + (q.cards ? ':' + q.cards : '') + (q.mine ? '*' : '')), dash: { fuel: +dash.fuel.toFixed(4), dist: +dash.dist.toFixed(2), secs: +dash.secs.toFixed(2), speed: +dash.speed.toFixed(2), cans: T.filled }, step: T.done ? 'done' : T.i < 0 ? 'start' : steps[T.i].id, phase: T.phase, t: +T.t.toFixed(2), clock: +T.clock.toFixed(2), space: T.space, field: T.inField, lamps: [...T.lamps], lit: T.lit, filled: T.filled, paused: T.paused, n: T.n, skip: skipWhat(), watch: iWatch,
      afoot: T.afoot, ground: !!T.ground, lockUp: !!T.lockUp, afield: !!T.afield, out: !!T.out, up: !upEl.hidden, seat: seatEl.hidden ? null : seatEl.dataset.as === 'tune' ? 'up' : seatEl.dataset.as, tune: tn ? tn.state() : null, strip: $('.pmt-chip').textContent, says: sayEl.classList.contains('is-on') ? $('.pmt-say p').textContent : null,
      fly: fl ? fl.state() : null, site: site ? site.state() : null, rescued: T.rescued || 0, jump: wh ? wh.state() : null, ff: ff ? ff.state() : null, drill: drill ? drill.state() : null, store: T.store || null, cans: T.cans || null, early: T.early, sells: T.store ? sellsFor(T.store).pay : null, drillStats: T.drillStats || null, drillSecs: T.drillSecs || null,
      panel: panel ? panel.state() : null, landed: !!T.landed, gotUp: !!T.gotUp, stood: !!T.stood, dark: 0, plan: plan ? { scenario: plan.scenario, places: plan.places, name: plan.name, legs: plan.legs.map((L) => (L.place.where === 'space' ? L.place.show : L.place.kind + (L.place.show ? ':' + L.place.show : ''))) } : null, next: nextSite ? nextSite.state() : null, queued: sayQ.length, crew: drill && drill.crew ? drill.crew.state() : null, aboard: aboard.map((a) => ({ id: a.id, name: a.name, jobs: [...a.jobs] })), log: T.log.slice(-12) }),
  };
  return api;
}
