// PI NEBULA SENDS FEEDBACK AND PLAY DATA HOME, as Mathwood Valley does (2026-12-02; the game's maker, asked whether
// this game should collect play data like Mathwood and have a way to say a question is confusing: "Yeah lets do it").
// The pieces are Mathwood's own, imported as they are, as this game imports Mathwood's math:
//   - its feedback module (mathwood-valley/src/feedback.js): the random device id (never a name), the "share play data"
//     switch, the posts to the same small server, the play events queued and sent in batches, nothing at all from a
//     test rig's browser unless the address has ?fbsend. Every post says it came from Pi Nebula: `game: 'pi-nebula'` in
//     its data and the version tag 'pi-nebula-v<the page's main.js?v=>' (shared/gametag.js);
//   - its pieces on screen (mathwood-valley/src/ui/flag.js): the thumbs chip, the Tell us box and the share switch, the
//     words "Please don't put names in here.", and the keys typed in a note kept from the game (stopped before any of
//     the game's own key listeners: so this file is imported first, src/main.js);
//   - its help menu's report of a question (mathwood-valley/src/helpplan.js reportOf), and its one hook every answer
//     lands in (mathwood-valley/src/math/skill.js onRecord: every card at every job and on every run, Mathball's balls,
//     the pods' locks).
// Only what is this game's own is here: the words for its jobs and runs, its look (feedback.css: the station's dark
// glass, one orange accent), what is on a question card, and where the player is.
//
// WHAT IS SENT, AND WHERE IT IS ON SCREEN
//   question   the question card's Help (src/jobs/panel.js): "Is this question confusing?", folded at its foot, a note
//              box and Send: the card on screen (the job, what was asked, the choices, what was picked, the right answer,
//              the kind of math and its point, the job's level) and the note
//   rate       a thumbs up or down chip when a station job is put away with something answered in it, and when a
//              captain's run (or a run of the crew member's own) comes home: one tap, it fades by itself (Mathwood's)
//   tell       the crew screen's "Tell us", at its foot beside Grown-ups: a note box and the share switch
//   note       the same box as "Maker's note" on a device that opened the game with ?maker (?maker=0 forgets)
//   events     while the switch is on: the session (phone or computer, the quality, the screen's size), each job and run
//              started and finished, each answer (its kind of math, the point it was asked at, right or not, how long),
//              a level change (Mathwood's 5-point bands of a kind of math), the frame rate once a minute
//
//   startFeedback({ GAME, W, jobs, mission, crew, crewNo, runOf, runs }) -> fb   once the station is up (src/main.js);
//              fb.update() each frame (a job or a run just finished, the frame rate); fb.flush() sends the queued events
//              now; fb.report() the Tell us report; fb.state() (the rigs). crew() -> the crew member playing (or chosen
//              on the crew screen), crewNo() -> their number there; runOf() -> { id } of the run signed for; runs: the
//              runs' table (src/missions.js MISSIONS), for their words
//   cardInfo(q, job, level) -> what the confusing-question form sends about a card (pure); flagReport(el, info, note)
//   jobWords(runs) -> the thumbs chip's words for each job and run;   runId(id) -> 'run-mining'
//   TELL: tellFoot() the crew screen's foot button, openTell(root) its sheet;   SHARE_INTRO the Grown-ups corner's line
import { FB } from '../../mathwood-valley/src/feedback.js';
import { useLook, rateJob, menuRows, NO_NAMES, NOT_SENT, notSent, hush, questionOf, sendQuestion } from '../../mathwood-valley/src/ui/flag.js';
import { reportOf } from '../../mathwood-valley/src/helpplan.js';
import { onRecord, stats as skillStats } from '../../mathwood-valley/src/math/skill.js';

export { FB, NO_NAMES, NOT_SENT };

// ── THE WORDS ───────────────────────────────────────────────────────────────────────────────────────────────────
// "Did you like ...?" on the thumbs chip, for each station job, and for each run (its name in the runs' table)
export const JOB_WORDS = { galley: 'the galley kitchen', medical: 'the triage desk', smelter: 'the smelter controls', crane: 'the crane',
  arena: 'Mathball', dock: 'building the docking bridge', cargo: 'the shipping computer', antenna: 'the radio tower' };
export const runId = (id) => `run-${id}`;
export function jobWords(runs = {}) {
  const out = { ...JOB_WORDS };
  for (const [id, M] of Object.entries(runs || {})) out[runId(id)] = `the ${String((M && M.name) || id + ' run').toLowerCase()}`;
  return out;
}
export const THANKS = 'Thanks!';
export const LOOK_CLASS = 'pnfb';
// the Grown-ups corner's line (src/ui/title.js): what stays here and what is sent
export const SHARE_INTRO = 'Who is on the crew. Names and saves stay on this device, and no personal data is sent: only game data (how answers go and which jobs get played, never names), to help make the game better. It can be switched off under Tell us, beside Grown-ups.';

// Mathwood's pieces dressed in this game's look and words (the runs' words are added when the game starts)
useLook({ cls: LOOK_CLASS, jobs: JOB_WORDS, thanks: THANKS });

