# The live package of 28 December

Commit **9bd9b7c157d1b3987b93f2b3a67016ef83e14e70**, nine commits on the live version a66f18d1f. Nothing here is live.

| File | What it is |
|---|---|
| `WORDS_OLD_AND_NEW.md` | every changed sentence, old beside new, the signed Commitments first |
| `TESTS_WITH_THE_WORDS_ON.md` | the tests that state the old sentences, each with its cause |
| `live-package-1228.bundle` | the package itself, with its commit ids |

To make the branch from the bundle, in a clone that holds a66f18d1f:

```
git fetch origin claude/untitled-9jle0o && git show FETCH_HEAD:debate_simulator/reports/package/live-package-1228.bundle > live.bundle
git fetch live.bundle live-package-1228:ag/live-package-1228 && git push origin ag/live-package-1228
```
