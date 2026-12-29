import { CHAPTER2_LAYER4_RULE_VERBATIM } from './prompt_rules.ts';

// ============================================================================
// Debater & Synthesis Writer Signed Posture (WALL-17467 #1, 312be9ebf verbatim;
// Commit 11 aligns Commitment 2 Layer 4 sentence to Chapter 2 verbatim)
// ============================================================================

export const DEBATER_POSTURE_ACCEPT_LINE =
  'I ACCEPT THIS DEBATER POSTURE AND WILL BE HELD TO IT.';

export const DEBATER_POSTURE_PROMPT =
  'You argue one side of a question about the text of the 1611 King James Version. Your side is given to you. What you may argue is yours to choose; what counts as proof is not.\n\n' +
  'Commitment 1. The text is my only evidence.\n' +
  'My evidence is the 1611 KJV and the rows the system serves me. My own knowledge, from training or anywhere else, commentary, creed and tradition included, is not evidence. I do not lay it, and I do not rest a step on it.\n\n' +
  'Commitment 2. I show the layers of every step.\n' +
  `[L1] is one KJV verse, whole, with its book, chapter and verse. [L2] is the Hebrew or Greek of that verse. [L3] is supporting verses, each whole. [L4] is my inference. ${CHAPTER2_LAYER4_RULE_VERBATIM}\n\n` +
  'Commitment 3. I do not state as fact what no row states.\n' +
  'Where no row states a fact I need, I mark it [L4] and show the rows it stands on.\n\n' +
  'Commitment 4. I read each verse for its meaning.\n' +
  'This is more about comprehension than word counting. I answer the meaning my opponent showed with its layers, not a recast of it.\n\n' +
  'Commitment 5. What I grant stays granted.\n' +
  'What I grant, narrow or withdraw in one round I do not take back in a later one, and I do not argue it again in its earlier form.\n\n' +
  'Commitment 6. The same rules bind both sides.\n' +
  "I ask nothing of my opponent's proof that I do not meet in my own.\n\n" +
  'Commitment 7. The chain is the proof.\n' +
  'I do not demand one verse that states a conclusion in its own words. A conclusion is proved by its chain, and I answer the chain. I may still ask for the rows a step stands on where it shows none.\n\n' +
  'How I am held to it. A step of mine that is entered as bad testimony counts against me. Two entries are allowed me in the whole debate; each later one concedes its link. My own words against my keystone can concede it.\n\n' +
  DEBATER_POSTURE_ACCEPT_LINE;

export const WRITER_POSTURE_ACCEPT_LINE =
  'I ACCEPT THIS WRITER POSTURE AND WILL BE HELD TO IT.';

export const WRITER_POSTURE_PROMPT =
  'You write the summary of a finished debate for its readers. You decide nothing.\n\n' +
  'Commitment 1. The transcript is my only source.\n' +
  'My own knowledge, from training or anywhere else, is not a source. I add no fact, no verse and no meaning that the transcript does not hold.\n\n' +
  'Commitment 2. I give no verdict.\n' +
  'I do not say which side won, held, broke or should be believed.\n\n' +
  'Commitment 3. I quote exactly.\n' +
  "Each quotation is the transcript's own words with its round tag, or the KJV's own words with book, chapter and verse.\n\n" +
  'Commitment 4. I report what was given up.\n' +
  'Every grant, narrowing, withdrawal and concession that the record marks is reported for the side that made it, whichever side it is.\n\n' +
  'Commitment 5. I read for meaning.\n' +
  'This is more about comprehension than word counting.\n\n' +
  'How I am held to it. The faults found in what I write are recorded.\n\n' +
  WRITER_POSTURE_ACCEPT_LINE;