const CSS = new URL('./feedback.css', import.meta.url).href;
export function ensureCss() {
  if (typeof document === 'undefined' || document.querySelector('link[data-pnfb]')) return;
  const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = CSS; l.dataset.pnfb = '1'; document.head.appendChild(l);
}

// ── A QUESTION CARD, AS THE CONFUSING-QUESTION FORM SENDS IT ─────────────────────────────────────────────────────
// q: the panel's question (engine.js deal: { order, level, picked, done }), job: the job, level: the level tool's view
// (engine.js level: { i, n, title }) or null. -> { job, text, choices, right, picked, strand, pct, step (the job's
// level in words), hint (the card's tip) }: Mathwood's flag.js caps each, and adds the place and the quality
const faceOf = (c) => {
  if (!c) return null;
  if (c.label != null && c.label !== '') return String(c.label);
  if (Array.isArray(c.rows)) return c.rows.map(([n, v]) => `${n} ${v}`).join(', ');
  return `${c.big ?? ''}${c.small ? ' ' + c.small : ''}`.trim() || null;
};
export function cardInfo(q, job, level = null) {
  if (!q || !q.order) return null;
  const o = q.order, coins = Array.isArray(o.coins) ? o.coins : [];
  const rows = Array.isArray(o.lines) && o.lines.length ? o.lines.map(([k, v]) => `${k}: ${v}`).join('; ') : '';
  const text = [rows || o.story || '', o.ask || ''].map((s) => String(s).trim()).filter(Boolean).join(' ');
  const right = coins.find((c) => c.good);
  const picked = [...(q.picked || [])].map((i) => faceOf(coins[i])).filter(Boolean);
  if (q.done && right) picked.push(faceOf(right));
  const lv = level && Number.isFinite(level.i) ? `Level ${level.i + 1} of ${level.n}${level.title ? ': ' + level.title : ''}` : (q.level && q.level.id) || null;
  return { job: (job && job.id) || q.job || null, text, choices: coins.map(faceOf), right: faceOf(right), picked,
    strand: o.own ? o.own.strand ?? null : null, pct: o.own && Number.isFinite(o.own.at) ? o.own.at : null, step: lv, hint: o.tip || null };
}
// sent as Mathwood's help menu sends its question: kind 'question', via 'help', the note as typed (an empty box sends
// the mark alone). -> false when it did not go (no connection): the note stays in its box then
export function flagReport(el, info, note = '') {
  try { return !notSent(sendQuestion(reportOf({ q: questionOf(el, info), job: info && info.job, note }))); } catch (e) { return false; }
}

// ── THE GAME, AS THE POSTS SEE IT ────────────────────────────────────────────────────────────────────────────────
let G = null;      // what startFeedback was given
let fpsNow = 0;
const deviceType = () => { try { const m = Math.min(screen.width, screen.height); return matchMedia('(pointer: coarse)').matches ? (m < 600 ? 'phone' : 'tablet') : 'computer'; } catch (e) { return 'unknown'; } };
// which job the player is at just now: a station job (its panel, Mathball, the crane's seat), else the card up (a run's
// seats, the survey table), else a pod's lock
function jobNow() {
  if (!G) return null;
  try {
    const a = G.jobs && G.jobs.active ? G.jobs.active() : null; if (a) return a;
    const card = document.querySelector('.pnj:not(.is-going)'); if (card && card.dataset.job) return card.dataset.job;
    if (document.querySelector('.lbx')) return 'pod-lock';
  } catch (e) { /* */ }
  return null;
}
function placeNow() {
  try { const w = G && G.GAME.where ? G.GAME.where() : null; return w ? w.ship || w.room || null : null; } catch (e) { return null; }
}
function tellReport() {
  if (!G) return { device: deviceType() };
  const levels = {};
  try { for (const s of skillStats(G.crew() || {})) levels[s.strand] = { pct: s.pct, placed: s.placed, answered: s.answered }; } catch (e) { /* */ }
  let spot = null; try { spot = G.GAME.where ? G.GAME.where() : null; } catch (e) { spot = null; }
  return { levels, place: placeNow(), job: jobNow(), run: run ? run.id : null, tier: G.W ? G.W.quality : null, fps: Math.round(fpsNow), device: deviceType(),
    w: innerWidth, h: innerHeight, spot };
}

