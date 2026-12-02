
const HOLD=["Accept Final","Assume Check Record","Build Save Body","Cited Verses","Close Enforcer Record","Cure Check","Enforcer Record","Fetch Models","Final Output","Gate Record","Init Seats","Judge Contradiction Record","Judge Enforcer Record","L2 Count Plan","L2 Lexicon","L2 Words","Panel Build","Panel Check","Panel Cure Call 1 openrouter","Panel Cure Call 2 openrouter","Panel Cure Call 3 openrouter","Panel Cure Check","Panel Cure Normalize 1","Panel Cure Normalize 2","Panel Cure Normalize 3","Panel Judge 1 openrouter","Panel Judge 2 openrouter","Panel Judge 3 openrouter","Panel Payloads","Panel Reserve direct","Panel Reserve openrouter","Quote Report","Regrade Load","Regrade Row","Reread Record","Reserve Build","Resolve Seats","Send Back Record"];
const j=($input.first().json||{}).pass;const miss=[];
if(!j||typeof j!=='object')throw new Error('ASK 379 input check: no input item');
if(!j.sa||typeof j.sa!=='object'||!j.sa.a2r)miss.push('sa (the pass decision)');if(!j.parent_exec)miss.push('parent_exec');if(!j.h||typeof j.h!=='object')miss.push('h');
else for(const n of HOLD){const x=j.h[n];if(!x||typeof x.ran!=='boolean')miss.push(n);else if(x.ran&&!(Array.isArray(x.items)&&x.items.length))miss.push(n+' (ran, no items)');}
if(miss.length)throw new Error('ASK 379 input check: missing input '+miss.join(', '));
const ran={};for(const n of HOLD)ran[n]=j.h[n].ran;
return [{json:{parent_exec:j.parent_exec,ran}}]; 