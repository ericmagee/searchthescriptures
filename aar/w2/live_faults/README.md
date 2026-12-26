# Trial of the repairs of Wall 19274 (branch live-faults-w2)

Free: no model is called. `walk.ts` walks a stored debate by the engine's own runner, from the judges' sheets to the score, with the replies
that the judges and enforcers gave in that debate. It is run once with the live engine (2f4534b5f) and once with the repaired one.

Inputs, from the database: the last row of `debate_checkpoints` of the debate, and from `debate_enforcer_log` the `full_reply` of
E-CENTRAL-REF, E-RECON and E-OVERSIGHT-FINAL as a list of {run, rule, seat, reply}.

    export ENGINE=<worktree>/supabase/functions/debate-engine-ts KJV=<file with {} or rows by "Book|chapter|verse"> <all live switches>=true
    node --experimental-strip-types walk.ts <checkpoint.json> <replies.json> <out.json>
    FORM=new ...   the same replies with the sentence in `statement`, the field that the page asks for since 2f4534b5f
    python3 compare.py <folder with out_live_<name>.json and out_lf_<name>.json>

Debates: ODV1-my3dwmzj-ffcirydb and ODV1-my2hfldr-33vzisqg. Limit: their sheets are older than the statement rule.
