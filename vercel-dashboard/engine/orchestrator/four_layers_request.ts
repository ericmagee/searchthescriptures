/**
 * The one door through which a request to a judge, a reader or an enforcer goes out while no layer may be skipped:
 * it puts in the words of `fourLayersWords` and the served sheet of the verses that the request names.
 */
import {
  fourLayersWords,
  numbersNamed,
  numbersOfVerse,
  rememberVerseWords,
  rememberWords,
  servedSheet,
  verseIsKnown,
  wordIsKnown,
} from '../core/original_words.ts';
import { dataIntegrityEnabled, integrityWords } from '../core/data_integrity.ts';
import { extractAllCanonicalKjvRefs } from '../core/panel_pipeline.ts';
import { fourLayersRequired } from '../core/readers_layers_rule.ts';
import { expandVerseRangesInText } from '../core/verdict_ledger.ts';
import type { OrchestratorTransports, VerseRef } from './types.ts';

/**
 * Not touched: the check of an OVERRIDE, which goes out as it was tested; the debaters' rounds and what debaters, readers and the writer sign, the synthesis, and the two keystone
 * questions, whose form passed its paid test with its own marks (Wall 18393 B 10).
 */
const NOT_TOUCHED = /^(?:ROUND_|ACCEPT_|SYNTHESIS$|ORDER7_|.*_OVERRIDE_CHECK_)/;
/** The agreement of the judges and of the enforcers: the words are put in, and no sheet. */
const SIGNED_BY_JUDGES = /^ACCEPT_(?:ENFORCER_)?POSTURE(?:_RETURN)?$/;
const ASKS_LAYERS = /`l2`|"l2"|\[L2\] (?:<|the Hebrew|Hebrew\/Greek)/;
/** A message that lays the record before the model; a posture to be signed names verses too, and gets no sheet. */
const HOLDS_RECORD = /(?:CR|DR)[1-4]/;
/** The enforcers are given the rounds in their system message, under this heading. */
const ROUNDS_IN_SYSTEM = /^DEBATE ROUNDS \(cached full record/m;
const POSTURE = /^(?:ENFORCER |READER )?POSTURE FOR ACCEPTANCE/;
/** The two readers keep the sheet with the dictionary rows that they have (Wall 18405 B 3). */
const READERS_SHEET = /=====* SERVED LEXICON SHEET|^SERVED LEXICON SHEET:|SERVED LEXICON SHEET \(deduplicated/m;

type Msg = { role: string; content: string };

export async function fourLayersMessages(messages: Msg[], db: OrchestratorTransports['db']): Promise<Msg[]> {
  const out = messages.map(m => (m.role === 'assistant' ? m : { ...m, content: fourLayersWords(m.content) }));
  if (!out.some(m => m.role !== 'assistant' && ASKS_LAYERS.test(m.content))) return out;
  if (messages.some(m => READERS_SHEET.test(m.content))) return out;
  const given = new Set<string>();
  const byMessage = out.map((m, i) => {
    // The text before the change is read, so that a later step of the same conversation gives the same sheet.
    const text = messages[i].content;
    const holds = m.role === 'user' ? HOLDS_RECORD.test(text) && !POSTURE.test(text) : m.role === 'system' && ROUNDS_IN_SYSTEM.test(text);
    if (!holds) return null;
    const refs: Array<VerseRef & { key: string; label: string }> = [];
    for (const r of extractAllCanonicalKjvRefs(expandVerseRangesInText(messages[i].content))) {
      if (given.has(r.key)) continue;
      given.add(r.key);
      refs.push({ book: r.book, chapter: r.chapter, verse: r.verse, key: r.key, label: `${r.book} ${r.chapter}:${r.verse}` });
    }
    return refs;
  });
  await learnWords(byMessage.flatMap(r => r || []), byMessage.map((refs, i) => (refs ? messages[i].content : '')).join('\n'), db);
  const wordsGiven = new Set<string>();
  return out.map((m, i) => {
    const refs = byMessage[i];
    const sheet = refs ? servedSheet(refs.map(r => r.label), messages[i].content, wordsGiven) : '';
    return sheet ? { ...m, content: `${m.content}\n\n${sheet}` } : m;
  });
}

type KeyedRef = VerseRef & { key: string };

/** Reads the Hebrew and Greek words of the verses and of the numbers a text names, each once in a process. */
async function learnWords(refs: KeyedRef[], text: string, db: OrchestratorTransports['db']): Promise<void> {
  const wanted = refs.filter(r => !verseIsKnown(r.key));
  if (wanted.length > 0 && db?.readOriginalWords) {
    const rows = await db.readOriginalWords(wanted.map(({ book, chapter, verse }) => ({ book, chapter, verse })));
    rememberVerseWords(wanted.map(r => r.key.toLowerCase()), rows);
  }
  const numbers = new Set<string>();
  for (const n of [...refs.flatMap(r => numbersOfVerse(r.key)), ...numbersNamed(text)]) if (!wordIsKnown(n)) numbers.add(n);
  if (numbers.size > 0) {
    const list = [...numbers];
    const [lx, rend] = await Promise.all([
      db?.readLexiconWords ? db.readLexiconWords(list) : Promise.resolve([]),
      db?.readKjvRenderings
        ? db.readKjvRenderings(list).catch((err: unknown) => {
            console.warn(`[debate-engine-ts] KJV RENDERINGS NOT READ: ${err instanceof Error ? err.message : String(err)}`);
            return [];
          })
        : Promise.resolve([]),
    ]);
    rememberWords(lx, rend);
  }
}

/** Before the layers of a side are read: the words of its verses, where an [L2] of it gives a word without its number. */
export async function learnWordsOfRounds(texts: string[], db: OrchestratorTransports['db']): Promise<void> {
  const text = texts.join('\n');
  if (![...text.matchAll(/\[L2\]([^[]*)/g)].some(m => numbersNamed(m[1]).length === 0)) return;
  try {
    await learnWords(extractAllCanonicalKjvRefs(expandVerseRangesInText(text)), text, db);
  } catch (err) {
    console.warn(`[debate-engine-ts] WORDS OF THE ROUND NOT READ: ${err instanceof Error ? err.message : String(err)}`);
  }
}

const wrapped = new WeakMap<object, OrchestratorTransports>();

export function withFourLayers(transports: OrchestratorTransports): OrchestratorTransports {
  if (!fourLayersRequired() || !transports.llm) return transports;
  const before = wrapped.get(transports);
  if (before) return before;
  const llm = transports.llm;
  const next: OrchestratorTransports = {
    ...transports,
    llm: Object.assign(Object.create(Object.getPrototypeOf(llm)), llm, {
      call: async (req: Parameters<typeof llm.call>[0]) => {
        // The words of data integrity go to every seat last, the debaters' own page and what each seat signs included.
        const send = (messages: Msg[]) =>
          llm.call({
            ...req,
            messages:
              dataIntegrityEnabled() && !req.stage.startsWith('ORDER7_')
                ? messages.map(m => (m.role === 'assistant' ? m : { ...m, content: integrityWords(m.content) }))
                : messages,
          });
        const inWords = () => req.messages.map(m => (m.role === 'assistant' ? m : { ...m, content: fourLayersWords(m.content) }));
        if (SIGNED_BY_JUDGES.test(req.stage)) return send(inWords());
        if (NOT_TOUCHED.test(req.stage)) return send(req.messages);
        let messages = req.messages;
        try {
          messages = await fourLayersMessages(req.messages, transports.db);
        } catch (err) {
          console.warn(`[debate-engine-ts] SERVED SHEET NOT READ (${req.stage}): ${err instanceof Error ? err.message : String(err)}`);
          messages = inWords();
        }
        return send(messages);
      },
    }),
  };
  wrapped.set(transports, next);
  wrapped.set(next, next);
  return next;
}
