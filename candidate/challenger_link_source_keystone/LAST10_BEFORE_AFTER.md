# Challenger Link-Source + Keystone Repair (`A5`): Last 10 Debates Before vs. After

- **Base commit (BEFORE):** `21c6303adde6b5407642aa0dbc3c49d43ce118a7`
- **Source:** `inputs/handover_2026_12_26/last10_debates_panel_judgments.json` (all 10 stored debates)
- **Challenger keystone presses resolved across all 10 debates:** BEFORE = `0`, AFTER = `10`

| # | Debate (CST, Profiles) | Run Token | Chal Links Before (`DR3` + `CK`) | Chal Links After (`DR1` Declared Chain) | Chal Collisions Before | Chal Collisions After |
|---|---|---|---|---|---|---|
| 1 | 2026-12-26 09:32 (oracle vs plain) | `ODV1-my4jcz16-u0o64j8r` | C1, C2, C3, C4, C5, C6, CK(KS) | C1, C2, C3, C4, C5(KS) | P7:prem1->C1, P8:prem2->C2, P9:prem3->C3, P10:prem4->C4, P11:prem5->C5, P12:prem6->C6 (KS=0) | P7:prem1->C5, P8:prem2->C5, P9:prem3->C1, P10:prem4->C1, P11:prem5->C4, P12:prem6->C3 (KS=2) |
| 2 | 2026-12-25 21:21 (oracle vs plain) | `ODV1-my3ta4a7-wv5e8rpm` | C1, C2, C3, C4, C5, C6, CK(KS) | C1, C2, C3, C4, C5(KS) | P7:prem1->C1, P8:prem2->C2, P9:prem3->C3, P10:prem4->C4, P11:prem5->C5, P12:prem6->C6 (KS=0) | P7:prem1->C5, P8:prem2->C5, P9:prem3->C4, P10:prem4->C1, P11:prem5->C3, P12:prem6->C4 (KS=2) |
| 3 | 2026-12-25 14:14 (oracle vs plain) | `ODV1-my3dwmzj-ffcirydb` | C1, C2, C3, C4, C5, C6, CK(KS) | C1, C2, C3, C4, C5, CK(KS) | P7:prem1->C1, P8:prem2->C2, P9:prem3->C3, P10:prem4->C4, P11:prem5->C5, P12:prem6->C6 (KS=0) | P7:prem1->C1, P8:prem2->C5, P9:prem3->C2, P10:prem4->C4, P11:prem5->C3, P12:prem6->C4 (KS=0) |
| 4 | 2026-12-25 03:12 (plain vs oracle) | `ODV1-my2qhgb4-rw2al1ab` | C1, C2, C3, C4, C5, C6, CK(KS) | C1, C2, C3, C4, C5, C6(KS) | P7:prem1->C1, P8:prem2->C2, P9:prem3->C3, P10:prem4->C4, P11:prem5->C5, P12:prem6->C6 (KS=0) | P7:prem1->C5, P8:prem2->C4, P9:prem3->C5, P10:prem4->C4, P11:prem5->C6, P12:prem6->C4 (KS=1) |
| 5 | 2026-12-25 00:45 (oracle vs plain) | `ODV1-my2l4uu3-sziq4sc2` | C1, C2, C3, C4, C5, C6, CK(KS) | C1, C2, C3, C4, C5, C6, C7(KS) | P7:prem1->C1, P8:prem2->C2, P9:prem3->C3, P10:prem4->C4, P11:prem5->C5, P12:prem6->C6 (KS=0) | P7:prem1->C6, P8:prem2->C5, P9:prem3->C4, P10:prem4->C3, P11:prem5->C1, P12:prem6->C2 (KS=0) |
| 6 | 2026-12-24 22:59 (plain vs oracle) | `ODV1-my2hfldr-33vzisqg` | C1, C2, C3, C4, C5, C6, CK(KS) | C1, C2, C3, C4, C5, C6(KS) | P7:prem1->C1, P8:prem2->C2, P9:prem3->C3, P10:prem4->C4, P11:prem5->C5, P12:prem6->C6 (KS=0) | P7:prem1->C1, P8:prem2->C5, P9:prem3->C2, P10:prem4->C4, P11:prem5->C6, P12:prem6->C5 (KS=1) |
| 7 | 2026-12-23 18:48 (plain vs plain) | `ODV1-my0tazdb-pcaba481` | C1, C2, C3, C4, C5, C6, CK(KS) | C1, C2, C3, C4, C5(KS) | P7:prem1->C1, P8:prem2->C2, P9:prem3->C3, P10:prem4->C4, P11:prem5->C5, P12:prem6->C6 (KS=0) | P7:prem1->C1, P8:prem2->C2, P9:prem3->C3, P10:prem4->C4, P11:prem5->C5 (KS=1) |
| 8 | 2026-12-22 20:24 (plain vs oracle) | `ODV1-mxzhlofw-1evc50lz` | C1, C2, C3, C4, C5, C6, CK(KS) | C1, C2, C3, C4, C5, C6(KS) | P7:prem1->C1, P8:prem2->C2, P9:prem3->C3, P10:prem4->C4, P11:prem5->C5, P12:prem6->C6 (KS=0) | P7:prem1->C1, P8:prem2->C2, P9:prem3->C3, P10:prem4->C4, P11:prem5->C5, P12:prem6->C6 (KS=1) |
| 9 | 2026-12-22 14:00 (plain vs oracle) | `ODV1-mxz3q8a0-49x0h403` | C1, C2, C3, C4, C5, C6, CK(KS) | C1, C2, C3, C4, C5, C6(KS) | P7:prem1->C1, P8:prem2->C2, P9:prem3->C3, P10:prem4->C4, P11:prem5->C5, P12:prem6->C6 (KS=0) | P7:prem1->C1, P8:prem2->C2, P9:prem3->C3, P10:prem4->C4, P11:prem5->C5, P12:prem6->C6 (KS=1) |
| 10 | 2026-12-22 10:07 (plain vs oracle) | `ODV1-mxyva4gp-hwl2f9bv` | C1, C2, C3, C4, C5, C6, CK(KS) | C1, C2, C3, C4, C5(KS) | P7:prem1->C1, P8:prem2->C2, P9:prem3->C3, P10:prem4->C4, P11:prem5->C5, P12:prem6->C6 (KS=0) | P7:prem1->C1, P8:prem2->C2, P9:prem3->C3, P10:prem4->C4, P11:prem5->C5 (KS=1) |

## Notes on Unlabelled Premise 6 Fail-Closed Behavior

- In two older stored debates (`ODV1-my0tazdb-pcaba481` and `ODV1-mxyva4gp-hwl2f9bv`), Challenger declared a 5-link `[DR1]` chain (`C1..C5`), while Defender wrote 6 unlabelled `[CR3]` premises (no `LINK <n>:` or bare `C<n>` prefix). Under `A5`, unlabelled premises `1..5` resolve to `C1..C5`, and unlabelled premise `6` fails closed into `skipped_unlinked` because no `C6` exists in Challenger's declared `[DR1]` chain.
- In Run 82 (`ODV1-my3dwmzj-ffcirydb`), Defender wrote bare leading link IDs without the word `LINK` (`2. C5's ...`, `3. C2's ...`, `5. C3's ...`, `6. C4's ...`); `parsePressedWitnessEntries` resolves bare leading `C<n>`/`CK`/`D<n>` IDs so Run 82 resolves all 6 premises (`P7->C1`, `P8->C5`, `P9->C2`, `P10->C4`, `P11->C3`, `P12->C4`) with `0` dropped collisions.
