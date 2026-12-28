/** The setting of the words on undecided presses, in a file of its own: it imports nothing, so that every page and check may read it. */
export const UNDECIDED_PRESSES_SWITCH = 'UNDECIDED_PRESSES_FINAL_ENABLED';

export const UNDECIDED_PRESSES_INCOMPATIBLE_SWITCHES = [
  'JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED',
  'JUDGES_NEW_SIGNED_WORDS_ENABLED',
  'BREAK_RULE_SIGNED_WORDS_ENABLED',
] as const;

type EnvMap = Record<string, string | undefined>;

const isOn = (v: unknown): boolean => /^(?:1|true|yes|on)$/i.test(String(v ?? '').trim());

const readEnv = (env?: EnvMap): EnvMap =>
  env ?? ((globalThis as { process?: { env?: EnvMap } }).process?.env || {});

/**
 * Throws if `UNDECIDED_PRESSES_FINAL_ENABLED` is paired with any of the three mutually
 * exclusive switches (WEIGH FIRST, the new signed words, or the break rule).
 */
export function assertUndecidedPressesCompatible(env?: EnvMap): void {
  const e = readEnv(env);
  if (!isOn(e[UNDECIDED_PRESSES_SWITCH])) return;
  const conflicts = UNDECIDED_PRESSES_INCOMPATIBLE_SWITCHES.filter(k => isOn(e[k]));
  if (conflicts.length > 0) {
    throw new Error(
      `${UNDECIDED_PRESSES_SWITCH} cannot run with ${conflicts.join(', ')}: only one of them may run.`,
    );
  }
}

export function undecidedPressesFinalEnabled(env?: EnvMap): boolean {
  const e = readEnv(env);
  if (!isOn(e[UNDECIDED_PRESSES_SWITCH])) return false;
  assertUndecidedPressesCompatible(e);
  return true;
}
