S=/tmp/claude-0/-home-claude/6883c67b-298d-5583-a27c-a88baefc6cfe/scratchpad
export ENGINE=$S/tr/nx/supabase/functions/debate-engine-ts $(grep -oE "'[A-Z0-9_]+_ENABLED'" $S/tr/nx/vercel-dashboard/lib/working_builds.ts | tr -d "'" | sed 's/$/=true/') READERS_ENFORCERS_LAYERS_RULE_ENABLED=true JUDGE_SHEET_IN_PARTS_MODELS=gpt-6.1-terra,gpt-6.1-sol
