/** THE CHALLENGER'S OWN PART of what binds the weakest links of both sides to one grade (order: Wall 21881). Nothing here is read for a failed Defender link. */
import { missGroundSwitchOn } from './miss_ground_field.ts';

/** A YES of the same-fault test on a point that names no fault raises no failed Challenger link. */
export const challengerSameMeasureOn = (env?: Record<string, string | undefined>): boolean => missGroundSwitchOn('SAME_MEASURE_NEEDS_FAULT_CHALLENGER_ENABLED', env);
