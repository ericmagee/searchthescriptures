/* ASK Oracle Model Selector (WALL-12927, ask_oracle_* namespace)
   Loaded via /patch.js on truth-app-dashboard.
   - Fetches active models from gated RPC public.ask_oracle_list_models(p_pass).
   - Renders the model dropdown ONLY when authorized === true (operator / named testers).
   - Non-tester sessions see no dropdown and send no model_key (default model enforced server-side). */
(function () {
  var _modelsCache = null;
  var _authChecked = false;
  var _authorized = false;
  var STORAGE_KEY = 'ask_oracle_model_key';

  function currentPass() {
    if (typeof PASS === 'string' && PASS.length > 0) return PASS;
    try { return sessionStorage.getItem('tad_pass') || ''; } catch (_) { return ''; }
  }

  function fetchAskOracleModels() {
    var pass = currentPass();
    if (!pass) {
      _authChecked = true;
      _authorized = false;
      _modelsCache = [];
      return Promise.resolve({ authorized: false, models: [] });
    }
    if (_authChecked && _authorized && Array.isArray(_modelsCache) && _modelsCache.length > 0) {
      return Promise.resolve({ authorized: true, models: _modelsCache });
    }
    return fetch(BASE + 'ask_oracle_list_models', {
      method: 'POST',
      headers: {
        apikey: KEY,
        Authorization: 'Bearer ' + KEY,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ p_pass: pass })
    })
      .then(function (r) { return r.ok ? r.json() : { authorized: false, models: [] }; })
      .then(function (data) {
        _authChecked = true;
        _authorized = Boolean(data && data.authorized === true);
        _modelsCache = _authorized && Array.isArray(data.models) ? data.models : [];
        return { authorized: _authorized, models: _modelsCache };
      })
      .catch(function () {
        _authChecked = false;
        _authorized = false;
        _modelsCache = [];
        return { authorized: false, models: [] };
      });
  }

  function updateModelMeta() {
    var sel = document.getElementById('ask_oracle_model_select');
    var meta = document.getElementById('ask_oracle_model_meta');
    if (!sel || !meta || !Array.isArray(_modelsCache)) return;
    var row = _modelsCache.find(function (m) { return m.model_key === sel.value; });
    if (!row) { meta.textContent = ''; return; }
    try { sessionStorage.setItem(STORAGE_KEY, row.model_key); } catch (_) {}
    meta.textContent = row.provider + ' | ' + row.api_model + ' | max ' + row.max_tokens + ' | effort ' + row.effort + (row.is_default ? ' | default' : '');
  }

  function mountDropdown(models) {
    var host = document.getElementById('ask_oracle_selector_wrap');
    if (!host) return;
    if (!Array.isArray(models) || models.length === 0) {
      host.innerHTML = '';
      host.style.display = 'none';
      return;
    }
    var saved = '';
    try { saved = sessionStorage.getItem(STORAGE_KEY) || ''; } catch (_) {}
    var defRow = models.find(function (m) { return m.is_default; }) || models[0];
    var chosen = models.some(function (m) { return m.model_key === saved; }) ? saved : (defRow ? defRow.model_key : '');

    var opts = models.map(function (m) {
      var selAttr = m.model_key === chosen ? ' selected' : '';
      return '<option value="' + esc(m.model_key) + '"' + selAttr + '>' + esc(m.label) + '</option>';
    }).join('');

    host.style.display = 'block';
    host.innerHTML =
      '<div style="margin-bottom:8px">' +
        '<label for="ask_oracle_model_select" style="display:block;font-size:11px;letter-spacing:.04em;text-transform:uppercase;color:#8fa3b0;margin-bottom:4px">ASK Oracle Model</label>' +
        '<select id="ask_oracle_model_select" style="width:100%;padding:8px 10px;border-radius:6px;background:#111820;color:#e8eef2;border:1px solid #263544;font-size:13px">' +
          opts +
        '</select>' +
        '<div id="ask_oracle_model_meta" style="margin-top:4px;font-size:11px;color:#7e95a6"></div>' +
      '</div>';

    var selEl = document.getElementById('ask_oracle_model_select');
    if (selEl) selEl.addEventListener('change', updateModelMeta);
    updateModelMeta();
  }

  window.renderAsk = function () {
    document.getElementById('ctl').innerHTML =
      '<div id="ask_oracle_selector_wrap" style="display:none"></div>' +
      '<textarea id="q" rows="3" placeholder="Ask a study question..."></textarea>' +
      '<button class="btn" id="askb" onclick="doAsk()">Ask the Oracle</button>';
    listHTML('<p class="stamp">Answers come from your live ask edge function. A few seconds; rate-limited.</p>');
    fetchAskOracleModels().then(function (res) {
      if (res.authorized && res.models.length > 0) {
        mountDropdown(res.models);
      }
    });
  };

  window.doAsk = function () {
    var qEl = document.getElementById('q');
    var q = qEl ? qEl.value.trim() : '';
    if (q.length < 8) { showErr('Type a fuller question.'); return; }
    clrErr();
    var b = document.getElementById('askb');
    b.disabled = true;
    b.textContent = 'Thinking...';
    listHTML('<div class="loading">The Oracle is working...</div>');

    var payload = { question: q };
    var sel = document.getElementById('ask_oracle_model_select');
    var pass = currentPass();
    if (_authorized && sel && sel.value && pass) {
      payload.model_key = sel.value;
      payload.dashboard_pass = pass;
    }

    fetch(OASK, {
      method: 'POST',
      headers: {
        apikey: KEY,
        Authorization: 'Bearer ' + KEY,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    })
      .then(function (r) {
        return r.json().then(function (j) { return { ok: r.ok, st: r.status, j: j }; });
      })
      .then(function (res) {
        b.disabled = false;
        b.textContent = 'Ask the Oracle';
        if (!res.ok) {
          var detail = res.j && res.j.error ? res.j.error : ('HTTP ' + res.st);
          if (res.j && res.j.upstream_status) detail += ' (upstream ' + res.j.upstream_status + ')';
          showErr('Oracle: ' + detail);
          listHTML('');
          return;
        }
        var j = res.j || {};
        var cov = j.coverage || j.coverage_grade || '';
        var tags = [];
        if (cov) tags.push('<span class="tag t-teal">coverage ' + esc(cov) + '</span>');
        if (j.grounding_flag && j.grounding_flag !== 'ok') tags.push('<span class="tag t-gold">' + esc(j.grounding_flag) + '</span>');
        if (j.model_label) tags.push('<span class="tag t-mut">' + esc(j.model_label) + '</span>');
        if (j.resolved_model) tags.push('<span class="tag t-mut">resolved ' + esc(j.resolved_model) + '</span>');
        if (typeof j.cost_usd === 'number') {
          tags.push('<span class="tag t-teal">$' + esc(j.cost_usd.toFixed(5)) + '</span>');
        }
        if (typeof j.cache_read_input_tokens === 'number' && j.cache_read_input_tokens > 0) {
          var pct = typeof j.cache_hit_pct === 'number' ? (' ' + j.cache_hit_pct.toFixed(1) + '%') : '';
          tags.push('<span class="tag t-teal">cache' + esc(pct) + ' (' + esc(String(j.cache_read_input_tokens)) + ')</span>');
        }
        if (j.model_fallback) tags.push('<span class="tag t-gold">fallback</span>');
        listHTML('<div class="meta" style="margin-bottom:0">' + tags.join(' ') + '</div><div class="ans">' + esc(j.answer || '(no answer)') + '</div>');
      })
      .catch(function (e) {
        b.disabled = false;
        b.textContent = 'Ask the Oracle';
        showErr('Oracle failed: ' + e.message);
        listHTML('');
      });
  };

  if (typeof cur === 'string' && cur === 'ask') {
    window.renderAsk();
  }
})();
