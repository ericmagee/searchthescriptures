const e = ($input.first().json || {}).error;
const msg = typeof e === 'string' ? e : ((e && (e.message || e.description)) ? String(e.message || '') + ' ' + String(e.description || '') : JSON.stringify(e || {}));
let node = 'unknown'; try { node = $prevNode.name; } catch (x) {}
$execution.customData.set('panel_failed', node);
return [{ json: { panel_failed: true, failed_node: node, failed_msg: String(msg).trim().slice(0, 400) } }];