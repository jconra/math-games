// ARE THE STATION'S PETS ON? (src/pets/: the cats and dogs living aboard.) `?pets=0` in the game's address turns them off
// and `?pets=1` on, either remembered in this browser ('pi-nebula.pets.on'); with neither it is as remembered, and ON at
// first. Off, not one of their files is fetched: src/main.js imports src/pets/pets.js only when this says yes (this file
// is kept outside src/pets/ for that). As src/music/switch.js for the music.
//   petsWanted(search, store) -> { on }      (search: the address's ?..., store: localStorage or a stand-in)
//   stationSeed(search, store) -> a whole number: which pets this station has. The address's ?seed=N (the rigs'), else
//   one made at random the first time and kept in this browser ('pi-nebula.pets.seed'), so the station keeps "its" pets.
export const PETS_KEY = 'pi-nebula.pets.on', SEED_KEY = 'pi-nebula.pets.seed';

export function petsWanted(search = '', store = null) {
  const q = new URLSearchParams(search), v = q.get('pets');
  let on = true;
  try { if (store && store.getItem(PETS_KEY) === '0') on = false; } catch (e) { /* blocked: on */ }
  if (v === '1' || v === '0') {
    on = v === '1';
    try { if (store) store.setItem(PETS_KEY, v); } catch (e) { /* not kept */ }
  }
  return { on };
}

export function stationSeed(search = '', store = null, random = Math.random) {
  const q = new URLSearchParams(search);
  if (q.has('seed') && Number.isFinite(+q.get('seed'))) return (+q.get('seed')) >>> 0;
  try { const s = store ? store.getItem(SEED_KEY) : null; if (s !== null && Number.isFinite(+s)) return (+s) >>> 0; } catch (e) { /* blocked */ }
  const n = Math.floor(random() * 4294967296) >>> 0;
  try { if (store) store.setItem(SEED_KEY, String(n)); } catch (e) { /* not kept: a new one next time */ }
  return n;
}
