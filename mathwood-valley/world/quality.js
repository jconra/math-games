// QUALITY TIERS (Mathwood Valley): potato, normal, gaming, and what the governor remembers for each graphics card. The code
// itself lives in shared/quality.js now, as it was here (its head says how a tier is detected); this names where Mathwood
// keeps its own and keeps the names Mathwood's files import.
//   'mathwood.governor'  the rungs the governor held, by graphics card      'jconra.quality'  a tier chosen by hand
// With the tier left on Auto the next load starts in the remembered band (the settings that need a reload: the land's mesh,
// the screen's smoothing, the shadow map, the models' pictures), and the governor (world/governor.js) carries on from there.
import { memoryFor } from '../../shared/quality.js';
export { TIERS, gpuName, detectTier, watchFrames, probeGpu } from '../../shared/quality.js';

export const MEMORY = memoryFor({ rungs: 'mathwood.governor', choice: 'jconra.quality', lanes: { slow: 'scenery', fast: 'people' } });
export const { chooseTier, saveTier, savedTier, recall, remember, loadBand, wantAntialias } = MEMORY;
