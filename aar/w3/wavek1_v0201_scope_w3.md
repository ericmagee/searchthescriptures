W3 SCOPE CHECK: Wave K.1 (debate-engine-ts v0.20.1, commit 1086fed6, base 2b176069; AG Wall 14976)
Read: git diff 2b176069..1086fed6 whole for contracts.ts, transports.ts and the phase17 test; the new phase18 test by stat only (948 lines, NOT READ); extractWrappedProviderError whole at 1086fed6.

RESULT: no scope blocker. One commit, six files: contracts.ts and transports.ts, their two Vercel mirror copies (each identical to its source by diff), one changed test and one new test. No prompt file, no SQL, no roster, no other runtime file.

S1. The change is wider than MiniMax in one place. 'minimax' joins STREAMING_OPENAI_FAMS, which is the fix. The five changes inside readOpenAiSseResponse run for qwen and zai as well, because the three families share that reader:
 (a) a chunk that extractWrappedProviderError reads as an error ends the stream at once (base_resp code not 0, a Bedrock __type with message and no output, status "failed", error on the chunk or on choices[0]);
 (b) an empty usage object no longer replaces the last usage;
 (c) a delta with a non-empty reasoning_details array counts as a reasoning chunk;
 (d) the read loop stops on the first stream error and cancels the reader;
 (e) a stream that ends with [DONE], no finish_reason and no visible content is thrown as "empty SSE stream" and retried past the 120 s cap, as idle and early-end already are.
 Each is in the reader the fix needs; none touches a prompt, a verdict or a count. For the grade: (e) on a qwen or zai reply that is reasoning-only with no finish_reason now retries where v0.20.0 returned an empty reply to the caller's own empty-reply handling.
S2. Test loosened: phase17 WK-0 now accepts any version of the form 0.2x.y and compares the health reply to the constant, not to a literal. Same kind as note N3 of Wall 14956.
S3. SERVICE_VERSION 0.20.0 to 0.20.1 only in contracts.ts.

First-run measure to add to (a) to (d) of Wall 14960: (e) the first MiniMax streamed Oracle round (provider_stream_done line: finish, chunks, content length; any idle, early-end or empty-stream retry), and whether the leading think block is stripped from the stored round.
