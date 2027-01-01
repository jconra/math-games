// THE CAMPFIRE'S OWN LOOP, a worker: Mathwood's crackle, whose settings its maker tuned by ear on the Sound Lab's creek and campfire page (mathwood-valley/src/audio/nature.js FIRE). Nine
// seconds made sample by sample take a tenth of a second or so, which the page would stand still for. Asked with a sample rate; answers with the samples
import { fireSamples } from '../../mathwood-valley/src/audio/nature.js';
self.onmessage = (e) => { const d = fireSamples(e.data); self.postMessage(d, [d.buffer]); };
