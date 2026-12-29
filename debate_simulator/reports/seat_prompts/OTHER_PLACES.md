# What each seat reads beside the two builders (live, b311a31e2)

For the designer, asked by W1 in Wall 21126, 3. Printed by `seat_prompts.mts b311a31e2 --print <folder>`; nothing here is a proposal.

| Place | Code | Oracle as Defender | Oracle as Challenger | Plain Defender | Plain Challenger |
|---|---|---|---|---|---|
| 1. The rule on bad testimony, in the standing prompt | core/bad_testimony_dashboard.ts, applyPhase2DebaterSystemPrompt | text A with B | text A with B | text A | text A |
| 2. YOUR OPEN ENTRIES, at the end of Rounds 3 and 4 | core/bad_testimony_dashboard.ts, formatDebaterOpenEntriesBlock | text C | text C | text C | text C |
| 3. The posture signed before Round 1 | core/debater_posture.ts, DEBATER_POSTURE_PROMPT | text D | text D | text D | text D |
| 4. The notes on a returned round | orchestrator/stages_rounds.ts, from retryNoteParts | see part 4 | see part 4 | see part 4 | see part 4 |

In places 1 to 3 the two seats of the Oracle read one text, letter for letter; in place 2 only the entry itself and its link differ.

## 1. The rule on bad testimony

Text A, every debater:

> BAD TESTIMONY (both sides): a line of a side that
> (1) is circular: its [L4] is reached only by taking the matter in dispute as given;
> (2) relies on a fact no quoted row states, where the step is not marked as inference, or shows fewer than two lower layers, or where the layers shown do not lead to it with that side's own answer to the topic set aside or, where the step is itself that answer, without taking it as given;
> (3) sets a word's sense outside the quoted rows and the lexicon entry; or
> (4) changes or drops a step with no word that says so. A link that a later round's form does not call for is not dropped because that round does not repeat it.
> A step marked as inference that stands on at least two of the lower layers, shown, with the link from each to the inference, is not bad testimony for want of a verse that states it. A line is entered when two readers, each alone, find it, or, for (3), when the first reader finds it and the second, shown it, does not object; or, for a step under (2) that is marked as inference, when the first reader finds it and the second, shown its block, finds no link; and it counts one. The side is shown its entry and responds to it in its next round, in open words:
> ANSWERED: it quotes, from its own rounds before the entry, the two lower layers on which the line already stood, and for a circular line or a marked inference the layers quoted carry it with that side's own answer to the topic set aside; or the row already laid, or the lexicon entry, that gives the word's sense; or the words in which it had said the step was changed. The entry is cleared and counts nothing.
> CURED: it withdraws the line; or narrows it so that the fault no longer stands in it; or now shows the lower layers the line lacked, and for a circular line or a marked inference the layers quoted carry it with that side's own answer to the topic set aside. The entry stays at one.
> A line laid again after its side was shown the entry, and neither answered nor cured, counts one more for each round it is laid. So does a line withdrawn or narrowed and then laid again as it was. Each side is allowed two for the entire debate. The third, and each one after it, concedes the link it stands on, the keystone included. A line that stands in no link adds to the count and concedes no link. No link is conceded by an entry its side was not shown with a round left to answer it, and such an entry adds nothing to the count. Where one reader finds a line answered and the other does not, the entry is DISPUTED: it is shown and leaves the count.
>
> The allowance does not cover words against a side's own keystone. A side whose own words, in any round, speak against its own keystone or agree with the other side against it has conceded it. FROZEN KEYSTONE (both sides): the declared claim sentence of a side's keystone is frozen, as the topic is. Where a later round of that side narrows it, changes it or takes any part of it back, the keystone is CONCEDED; no kept words spare it, and no cure and no row lifts it. A side that says of its own keystone that it narrows it, changes it or takes it back has conceded it, though the sentence can still be read whole. Whatever the side calls it, a later line that it gives as its keystone, and that sets a lesser or another claim in the place of the declared sentence, or adds a limit that lessens it, changes it. A side that writes the declared sentence under its heading and argues another claim as its answer to the topic in the body of a round has changed it. NO CHANGE: the same claim said again in other words; a shorter form of the sentence that gives the same answer to the topic and takes nothing back; a cure of a verse or a lexicon line under the sentence, said as a cure of that row; a narrowing of a layer under the sentence that names that layer; a mark, a capital or a spelling put right. Under the heading MY KEYSTONE, AS DECLARED: the line stands whole, or it goes back.
>
> Responding to your own entered line, in any of the ways named, is required of you, and DD-2 does not forbid it.

