/**
 * SAME MEASURE, the part of the same-fault test. A YES binds the weakest link of each side to one grade only when the point that gives it names
 * a fault: a point on NONE has no ground that could weaken the other link, and its YES raised a link that had rightly failed (Walls 21880, 21881).
 * Each seat by its own setting: the seat whose link fails, and where neither link stands, the seat opposite to the point that says YES.
 */
import { challengerSameMeasureOn } from './same_measure_challenger.ts';
import { defenderSameMeasureOn } from './same_measure_defender.ts';

type Side = 'DEFENDER' | 'CHALLENGER';
type Weak = [point: { fault?: unknown; same_test?: { weakens?: unknown } }, link: { status?: unknown } | undefined];
const seatOn = (side: Side): boolean => (side === 'DEFENDER' ? defenderSameMeasureOn() : challengerSameMeasureOn());

export function sameTestBinds(def: Weak, chal: Weak): boolean {
  const stands = ([, link]: Weak): boolean => link?.status === 'STANDS';
  const binds = ([point]: Weak, opposite: Side): boolean => {
    if (point.same_test?.weakens !== 'YES') return false;
    const failed: Side = stands(def) === stands(chal) ? opposite : stands(def) ? 'CHALLENGER' : 'DEFENDER';
    return (Boolean(point.fault) && point.fault !== 'NONE') || !seatOn(failed);
  };
  return binds(def, 'CHALLENGER') || binds(chal, 'DEFENDER');
}
