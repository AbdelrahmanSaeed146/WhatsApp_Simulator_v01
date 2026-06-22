/* global App */
'use strict';

const App = (() => {
  let msgs = [];
  let templates = [];
  let currentTab = 'dashboard';

  // ── Bootstrap ──────────────────────────────────────────────────────────────

  async function init() {
    await Promise.all([fetchTemplates(), refresh()]);
    populateTemplateDrops();
  }

  async function fetchTemplates() {
    try {
      templates = await (await fetch('/templates')).json();
    } catch { templates = []; }
  }

  function populateTemplateDrops() {
    const fDrop = document.getElementById('f-template');
    const sDrop = document.getElementById('s-tpl');
    templates.forEach(t => {
      fDrop.insertAdjacentHTML('beforeend',
        `<option value="${t.templateKey}">${t.templateKey}</option>`);
      sDrop.insertAdjacentHTML('beforeend',
        `<option value="${t.templateKey}">${t.templateKey} (${t.category})</option>`);
    });
  }

  async function refresh() {
    try {
      msgs = await (await fetch('/messages')).json();
    } catch { msgs = []; }
    renderTab();
  }

  // ── Tab routing ────────────────────────────────────────────────────────────

  function tab(name) {
    currentTab = name;
    document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
    document.querySelectorAll('.nav-btn').forEach(el => el.classList.remove('active'));
    document.getElementById(`tab-${name}`).classList.add('active');
    document.querySelector(`[data-tab="${name}"]`).classList.add('active');
    renderTab();
  }

  function renderTab() {
    if (currentTab === 'dashboard')     renderDashboard();
    if (currentTab === 'inbox')         renderInbox();
    if (currentTab === 'conversations') renderConversations();
    if (currentTab === 'otp')           renderOtpList();
  }

  // ── Dashboard ──────────────────────────────────────────────────────────────

  function renderDashboard() {
    const todayStr = new Date().toDateString();
    document.getElementById('s-total').textContent  = msgs.length;
    document.getElementById('s-today').textContent  = msgs.filter(m => new Date(m.createdAt).toDateString() === todayStr).length;
    document.getElementById('s-failed').textContent = msgs.filter(m => m.status === 'failed').length;
    document.getElementById('s-otp').textContent    = msgs.filter(m => m.isOtp).length;

    const byCat = {}, byStatus = {};
    msgs.forEach(m => {
      byCat[m.category]  = (byCat[m.category]  || 0) + 1;
      byStatus[m.status] = (byStatus[m.status]  || 0) + 1;
    });

    document.getElementById('d-category').innerHTML = objToRows(byCat, k => `<span>${k}</span>`);
    document.getElementById('d-status').innerHTML   = objToRows(byStatus, k => `<span class="s-badge s-${k}">${k}</span>`);

    const recent = msgs.slice(0, 6);
    document.getElementById('d-recent').innerHTML = recent.length
      ? recent.map(m => `
          <div class="recent-row" onclick="App.openDetail('${m.id}')">
            <span class="rphone">${m.recipientPhone}</span>
            <span class="rtpl">${m.templateKey}</span>
            <span class="s-badge s-${m.status}">${m.status}</span>
          </div>`).join('')
      : '<p class="empty">No messages yet</p>';
  }

  function objToRows(obj, keyFn) {
    const entries = Object.entries(obj);
    if (!entries.length) return '<p class="empty">—</p>';
    return entries.map(([k, v]) =>
      `<div class="stat-row">${keyFn(k)}<span class="badge">${v}</span></div>`
    ).join('');
  }

  // ── Inbox ──────────────────────────────────────────────────────────────────

  function renderInbox() { filter(); }

  function filter() {
    const phone    = val('f-phone');
    const template = val('f-template');
    const category = val('f-category');
    const status   = val('f-status');
    const search   = val('f-search').toLowerCase();

    let list = msgs;
    if (phone)    list = list.filter(m => m.recipientPhone.includes(phone));
    if (template) list = list.filter(m => m.templateKey === template);
    if (category) list = list.filter(m => m.category === category);
    if (status)   list = list.filter(m => m.status === status);
    if (search)   list = list.filter(m =>
      (m.recipientPhone  || '').toLowerCase().includes(search) ||
      (m.templateKey     || '').toLowerCase().includes(search) ||
      (m.renderedArabic  || '').toLowerCase().includes(search) ||
      (m.renderedEnglish || '').toLowerCase().includes(search)
    );

    document.getElementById('inbox-body').innerHTML = list.length
      ? list.map(m => `
          <tr class="row" onclick="App.openDetail('${m.id}')">
            <td class="mono">${m.recipientPhone}</td>
            <td>${m.templateKey}</td>
            <td><span class="cat-badge">${m.category}</span></td>
            <td><span class="s-badge s-${m.status}">${m.status}</span></td>
            <td class="td-muted">${fmtTime(m.createdAt)}</td>
            <td class="td-preview">${(m.renderedArabic || '').substring(0, 55)}…</td>
          </tr>`).join('')
      : `<tr><td colspan="6" class="td-empty">No messages match the filters</td></tr>`;
  }

  // ── Conversations ──────────────────────────────────────────────────────────

  function renderConversations() {
    const grouped = {};
    msgs.forEach(m => {
      if (!grouped[m.recipientPhone]) grouped[m.recipientPhone] = [];
      grouped[m.recipientPhone].push(m);
    });

    const phones = Object.keys(grouped).sort();
    const listEl = document.getElementById('conv-list');

    listEl.innerHTML = phones.length
      ? phones.map(phone => {
          const list = grouped[phone];
          const last = list[0];
          const unread = list.filter(m => m.status === 'simulated').length;
          return `
            <div class="conv-item" data-phone="${esc(phone)}" onclick="App.openThread('${esc(phone)}', this)">
              <div class="conv-avatar">${phone.slice(-2)}</div>
              <div class="conv-info">
                <div class="conv-phone">${phone}</div>
                <div class="conv-prev">${(last.renderedArabic || last.templateKey || '').substring(0, 38)}…</div>
              </div>
              <div class="conv-meta">
                <div class="conv-time">${fmtTime(last.createdAt)}</div>
                ${unread ? `<div class="conv-badge">${unread}</div>` : ''}
              </div>
            </div>`;
        }).join('')
      : '<p class="empty">No conversations yet</p>';
  }

  function openThread(phone, el) {
    document.querySelectorAll('.conv-item').forEach(e => e.classList.remove('active'));
    if (el) el.classList.add('active');

    const thread = msgs
      .filter(m => m.recipientPhone === phone)
      .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));

    const threadEl = document.getElementById('conv-thread');
    threadEl.innerHTML = `
      <div class="thread-header">
        <h3>${phone}</h3>
        <span class="badge">${thread.length} messages</span>
      </div>
      <div class="thread-msgs">
        ${thread.map(m => `
          <div class="bubble" onclick="App.openDetail('${m.id}')">
            <div class="bubble-tpl">${m.templateKey}</div>
            <div class="bubble-ar" dir="rtl">${m.renderedArabic || ''}</div>
            <div class="bubble-en">${m.renderedEnglish || ''}</div>
            ${m.isOtp && m.payload?.otpCode ? `
              <div class="otp-pill">
                OTP: <strong>${m.payload.otpCode}</strong>
                <button class="btn btn-copy btn-xs" onclick="App.copy('${m.payload.otpCode}', event)">Copy</button>
              </div>` : ''}
            <div class="bubble-meta">
              <span class="s-badge s-${m.status}">${m.status}</span>
              <span>${fmtTime(m.createdAt)}</span>
            </div>
          </div>`).join('')}
      </div>`;
    threadEl.classList.add('visible');
  }

  // ── OTP Helper ─────────────────────────────────────────────────────────────

  function renderOtpList() {
    const otps = msgs.filter(m => m.isOtp && m.payload?.otpCode).slice(0, 30);
    document.getElementById('otp-list').innerHTML = otps.length
      ? otps.map(m => `
          <div class="otp-row">
            <span class="mono" style="font-size:12px">${m.recipientPhone}</span>
            <span style="font-size:12px;color:var(--muted)">${m.templateKey}</span>
            <div class="otp-code">
              <strong>${m.payload.otpCode}</strong>
              <button class="btn btn-copy btn-xs" onclick="App.copy('${m.payload.otpCode}', event)">Copy</button>
            </div>
            <span class="td-muted">${fmtTime(m.createdAt)}</span>
          </div>`).join('')
      : '<p class="empty">No OTP messages yet</p>';
  }

  async function lookupOtp() {
    const phone = val('otp-phone').trim();
    if (!phone) return;
    const el = document.getElementById('otp-result');
    try {
      const res = await fetch(`/otp/latest?recipientPhone=${encodeURIComponent(phone)}`);
      const data = await res.json();
      if (res.ok) {
        el.innerHTML = `
          <div class="otp-result-box">
            <div>Phone: <strong>${phone}</strong></div>
            <div>Template: <strong>${data.message.templateKey}</strong></div>
            <div class="otp-big">
              ${data.otpCode}
              <button class="btn btn-copy btn-sm" onclick="App.copy('${data.otpCode}', event)">Copy</button>
            </div>
            <div style="font-size:12px;color:var(--muted)">Sent: ${fmtTime(data.message.createdAt)}</div>
          </div>`;
      } else {
        el.innerHTML = `<div class="err-pill" style="margin-top:10px">No OTP found for ${phone}</div>`;
      }
    } catch {
      el.innerHTML = `<div class="err-pill" style="margin-top:10px">Request failed</div>`;
    }
  }

  // ── Message Detail Modal ───────────────────────────────────────────────────

  function openDetail(id) {
    const m = msgs.find(m => m.id === id);
    if (!m) return;

    document.getElementById('modal-body').innerHTML = `
      <div class="detail-hdr">
        <h2>Message Detail</h2>
        <span class="s-badge s-${m.status}">${m.status}</span>
      </div>
      <div class="detail-grid">
        ${drow('Phone', `<span class="mono">${m.recipientPhone}</span>`)}
        ${drow('Template', m.templateKey)}
        ${drow('Category', `<span class="cat-badge">${m.category}</span>`)}
        ${drow('Locale', m.locale)}
        ${drow('Credit Cost', m.creditCost)}
        ${drow('Idempotency Key', `<code>${m.idempotencyKey}</code>`)}
        ${drow('Created', fmtTime(m.createdAt))}
        ${drow('Updated', fmtTime(m.updatedAt))}
        ${m.tenantId ? drow('Tenant ID', `<code>${m.tenantId}</code>`) : ''}
        ${m.clinicId ? drow('Clinic ID', `<code>${m.clinicId}</code>`) : ''}
      </div>
      ${m.isOtp && m.payload?.otpCode ? `
        <div class="otp-hl">
          <span>OTP:</span> ${m.payload.otpCode}
          <button class="btn btn-copy btn-sm" onclick="App.copy('${m.payload.otpCode}', event)">Copy OTP</button>
        </div>` : ''}
      <div class="bsec">
        <h4>Arabic Body</h4>
        <div class="msg-body" dir="rtl">${m.renderedArabic || '—'}</div>
      </div>
      <div class="bsec">
        <h4>English Body</h4>
        <div class="msg-body">${m.renderedEnglish || '—'}</div>
      </div>
      <div class="bsec">
        <h4>Payload</h4>
        <pre class="payload-pre">${JSON.stringify(m.payload, null, 2)}</pre>
      </div>
      ${(m.statusHistory || []).length > 1 ? `
        <div class="bsec">
          <h4>Status History</h4>
          ${m.statusHistory.map(h =>
            `<div class="sh-row"><span class="s-badge s-${h.status}">${h.status}</span><span class="td-muted">${fmtTime(h.timestamp)}</span></div>`
          ).join('')}
        </div>` : ''}
      <div class="bsec" style="border-top:1px solid var(--border);padding-top:14px">
        <h4>Change Status</h4>
        <div class="act-btns">
          <button class="btn btn-outline btn-sm" onclick="App.setStatus('${m.id}','sent')">Mark Sent</button>
          <button class="btn btn-outline btn-sm" onclick="App.setStatus('${m.id}','delivered')">Mark Delivered</button>
          <button class="btn btn-outline btn-sm" onclick="App.setStatus('${m.id}','read')">Mark Read</button>
          <button class="btn btn-red btn-sm"     onclick="App.setStatus('${m.id}','failed')">Mark Failed</button>
        </div>
      </div>`;

    document.getElementById('modal').classList.add('open');
  }

  function drow(label, value) {
    return `<div class="drow"><span class="dk">${label}</span><span>${value}</span></div>`;
  }

  async function setStatus(id, status) {
    try {
      const res = await fetch(`/messages/${id}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
      });
      if (res.ok) {
        await refresh();
        openDetail(id);
      }
    } catch { /* silent */ }
  }

  function closeModal(e) {
    if (!e || e.target === document.getElementById('modal')) {
      document.getElementById('modal').classList.remove('open');
    }
  }

  // ── Test Send ──────────────────────────────────────────────────────────────

  function tplChange() {
    const key   = val('s-tpl');
    const tpl   = templates.find(t => t.templateKey === key);
    const info  = document.getElementById('s-tpl-info');
    const desc  = document.getElementById('s-tpl-desc');

    if (tpl) {
      info.style.display = '';
      desc.textContent = `Required variables: ${tpl.required.join(', ') || 'none'}`;
      const sample = {};
      tpl.required.forEach(v => { sample[v] = `<${v}>`; });
      document.getElementById('s-payload').value = JSON.stringify(sample, null, 2);
    } else {
      info.style.display = 'none';
    }
  }

  async function sendTest(e) {
    e.preventDefault();
    const errEl = document.getElementById('s-err');
    errEl.style.display = 'none';

    let payload;
    try {
      payload = JSON.parse(val('s-payload') || '{}');
    } catch {
      errEl.textContent = 'Invalid JSON in Payload field';
      errEl.style.display = '';
      return;
    }

    const body = {
      recipientPhone: val('s-phone').trim(),
      templateKey:    val('s-tpl'),
      locale:         val('s-locale'),
      payload,
      idempotencyKey: `ui-${Date.now()}-${Math.random().toString(36).slice(2)}`
    };
    const tenant = val('s-tenant').trim();
    const clinic  = val('s-clinic').trim();
    if (tenant) body.tenantId = tenant;
    if (clinic)  body.clinicId = clinic;

    try {
      const res  = await fetch('/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      const data = await res.json();
      if (res.ok) {
        await refresh();
        tab('inbox');
        setTimeout(() => openDetail(data.id), 80);
      } else {
        errEl.textContent = data.error + (data.missing ? ': ' + data.missing.join(', ') : '');
        errEl.style.display = '';
      }
    } catch {
      errEl.textContent = 'Request failed — is the server running?';
      errEl.style.display = '';
    }
  }

  // ── Cleanup ────────────────────────────────────────────────────────────────

  async function del(query, confirmMsg) {
    if (!confirm(confirmMsg)) return;
    await fetch(`/messages${query}`, { method: 'DELETE' });
    await refresh();
  }

  function delAll()    { del('', 'Delete ALL messages? This cannot be undone.'); }

  function delPhone()  {
    const p = val('del-phone').trim();
    if (!p) return;
    del(`?recipientPhone=${encodeURIComponent(p)}`, `Delete all messages for ${p}?`)
      .then(() => { document.getElementById('del-phone').value = ''; });
  }

  function delClinic() {
    const c = val('del-clinic').trim();
    if (!c) return;
    del(`?clinicId=${encodeURIComponent(c)}`, `Delete all messages for clinic ${c}?`)
      .then(() => { document.getElementById('del-clinic').value = ''; });
  }

  function delTenant() {
    const t = val('del-tenant').trim();
    if (!t) return;
    del(`?tenantId=${encodeURIComponent(t)}`, `Delete all messages for tenant ${t}?`)
      .then(() => { document.getElementById('del-tenant').value = ''; });
  }

  // ── Helpers ────────────────────────────────────────────────────────────────

  function val(id) {
    const el = document.getElementById(id);
    return el ? el.value : '';
  }

  function esc(s) {
    return String(s).replace(/'/g, "\\'");
  }

  function fmtTime(ts) {
    if (!ts) return '—';
    return new Date(ts).toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'short' });
  }

  function copy(text, e) {
    if (e) e.stopPropagation();
    navigator.clipboard.writeText(text).then(() => {
      const btn = e?.currentTarget;
      if (btn) { const prev = btn.textContent; btn.textContent = '✓ Copied'; setTimeout(() => btn.textContent = prev, 1600); }
    });
  }

  // ── Init ───────────────────────────────────────────────────────────────────

  document.addEventListener('DOMContentLoaded', init);

  return {
    tab, refresh, filter, openDetail, setStatus, closeModal,
    tplChange, sendTest, delAll, delPhone, delClinic, delTenant,
    lookupOtp, openThread, copy
  };
})();
