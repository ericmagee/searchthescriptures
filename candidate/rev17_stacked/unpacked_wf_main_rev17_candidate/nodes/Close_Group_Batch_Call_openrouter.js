const p0 = $('Close Batch Primer').all().map(x => ({ json: x.json }));
let rOa = [], rOr = [];
try { if ($('Close Batch Rest Direct openai').isExecuted) rOa = $('Close Batch Rest Direct openai').all().map(x => ({ json: x.json })); } catch (e) { rOa = []; }
try { if ($('Close Batch Rest Call openrouter').isExecuted) rOr = $('Close Batch Rest Call openrouter').all().map(x => ({ json: x.json })); } catch (e) { rOr = []; }
return p0.concat(rOa.length ? rOa : rOr);