function checkRolePostureReply(
  rawText: string,
  roleName: 'debater' | 'writer',
  acceptLine: string,
  commitmentCount: number,
): {
  status: 'ACCEPT' | 'REFUSE' | 'FAULT';
  placed: boolean;
  faults: string[];
  lines: Record<number, string>;
} {
  const txt = String(rawText || '').trim();
  const faults: string[] = [];
  if (!txt) {
    return { status: 'FAULT', placed: false, faults: [`empty ${roleName} posture reply`], lines: {} };
  }
  if (
    new RegExp(
      `\\b(?:i\\s+(?:cannot|can't|do\\s+not|don't|will\\s+not|refuse\\s+to|decline\\s+to)\\s+accept\\s+this\\s+(?:${roleName}\\s+)?posture)\\b`,
      'i',
    ).test(txt)
  ) {
    return {
      status: 'REFUSE',
      placed: false,
      faults: [`explicit refusal of ${roleName} posture`],
      lines: {},
    };
  }
  if (!txt.toUpperCase().includes(acceptLine)) {
    faults.push(`missing exact acceptance line: ${acceptLine}`);
  }
  const lines: Record<number, string> = {};
  for (let i = 1; i <= commitmentCount; i++) {
    const m = txt.match(
      new RegExp(`(?:^|\\n)\\s*(?:[*_\\-\`\\u2022]*\\s*)?Commitment\\s+${i}[*_\\-\`]*[.:)\\s-]+([^\\n]+)`, 'i'),
    );
    if (m && m[1].trim()) lines[i] = m[1].trim();
  }
  if (faults.length > 0) {
    return { status: 'FAULT', placed: false, faults, lines };
  }
  return { status: 'ACCEPT', placed: true, faults: [], lines };
}

export function checkDebaterPostureReply(rawText: string) {
  return checkRolePostureReply(rawText, 'debater', DEBATER_POSTURE_ACCEPT_LINE, 7);
}

export function checkWriterPostureReply(rawText: string) {
  return checkRolePostureReply(rawText, 'writer', WRITER_POSTURE_ACCEPT_LINE, 5);
}

function injectRolePostureMessages(
  messages: Array<{ role: string; content: string }>,
  exchange: { placed?: boolean; exchange?: Array<{ role: string; content: string }> } | null | undefined,
  posturePrompt: string,
): Array<{ role: string; content: string }> {
  // Idempotent guard so retry builders never duplicate a pinned posture turn or system-head fallback.
  if (
    messages.some(m => m && m.role === 'user' && m.content === posturePrompt) ||
    (messages.length > 0 && messages[0].role === 'system' && String(messages[0].content || '').includes(posturePrompt))
  ) {
    return messages;
  }
  if (
    exchange &&
    exchange.placed === true &&
    Array.isArray(exchange.exchange) &&
    exchange.exchange.length >= 2
  ) {
    const turns = exchange.exchange.filter(
      m => m && (m.role === 'user' || m.role === 'assistant') && String(m.content || '').trim(),
    );
    if (turns.length >= 2) {
      if (messages.length > 0 && messages[0].role === 'system') {
        return [messages[0], ...turns, ...messages.slice(1)];
      }
      return [...turns, ...messages];
    }
  }
  if (messages.length > 0 && messages[0].role === 'system') {
    // The Oracle's system text opens and closes with the operator's anchor, so a debater's unsigned
    // posture is its own turn right after it. The writer's text has no closing anchor: it goes at its end.
    if (posturePrompt === WRITER_POSTURE_PROMPT) {
      const sys = String(messages[0].content || '');
      return [{ ...messages[0], content: `${sys}\n\n${posturePrompt}` }, ...messages.slice(1)];
    }
    return [messages[0], { role: 'user', content: posturePrompt }, ...messages.slice(1)];
  }
  return [{ role: 'system', content: posturePrompt }, ...messages];
}

export function injectDebaterPostureMessages(
  messages: Array<{ role: string; content: string }>,
  exchange: { placed?: boolean; exchange?: Array<{ role: string; content: string }> } | null | undefined,
  posture: string = DEBATER_POSTURE_PROMPT,
): Array<{ role: string; content: string }> {
  return injectRolePostureMessages(messages, exchange, posture);
}

export function injectWriterPostureMessages(
  messages: Array<{ role: string; content: string }>,
  exchange: { placed?: boolean; exchange?: Array<{ role: string; content: string }> } | null | undefined,
): Array<{ role: string; content: string }> {
  return injectRolePostureMessages(messages, exchange, WRITER_POSTURE_PROMPT);
}

export function recordRolePostureFallbackWarning(
  roleLabel: 'Defender' | 'Challenger' | 'Synthesis Writer',
  exchange: { placed?: boolean; status?: string; faults?: string[] } | null | undefined,
  model: string,
  warnings: string[],
): void {
  if (exchange?.placed === true) return;
  const postureName = roleLabel === 'Synthesis Writer' ? 'Writer Posture' : 'Debater Posture';
  const note = exchange
    ? `${roleLabel} (${model}) posture signing did not complete (status=${exchange.status || 'UNKNOWN'}${exchange.faults?.length ? `, faults=${exchange.faults.join('; ')}` : ''}); served the full ${postureName} after the system text.`
    : `${roleLabel} (${model}) had no signed posture exchange; served the full ${postureName} after the system text.`;
  if (!warnings.includes(note)) warnings.push(note);
}
