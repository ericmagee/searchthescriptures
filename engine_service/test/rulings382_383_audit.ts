import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SRC_ROOT = path.resolve(__dirname, '..', 'src');

export interface AuditViolation {
  file: string;
  line: number;
  pattern: string;
  snippet: string;
}

export interface AuditResult {
  ok: boolean;
  scanned_files: string[];
  allowlisted_notes: Array<{ file: string; line: number; note: string }>;
  violations: AuditViolation[];
}

const FORBIDDEN_PATTERNS: Array<{ name: string; re: RegExp }> = [
  { name: 'drift_guards', re: /\bdrift_guards\b/i },
  { name: 'kb_sights', re: /\bkb_sights\b/i },
  { name: 'kb_conclusions', re: /\bkb_conclusions\b/i },
  { name: 'sight_citation', re: /\bSight\s+\d+\b/ },
  { name: 'conclusion_citation', re: /\bConclusion\s*#/ },
  { name: 'dg_prefix', re: /\bDG-\d+\b/i },
];

function walkTsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) out.push(...walkTsFiles(full));
    else if (ent.isFile() && ent.name.endsWith('.ts')) out.push(full);
  }
  return out.sort();
}

export function auditRulings382And383(): AuditResult {
  const files = walkTsFiles(SRC_ROOT);
  const violations: AuditViolation[] = [];
  const allowlisted_notes: Array<{ file: string; line: number; note: string }> = [];

  for (const abs of files) {
    const rel = path.relative(path.resolve(__dirname, '..'), abs).replace(/\\/g, '/');
    const lines = fs.readFileSync(abs, 'utf8').split(/\r?\n/);
    lines.forEach((lineText, idx) => {
      const lineNo = idx + 1;
      for (const { name, re } of FORBIDDEN_PATTERNS) {
        if (!re.test(lineText)) continue;
        // Pre-existing rule clause in live 90b28664 Assume Check Build ASK-prompt: "...never as a missing row (DG-61)..."
        // Contains zero drift guard text or corpus data; required verbatim for byte-for-byte §27 parity.
        if (
          rel === 'src/handlers/assume_check_build.ts' &&
          name === 'dg_prefix' &&
          lineText.includes('never as a missing row (DG-61)') &&
          !lineText.includes('drift_guards')
        ) {
          allowlisted_notes.push({
            file: rel,
            line: lineNo,
            note: 'Pre-existing parenthetical rule reference (DG-61) inside live ASSUME_CHECK_PROMPT; zero guard/corpus content',
          });
          continue;
        }
        violations.push({
          file: rel,
          line: lineNo,
          pattern: name,
          snippet: lineText.trim().slice(0, 140),
        });
      }
    });
  }

  return {
    ok: violations.length === 0,
    scanned_files: files.map(f => path.relative(path.resolve(__dirname, '..'), f).replace(/\\/g, '/')),
    allowlisted_notes,
    violations,
  };
}

const isEntrypoint =
  Boolean(process.argv[1]) && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isEntrypoint) {
  const res = auditRulings382And383();
  console.log(JSON.stringify(res, null, 2));
  process.exit(res.ok ? 0 : 1);
}
