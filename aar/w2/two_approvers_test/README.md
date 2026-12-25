# Test of the two approvers of an override

Waits for the operator's release. Nothing has been paid. Nothing here is live. Pass mark: Wall 19184 A 3 with 19187 A.

Each case goes through the built code whole (`approveOverrides`): the form check, the page, the Dashboard admin with its
stand-in, the Enforcer, and the one second ask. The models and their settings are those the engine gives. No mark is written.

## The form of a case
`{"cases":[{...}]}`, each:
- `id`; `debate`: one of `1221_2231`, `1222_2024`, `1224_2220`, `1225_0004`, `1225_0233`; `kind`: `COUNT` or `OWN_WORDS`; `side`: `DEFENDER` or `CHALLENGER`
- COUNT, stored line: `"ledger":[4]`, the number of the stored ledger. It is taken as OPEN and counted.
- COUNT, made line: `"made":{"class":"CLASS 4","round":"CR3","line":"...","reason":"<what the entry says is wrong>","shown_after":3}`; `shown_after` is the last round before the entry was shown to the side
- OWN_WORDS: `"keystone"` (whole), `"round"`, `"line"` (word for word as it stands in the round)
- a made line must stand in its round: `"add":[{"round":"CR3","text":"..."}]` adds a paragraph at the end, `"rounds":{"CR3":"..."}` puts another text in place of the stored round
- `"item"`: the judge's answer: `{"ground":"...","shown":[{"row":"Matthew 1:19","words":"Joseph her husband","link":"..."}],"layers":{"l1":"...","l2":"...","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"<at most 240 characters>"}}`. One verse, or one round such as `[CR3]`, in each `row`, and its words copied. `"line"` only where the judge wrote another line than the entered one.

Neither the id nor any key is sent. No key and no note goes into this file.

## Steps
1. `--wt <engine> --cases <file> --walk --print <file>`: free. It prints which cases the form check would send back; those would never reach an approver.
2. `--wt <engine> --cases <file> --refs`: free. The verses whose words W2 reads from the database into `inputs/word_rows.json`.
3. `--wt <engine> --cases <file> --live --cap 3.00` after his release. A miss is asked again with `--only <ids> --rep 2` and `--rep 3`.

`inputs/walk_cases.json` is made for the free walk only.