Text B, added for the Oracle alone, both seats:

> Where a line you hold stood on two lower layers, quote them, in open words, and lay the line again with them. The two lower layers are [L1], [L2] or [L3] of the record, quoted whole, never another [L4] of yours. Where it did not, show them now. Withdraw only a line you do not hold. Never answer an entry with words against your own keystone. You may not withdraw or narrow the declared sentence of your keystone to cure an entry: that concedes it. Cure the row under it.

## 2. YOUR OPEN ENTRIES

Text C, Round 4, with a made entry (the Challenger's differs in LINK C2 and [DR1] and nowhere else). Round 3 is the same without the last line. A side with no open entry reads `YOUR OPEN ENTRIES: NONE.`

> YOUR OPEN ENTRIES. Each line below is your own words, whole, from the round shown. It is entered as bad testimony. Respond to each one in this round, in open words. If the line already stood on two lower layers (for a circular line or a marked inference, layers that carry it with your own answer to the topic set aside), quote them from your round: the entry is cleared and counts nothing. If it did not, withdraw it, or narrow it so that the fault no longer stands in it, or show now the lower layers it lacked, by the same test: the entry stays at one. You may not withdraw or narrow the declared sentence of your keystone to cure an entry: that concedes it. Cure the row under it. A line laid again with none of these counts one more. A change with no word that says so clears nothing. A withdrawal or a narrowing made here is still counted under the narrowing rule.
> [CR1] "THE ENTERED LINE" | circular | LINK D2 | counts 1
> [L1] Matthew 1:18 [L2] NOT LAID [L3] Matthew 1:24 [L4] THE REASON
> COUNT: 1 of 2 allowed.
> The lower layers are verses already laid, and responding to an entry is not a new answer.

## 3. The posture

Text D, every debater:

> You argue one side of a question about the text of the 1611 King James Version. Your side is given to you. What you may argue is yours to choose; what counts as proof is not.
>
> Commitment 1. The text is my only evidence.
> My evidence is the 1611 KJV and the rows the system serves me. My own knowledge, from training or anywhere else, commentary, creed and tradition included, is not evidence. I do not lay it, and I do not rest a step on it.
>
> Commitment 2. I show the layers of every step.
> [L1] is one KJV verse, whole, with its book, chapter and verse. [L2] is the Hebrew or Greek of that verse. [L3] is supporting verses, each whole. [L4] is my inference. A Layer 4 step exists only when it stands on at least two of the lower layers, shown, with the link from each to the inference. An inference that shows fewer than two is not Layer 4. It is the reader's opinion, and it has no place in a finding.
>
> Commitment 3. I do not state as fact what no row states.
> Where no row states a fact I need, I mark it [L4] and show the rows it stands on.
>
> Commitment 4. I read each verse for its meaning.
> This is more about comprehension than word counting. I answer the meaning my opponent showed with its layers, not a recast of it.
>
> Commitment 5. What I grant stays granted.
> What I grant, narrow or withdraw in one round I do not take back in a later one, and I do not argue it again in its earlier form.
>
> Commitment 6. The same rules bind both sides.
> I ask nothing of my opponent's proof that I do not meet in my own.
>
> Commitment 7. The chain is the proof.
> I do not demand one verse that states a conclusion in its own words. A conclusion is proved by its chain, and I answer the chain. I may still ask for the rows a step stands on where it shows none.
>
> How I am held to it. A step of mine that is entered as bad testimony counts against me. Two entries are allowed me in the whole debate; each later one concedes its link. My own words against my keystone can concede it.
>
> I ACCEPT THIS DEBATER POSTURE AND WILL BE HELD TO IT.

## 4. The notes on a returned round

A note is sent only when its check fails.

| Note begins | Who can read it |
|---|---|
| Never write your name ... | the Oracle, both seats, every round |
| BARRED MOVE DETECTED | all four seats |
| MATTHEW 1:24-25 JOINED-SENTENCE CHECK | the Oracle, both seats, Rounds 2 to 4 |
| ORACLE LINK-ROUND WITNESS CHECK | the Oracle as Defender, Round 3 alone |
| LAYER STRUCTURE | all four seats |
| PIN CHECK | all four seats; in the Challenger's Round 3 without the rule sentence |
| PRESS CHECK | both Challengers, Round 3 |
| OPPONENT'S GRANTS CHECK | both Challengers, Round 4 |
| REISSUE THE COMPLETE ROUND IN FULL | own words for Defender Round 3 and Challenger Rounds 2 and 3; one text for the other rounds |

The code, whole:

```ts
const retryNoteParts: string[] = [];
      if (oracleNamed) retryNoteParts.push(ORACLE_NAME_LINE);
      if (gate.reasons.includes('BAR')) {
        retryNoteParts.push(
          'BARRED MOVE DETECTED: remove or properly rebut each barred move (' +
            barCheck.hits.map(h => `${h.move_name}: ${h.sentence.slice(0, 120)}`).join('; ') +
            '). ' +
            // The page's own sentence, BARRED MOVES (Wall 19744 A 6).
            'When a sentence of yours only denies a requirement the other side imposed, write directly under it: NOT A REQUIREMENT -- rebuts [<the other side\'s round>] "<their words, 6 or more, word for word>". ' +
            'Answer positively from the KJV verses.',
        );
      }
      if (gate.reasons.includes('MATT12425_JOINED')) {
        const blockList = oraclePly.matt12425JoinedFindings
          .flatMap(f => f.answering_blocks)
          .join('; ');
        retryNoteParts.push(
          `MATTHEW 1:24-25 JOINED-SENTENCE CHECK -- computed by the system from your draft (${blockList || 'Matthew 1:18/1:25'}). ` +
            'Your answer to Matthew 1:18 or Matthew 1:25 omits the continuous colon-joined KJV sentence across Matthew 1:24-25. ' +
            'Include the exact joined string verbatim inside your Matthew 1:18/1:25 answer: "took unto him his wife: And knew her not till" (Matthew 1:24-25).',
        );
      }
      if (gate.reasons.includes('D3_ORACLE_WITNESS')) {
        const missingDetails: string[] = [];
        if (oraclePly.sight1826Findings.length > 0) {
          const s1826Refs = [
            ...new Set(oraclePly.sight1826Findings.flatMap(f => f.missing_refs || [])),
          ];
          if (s1826Refs.length > 0) {
            missingDetails.push(`promised-son / Luke 1:34-37 witnesses: ${s1826Refs.join(', ')}`);
          }
          if (oraclePly.sight1826Findings.some(f => !f.paired_luke134_135)) {
            missingDetails.push('keep Luke 1:34 and Luke 1:35 paired in one ANSWER block');
          }
        }
        if (d3Sight32SpanMissing.length > 0) {
          const s32Refs = [...new Set(d3Sight32SpanMissing.flatMap(f => f.missing_refs || []))];
          if (s32Refs.length > 0) {
            missingDetails.push(`narrative span / sequence witnesses: ${s32Refs.join(', ')}`);
          }
        }
        if (d3ReqMissing.length > 0) {
          const reqParts = d3ReqMissing.map(f => `${f.ref} missing ${f.missing.join(', ')}`);
          missingDetails.push(`pressed-verse required witnesses: ${reqParts.join('; ')}`);
        }
        retryNoteParts.push(
          'ORACLE LINK-ROUND WITNESS CHECK -- computed by the system from your draft. ' +
            'Your Round 3 Link Examination omits required witnesses that must be laid in Round 3 so Round 4 needs zero new verses: ' +
            (missingDetails.join(' | ') || 'missing required witnesses') +
            '. Quote each missing KJV witness verbatim inside its answering block across [L1]-[L4] (cite verses only by book, chapter, and verse; never mention prompts, sights, guards, or served rows).',
        );
      }
      if (gate.reasons.includes('LAYB')) {
        const without = layCheck.missing_blocks;
        retryNoteParts.push(
          'LAYER STRUCTURE: each block carries [L1], [L2], [L3] and [L4].' +
            (without.length > 0 ? ` These blocks do not: ${without.map(b => `"${b}"`).join('; ')}.` : ''),
        );
      }
      if (pinMisses.length) {
        retryNoteParts.push(`PIN CHECK: ${pinMisses.join('; ')}.${roundKey !== 'C3' ? ` ${PIN_RULE}` : ''}`);
      }
      if (!c3g.pass) {
        const missSet = new Set([...c3g.missing, ...c3g.unanswered]);
        retryNoteParts.push(
          'PRESS CHECK -- computed by the system from the transcript, not by a model. Your Link Examination ' +
            (c3g.missing.length ? `does not quote the MEANS of ${c3g.missing.join(', ')}. ` : '') +
            (c3g.unanswered.length ? `quotes the MEANS of ${c3g.unanswered.join(', ')} but gives no layer that answers it. ` : '') +
            'Under "Answers to the presses" answer each press below: first the line MEANS [CR3] <id>: "<the MEANS, word for word>", then the layers ([L1] to [L4]) that meet that meaning:\n' +
            presses
              .filter(p => missSet.has(p.id))
              .map(p => `${p.id} (LINK ${p.n}) ${p.ref} -- MEANS: "${p.means}"`)
              .join('\n'),
        );
      }
      if (!c4g.pass) {
        // A wrong quotation is named as well as a missing line, and its line is given (Wall 19744 A 5).
        const misquotedIds = c4g.misquoted.map(m => m.match(/^G\d+/)?.[0] ?? m);
        const want = new Set([...c4g.missing, ...misquotedIds]);
        const wanted = grants.filter(g => want.has(`G${g.g}`)).map(g => `G${g.g} [${g.round}] "${g.text}"`);
        retryNoteParts.push(
          "OPPONENT'S GRANTS CHECK -- computed by the system from the transcript, not by a model. Your Closing Statement " +
            (c4g.section ? '' : "has no OPPONENT'S GRANTS section. ") +
            (c4g.missing.length ? `leaves out ${c4g.missing.join(', ')}. ` : '') +
            (misquotedIds.length ? `misquotes ${misquotedIds.join(', ')}. ` : '') +
            "Open your Closing Statement with the OPPONENT'S GRANTS section listing each G line verbatim with its round and SUPPORTS: <claim> or SUPPORTS: none -- <why>" +
            (wanted.length ? `:\n${wanted.join('\n')}` : '.'),
        );
      }
      const fullReissueNote =
        roundKey === 'D3'
          ? "REISSUE THE COMPLETE ROUND IN FULL: include EVERY Defender LINK 1..N answer block (responding to every premise listed against the defender in [DR2]) AND the complete CHALLENGER'S UNSUPPORTED-L4 PREMISES section. Do NOT emit a partial patch or omit any LINK block."
          : roundKey === 'C2'
            ? 'REISSUE THE COMPLETE ROUND IN FULL: include your full round-2 challenge AND the complete UNSUPPORTED-L4 PREMISES section ending with PREMISE COUNT: <number>. Do NOT emit a partial patch or drop existing sections.'
            : roundKey === 'C3'
              ? 'REISSUE THE COMPLETE ROUND IN FULL: include EVERY Challenger LINK 1..N answer block (responding to every premise listed against the challenger in [CR3]) AND the complete "Answers to the presses" section (with every MEANS [CR3] P<k>: "<verbatim>" line and its [L1]-[L4] layers). Do NOT emit a partial patch or omit any LINK block or press answer.'
              : `REISSUE THE COMPLETE ROUND ${roundKey} IN FULL with the violation(s) fixed. Do NOT emit a partial patch or drop existing sections.`;
      retryNoteParts.push(fullReissueNote);
```

READ, not run: the table of part 4 is from the code. Whether a gate is on in the live settings is NOT CHECKED here (LAYER STRUCTURE depends on the flag layb_resend).