let run = null;
export function startFeedback({ GAME, W, jobs, mission, crew = () => GAME.player, crewNo = () => null, runOf = () => null, runs = {} } = {}) {
  G = { GAME, W, jobs, mission, crew };
  ensureCss();
  useLook({ cls: LOOK_CLASS, jobs: jobWords(runs), thanks: THANKS });
  FB.context = () => ({ job: jobNow(), rider: crewNo(), tier: W ? W.quality : null, place: placeNow(), state: GAME.mode });
  // every answer as it is recorded (each strand of it, its level)
  onRecord(FB.recorded);
  FB.event('session', { device: deviceType(), tier: W ? W.quality : null, w: innerWidth, h: innerHeight, maker: FB.maker() });
  // the frame rate once a minute while playing
  let frames = 0, since = performance.now();
  setInterval(() => { if (GAME.mode === 'play' && !document.hidden && fpsNow) FB.event('fps', { fps: Math.round(fpsNow), tier: W ? W.quality : null, job: jobNow() }); }, 60000);
  let station = null;
  // a station job put away: the play events hear it, and with something answered in it its thumbs chip comes up (not
  // on the crew screen: put away by going there)
  const jobOver = (id) => { try { const r = FB.jobEnd(id); if (r && r.answers > 0 && GAME.mode === 'play') rateJob(id); } catch (e) { /* (feedback never gets in the way) */ } };
  return {
    update() {
      frames++;
      const t = performance.now();
      if (t - since >= 1000) { fpsNow = (frames * 1000) / (t - since); frames = 0; since = t; }
      try {
        const a = jobs && jobs.active ? jobs.active() : null;
        if (a !== station) { if (station) jobOver(station); station = a; }
        // a run: from the seat's go to home again (or given up); home, its thumbs chip (not a flight just for flying)
        const tr = mission ? mission.trip : null;
        if (tr && !run) {
          const m = runOf();
          run = { id: tr.free ? 'flight' : (m && m.id) || 'run', own: !!tr.own, free: !!tr.free, t };
          FB.event('job', { job: runId(run.id), go: 'start', own: run.own, free: run.free });
        } else if (!tr && run) {
          const L = (mission && mission.lastRun) || {}, id = runId(run.id), home = !L.aborted;
          FB.jobEnd(undefined, home ? 'done' : 'given up');
          FB.event('job', { job: id, go: 'end', why: home ? 'home' : 'given up', secs: Math.round(Number.isFinite(L.secs) ? L.secs : (t - run.t) / 1000) });
          if (home && !run.free && GAME.mode === 'play') rateJob(id);
          run = null;
        }
      } catch (e) { /* (feedback never gets in the way) */ }
    },
    report: tellReport,
    flush: () => FB.flush(),
    state: () => ({ ...FB.state(), job: jobNow(), run: run ? run.id : null, fps: Math.round(fpsNow) }),
  };
}

// ── TELL US, on the crew screen ──────────────────────────────────────────────────────────────────────────────────
// At the crew screen's foot beside Grown-ups (the screen the Crew button and Esc bring up while playing: this game's
// menu): "Tell us" ("Maker's note" on a device opened with ?maker), which brings up a sheet with Mathwood's note box,
// open and ready, and its share switch under it. Esc (twice from inside the box), the X or a tap beside it closes it.
const BUBBLE = '<svg viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M2.5 3.5h11v7.2H7.2L4.4 13.2v-2.5H2.5z"/></svg>';
const CLOSE = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 3.5l9 9M12.5 3.5l-9 9" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
export const tellName = () => (FB.maker() ? "Maker's note" : 'Tell us');
export const tellFoot = (P = 'cst') => `<button class="${P}-grown ${LOOK_CLASS}-foot" data-act="tellus" data-k="tellus" aria-haspopup="dialog">${BUBBLE}${tellName()}</button>`;
let sheet = null;
export function openTell(root, { onClose = () => {} } = {}) {
  if (sheet) return sheet;
  ensureCss();
  const maker = FB.maker();
  // (Mathwood's own rows: its Tell us button is left out, the box shown open in its place, so it is one press to here)
  const [, box, share] = menuRows({ report: tellReport });
  box.hidden = false; share.classList.add(`${LOOK_CLASS}-share`);
  const el = document.createElement('div');
  el.className = `cst-sheet ${LOOK_CLASS}-sheet`; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', tellName());
  el.innerHTML = `<div class="cst-card ${LOOK_CLASS}-card">
      <header><h2>${tellName()}</h2><button class="cst-x" data-x aria-label="Close">${CLOSE}</button></header>
      <p>${maker ? 'A note for the to-do list. Where you are in the game goes with it.' : 'Something to tell the people making the game: a bug, an idea, something you liked.'}</p>
    </div>`;
  const card = el.querySelector('.cst-card');
  card.append(box, share);
  hush(el);
  root.appendChild(el);
  const area = box.querySelector('textarea');
  const touchOnly = () => { try { return matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches; } catch (e) { return false; } };
  const close = () => {
    if (!sheet) return;
    sheet = null; removeEventListener('keydown', onKey, true); el.remove();
    try { onClose(); } catch (e) { /* */ }
  };
  function onKey(e) { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); close(); } }
  addEventListener('keydown', onKey, true);
  el.querySelector('[data-x]').addEventListener('click', close);
  el.addEventListener('click', (e) => { if (e.target === el) close(); });
  if (!touchOnly()) setTimeout(() => { try { area.focus({ preventScroll: true }); } catch (e) { /* */ } }, 30);
  sheet = { el, close, box, share };
  return sheet;
}
export const tellOpen = () => !!sheet;
