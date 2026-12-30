/** After Round 4: the two Dashboard readers, each alone, on every line in which a side takes something back (Wall 20318 E). */
import { buildKeystoneVsGrantsEntries } from '../core/bad_testimony_dashboard.ts';
import type { BadTestimonyDashboardConfig, BadTestimonyKeystoneGrantsEntry, Phase2LedgerEntry } from '../core/bad_testimony_dashboard.ts';
import type { CanonicalChecklist } from '../core/verdict_ledger.ts';
import { stepRuleOnFor } from '../core/withdrawn_step.ts';
import { joinStepReadings, parseStepReply, stepReadersPage, stepFaultsOfReader, stepReadersSystemPrompt } from '../core/withdrawn_step_entry.ts';
import { nullKeystones } from '../core/frozen_keystone.ts';
import type { StepEntry, StepLine, StepPage, StepReading, StepSideState, StepsTakenBack } from '../core/withdrawn_step_entry.ts';
import { callDashboardModelWithRetry } from './stages_dashboard.ts';
import type { DashboardModelCallSpec } from './stages_dashboard.ts';
import type { CallCostEntry, DebateCheckpoint, OrchestratorTransports } from './types.ts';

/** The numbered lines of a side's own words, as the report holds them. */
export const stepLinesOf = (ke: BadTestimonyKeystoneGrantsEntry): StepLine[] =>
  [...ke.grants, ...ke.other_side_called_grants].map(g => ({ num: g.num, round: g.round, quote: g.quote })).sort((a, b) => a.num - b.num);

/** GLM once ran to the end of the step (442 s). Held to this, a fresh attempt still fits in the 700 s of the step. */
export const STEP_FIRST_ATTEMPT_MS = 330_000;

export async function readStepsTakenBack(p: {
  cp: DebateCheckpoint;
  transports: OrchestratorTransports;
  cfg: BadTestimonyDashboardConfig;
  ledger: Phase2LedgerEntry[];
  keystoneGrantsEntries: BadTestimonyKeystoneGrantsEntry[];
  checklist: CanonicalChecklist | null | undefined;
  rounds: Record<string, string | undefined>;
  addedCosts: CallCostEntry[];
  warnings: string[];
  stepDeadlineMs: number;
}): Promise<StepsTakenBack> {
  const system = stepReadersSystemPrompt();
  const readers: Array<Omit<DashboardModelCallSpec, 'stage' | 'userPrompt'> & { label: string }> = [
    {
      label: 'GLM', role: 'ADMIN_STEP1', seat: 'btd_admin', model: p.cfg.adminModel, fam: p.cfg.adminFam, maxTokens: p.cfg.adminMaxTokens,
      temperature: p.cfg.adminTemperature, timeoutMs: p.cfg.adminTimeoutMs, stream: p.cfg.adminFam === 'zai', systemPrompt: system, requiredArrayKey: 'items',
      firstAttemptMs: STEP_FIRST_ATTEMPT_MS,
    },
    {
      label: 'LUNA', role: 'BACKUP_STEP1', seat: 'btd_backup', model: p.cfg.backupModel, fam: p.cfg.backupFam, maxTokens: p.cfg.backupMaxCompletionTokens,
      temperature: null, timeoutMs: p.cfg.backupTimeoutMs, stream: false, systemPrompt: system, requiredArrayKey: 'items',
    },
  ];
  const nulls = nullKeystones(p.cp);
  const out: StepsTakenBack = {};
  // The report shows no line of a side whose keystone is NULL. It is still asked about its other links, as any side (Wall 20799, 5).
  const whole = p.keystoneGrantsEntries.some(ke => ke.null_line) ? buildKeystoneVsGrantsEntries(p.rounds, p.checklist) : [];
  await Promise.all(
    p.keystoneGrantsEntries.filter(ke => stepRuleOnFor(ke.side)).map(async ke => {
      const page: StepPage = {
        topic: String(p.cp.request?.topic || ''),
        side: ke.side,
        rounds: p.rounds,
        links: (ke.side === 'DEFENDER' ? p.checklist?.defender_links : p.checklist?.challenger_links) || [],
        lines: stepLinesOf((ke.null_line && whole.find(w => w.side === ke.side)) || ke),
        ledger: p.ledger,
      };
      if (page.lines.length === 0 || page.links.length === 0) {
        out[ke.side] = { side: ke.side, status: 'NO_LINES', entered: [], disputed: [], cures: [], not_read: [] };
        return;
      }
      const answers: NonNullable<StepSideState['answers']> = [];
      const read = async ({ label, ...reader }: (typeof readers)[number]): Promise<StepReading[] | null> => {
        const ask = async (stage: string, userPrompt: string, maxAttempts?: number): Promise<StepReading[] | null> => {
          const res = await callDashboardModelWithRetry(p.cp, p.transports, { ...reader, stage, userPrompt, ...(maxAttempts ? { maxAttempts } : {}) }, p.addedCosts, p.stepDeadlineMs, p.warnings);
          answers.push({ stage, record: res.record });
          return res.record.attempt_status === 'OK' ? parseStepReply(res.parsedObj) : null;
        };
        const stage = `STEP_TAKEN_BACK_${ke.side}_${label}`;
        const given = await ask(stage, stepReadersPage(page));
        if (!given) return null;
        const lacks = new Map<number, string>();
        for (const line of page.lines) {
          const faults = stepFaultsOfReader(given, line, page);
          if (faults.length > 0) lacks.set(line.num, faults.join(' '));
        }
        if (lacks.size === 0) return given;
        // One return, for these lines alone. A line that comes back replaces its first answer; the others stay.
        const again = (await ask(`${stage}_RETURN`, stepReadersPage(page, lacks), 1)) || [];
        const back = new Set(again.map(r => r.num).filter(n => lacks.has(n)));
        return [...given.filter(r => !back.has(r.num)), ...again.filter(r => back.has(r.num))];
      };
      const [first, second] = await Promise.all(readers.map(read));
      if (!first || !second) {
        out[ke.side] = { side: ke.side, status: 'INCOMPLETE', entered: [], disputed: [], cures: [], not_read: [], answers };
        return;
      }
      const joined = joinStepReadings(page, first, second);
      // A NULL keystone is not evaluated: a step taken back under it is neither entered nor printed.
      const counted = (e: StepEntry): boolean => !nulls.some(k => k.side === ke.side && k.ids.some(id => id.toUpperCase() === e.link_id));
      out[ke.side] = { ...joined, entered: joined.entered.filter(counted), disputed: joined.disputed.filter(counted), cures: joined.cures.filter(counted), answers };
    }),
  );
  return out;
}
