// Adds verses, words, word map, lexicon and renderings to the simulator's own data. node --experimental-strip-types debate_simulator/add_words.mts <rows.json> <name>
// `rows.json` holds { verses, original_words, kjv_word_map, lexicon, renderings }, read from the live record by hand (MANUAL.md, part 7). It writes material/words_<name>.json.gz; every file words*.json.gz is read at each run.
import { gzipSync } from 'node:zlib';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { SIM_ROOT } from './lib/engine.mts';
const d = JSON.parse(readFileSync(process.argv[2], 'utf8')); const name = process.argv[3]; if (!/^[a-z0-9_-]+$/.test(name || '')) throw new Error('Give a short name in small letters.');
for (const k of ['verses', 'original_words', 'kjv_word_map', 'lexicon', 'renderings']) { if (!Array.isArray(d[k]) || !d[k].length) throw new Error(`${k} is missing or empty`); console.log(`${k}: ${d[k].length}`); }
writeFileSync(join(SIM_ROOT, 'material', `words_${name}.json.gz`), gzipSync(JSON.stringify(d), { level: 9 })); console.log(`material/words_${name}.json.gz`);
