// shared/gametag.js: WHICH GAME A PAGE IS, and its build, in the words a game sends home. Mathwood Valley's feedback
// module (mathwood-valley/src/feedback.js) is the one the games use, Pi Nebula and Mathozoic Island importing it as they import Mathwood's
// math; it puts these on every post (in its data, and in its version tag), so the games' posts can be told apart.
// Plain functions, no page needed (node tests: mathwood-valley/tests/feedbackgame.test.mjs).
//
//   GAMES               the games on the site: { id (what a post says), folder (where the game's page is served from) }
//   gameOf(address)     -> the id of the game a page or a script's address is in ('pi-nebula' for
//                          https://math-games.jconra.com/pi-nebula/src/main.js?v=111); Mathwood's for any other
//                          address (the feedback module is Mathwood's own, as in a copy of Mathwood served by itself)
//   buildOf(address)    -> the build in a script's address, 'v111' from 'src/main.js?v=111' (index.html bumps it with
//                          every release); 'dev' with none
//   tagOf(game, build)  -> the version tag a post carries: 'pi-nebula-v111', 'mathwood-v81'
//   pageGame(doc)       -> { game, build } of a page, from its main.js script (or its src/start.js: Mathozoic Island begins with its
//                          slides, and its number moves with every release); a page with none (a lab that loads its
//                          main.js from a line of script) by its own address, build 'dev'; with no page at all,
//                          { game: Mathwood's, build: 'dev' }

export const GAMES = [
  { id: 'mathwood', folder: 'mathwood-valley' },
  { id: 'pi-nebula', folder: 'pi-nebula' },
  { id: 'mathozoic-island', folder: 'mathozoic-island' },
];
export const HOME_GAME = 'mathwood';

export function gameOf(address) {
  const path = String(address || '').split(/[?#]/)[0];
  for (const g of GAMES) if (path.includes(`/${g.folder}/`) || path.startsWith(`${g.folder}/`)) return g.id;
  return HOME_GAME;
}

export function buildOf(address) {
  const m = /[?&]v=([\w.-]+)/.exec(String(address || ''));
  return m ? 'v' + m[1] : 'dev';
}

export const tagOf = (game, build) => `${game || HOME_GAME}-${build || 'dev'}`.slice(0, 40);

export function pageGame(doc = typeof document !== 'undefined' ? document : null) {
  try {
    const s = doc && (doc.querySelector('script[src*="main.js"]') || doc.querySelector('script[src*="src/start.js"]'));
    if (!s) return { game: gameOf(doc && (doc.URL || (doc.location && doc.location.href))), build: 'dev' };
    // (the address as written in the page, for the build; as the browser resolved it, for the folder it is in)
    return { game: gameOf(s.src || s.getAttribute('src')), build: buildOf(s.getAttribute('src')) };
  } catch (e) { return { game: HOME_GAME, build: 'dev' }; }
}
