// EVERY ROOM'S OWN FILE, by its id in plan.js. (A room's helper changes only that room's file: README.md.)
import * as machine from './machine.js?v=2';
import * as control from './control.js?v=1';
import * as closet from './closet.js?v=2';
import * as store from './store.js?v=2';
import * as pump from './pump.js?v=2';
import * as fab from './fab.js?v=1';
import * as cap from './cap.js?v=2';
import * as conf from './conf.js?v=2';
import * as hall from './hall.js?v=1';
import { withLamps } from '../emergency.js?v=1';

// (withLamps: what glows when the power is out is placed for the whole building in emergency.js)
export const ROOMS = withLamps({ machine, control, closet, store, pump, fab, cap, conf, hall });
