const p0 = $('Enforcer Batch Primer').all().map(x => ({ json: x.json }));
let rOa = [], rOr = [];
try { if ($('Enforcer Batch Rest Direct openai').isExecuted) rOa = $('Enforcer Batch Rest Direct openai').all().map(x => ({ json: x.json })); } catch (e) { rOa = []; }
try { if ($('Enforcer Batch Rest Call openrouter').isExecuted) rOr = $('Enforcer Batch Rest Call openrouter').all().map(x => ({ json: x.json })); } catch (e) { rOr = []; }
return p0.concat(rOa.length ? rOa : rOr);