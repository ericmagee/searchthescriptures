/**
 * The builds the operator ordered that work from the moment this version is deployed.
 * Operator, 18:55 CST 12-24: "i never ordered anything swifted off." 19:02 CST: "1.) Bad testimony auto concedes,
 * 2) L4 requirements at every decision and claim moment, 3) bad testimony report to judges".
 *
 * Imported first by the server entry, before the engine. An old value left in the deployment settings does
 * not hold a build back. BUILDS_STOPPED, a list of names, stops single builds without a new version; to go
 * back whole, the version before is deployed.
 */
export const WORKING_BUILDS: readonly string[] = [
  // 1. Bad testimony concedes.
  'KEYSTONE_OWN_WORDS_CONCEDE_ENABLED',
  'CIRCULAR_STEP_DRAFT5_ENABLED',
  'DUAL_READER_CROSS_ROUND_AGREEMENT_ENABLED',
  // 2. Layers at every decision: sent back once, and a decision still without its layers is not entered.
  'JUDGES_LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED',
  'LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED',
  'CLOSE_ENFORCER_LINKS_ENABLED',
  'CLASS2_LINK_QUESTION_ENABLED',
  'COMMIT12_GROUND_A_DRAFT5_ENABLED',
];

export function putBuildsToWork(env: Record<string, string | undefined> = process.env): string[] {
  const stopped = new Set(String(env.BUILDS_STOPPED ?? '').split(/[\s,]+/).filter(Boolean));
  for (const name of WORKING_BUILDS) env[name] = stopped.has(name) ? 'false' : 'true';
  return WORKING_BUILDS.filter(name => !stopped.has(name));
}

putBuildsToWork();
