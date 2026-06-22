const express = require('express');
const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const { TEMPLATES, renderTemplate } = require('./templates');

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const MESSAGES_FILE = path.join(DATA_DIR, 'messages.json');

// Ensure data directory exists and seed empty file
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
if (!fs.existsSync(MESSAGES_FILE)) {
  fs.writeFileSync(MESSAGES_FILE, '[]', 'utf8');
}

// Simple write lock to avoid JSON corruption under concurrent requests
let writing = false;
const writeQueue = [];

function readMessages() {
  try {
    return JSON.parse(fs.readFileSync(MESSAGES_FILE, 'utf8'));
  } catch {
    return [];
  }
}

function writeMessages(messages) {
  return new Promise((resolve, reject) => {
    const doWrite = () => {
      writing = true;
      try {
        fs.writeFileSync(MESSAGES_FILE, JSON.stringify(messages, null, 2), 'utf8');
        resolve();
      } catch (err) {
        reject(err);
      } finally {
        writing = false;
        if (writeQueue.length > 0) writeQueue.shift()();
      }
    };
    if (writing) {
      writeQueue.push(doWrite);
    } else {
      doWrite();
    }
  });
}

// ── GET /health ───────────────────────────────────────────────────────────────

app.get('/health', (req, res) => {
  res.json({ ok: true });
});

// ── GET /templates ────────────────────────────────────────────────────────────

app.get('/templates', (req, res) => {
  res.json(
    Object.values(TEMPLATES).map(t => ({
      templateKey: t.templateKey,
      category: t.category,
      isOtp: t.isOtp,
      required: t.required,
      arabic: t.arabic,
      english: t.english
    }))
  );
});

// ── POST /messages ────────────────────────────────────────────────────────────

app.post('/messages', async (req, res) => {
  const {
    tenantId, clinicId, recipientPhone, templateKey,
    locale = 'ar', category, payload, creditCost = 1, idempotencyKey
  } = req.body;

  const missingFields = ['recipientPhone', 'templateKey', 'idempotencyKey'].filter(f => !req.body[f]);
  if (missingFields.length > 0) {
    return res.status(400).json({ error: 'missing_required_fields', missing: missingFields });
  }

  const messages = readMessages();

  const existing = messages.find(m => m.idempotencyKey === idempotencyKey);
  if (existing) return res.json(existing);

  const rendered = renderTemplate(templateKey, locale, payload);
  if (rendered.error === 'unknown_template') {
    return res.status(400).json({ error: 'unknown_template', templateKey });
  }
  if (rendered.error === 'missing_template_variables') {
    return res.status(422).json({ error: 'missing_template_variables', missing: rendered.missing });
  }

  const now = new Date().toISOString();
  const message = {
    id: uuidv4(),
    tenantId: tenantId || null,
    clinicId: clinicId || null,
    recipientPhone,
    templateKey,
    locale,
    category: rendered.category || category || 'utility',
    payload: payload || {},
    renderedArabic: rendered.renderedArabic,
    renderedEnglish: rendered.renderedEnglish,
    creditCost: Number(creditCost) || 1,
    status: 'simulated',
    idempotencyKey,
    isOtp: rendered.isOtp || false,
    statusHistory: [{ status: 'simulated', timestamp: now }],
    createdAt: now,
    updatedAt: now
  };

  messages.push(message);
  await writeMessages(messages);
  res.status(201).json(message);
});

// ── GET /messages ─────────────────────────────────────────────────────────────

app.get('/messages', (req, res) => {
  let messages = readMessages();
  const { recipientPhone, clinicId, tenantId, templateKey, category, status, search } = req.query;

  if (recipientPhone) messages = messages.filter(m => m.recipientPhone === recipientPhone);
  if (clinicId)       messages = messages.filter(m => m.clinicId === clinicId);
  if (tenantId)       messages = messages.filter(m => m.tenantId === tenantId);
  if (templateKey)    messages = messages.filter(m => m.templateKey === templateKey);
  if (category)       messages = messages.filter(m => m.category === category);
  if (status)         messages = messages.filter(m => m.status === status);
  if (search) {
    const q = search.toLowerCase();
    messages = messages.filter(m =>
      (m.recipientPhone || '').toLowerCase().includes(q) ||
      (m.templateKey    || '').toLowerCase().includes(q) ||
      (m.renderedArabic || '').toLowerCase().includes(q) ||
      (m.renderedEnglish|| '').toLowerCase().includes(q)
    );
  }

  res.json(messages.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)));
});

// ── GET /messages/:id ─────────────────────────────────────────────────────────

app.get('/messages/:id', (req, res) => {
  const message = readMessages().find(m => m.id === req.params.id);
  if (!message) return res.status(404).json({ error: 'not_found' });
  res.json(message);
});

// ── POST /messages/:id/status ─────────────────────────────────────────────────

app.post('/messages/:id/status', async (req, res) => {
  const { status } = req.body;
  const validStatuses = ['simulated', 'sent', 'delivered', 'read', 'failed'];
  if (!validStatuses.includes(status)) {
    return res.status(400).json({ error: 'invalid_status', valid: validStatuses });
  }

  const messages = readMessages();
  const idx = messages.findIndex(m => m.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'not_found' });

  const now = new Date().toISOString();
  messages[idx].status = status;
  messages[idx].updatedAt = now;
  if (!messages[idx].statusHistory) messages[idx].statusHistory = [];
  messages[idx].statusHistory.push({ status, timestamp: now });

  await writeMessages(messages);
  res.json(messages[idx]);
});

// ── GET /otp/latest ───────────────────────────────────────────────────────────

app.get('/otp/latest', (req, res) => {
  const { recipientPhone } = req.query;
  if (!recipientPhone) {
    return res.status(400).json({ error: 'recipientPhone query param required' });
  }

  const latest = readMessages()
    .filter(m => m.recipientPhone === recipientPhone && m.isOtp && m.payload?.otpCode)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0];

  if (!latest) return res.status(404).json({ error: 'no_otp_found' });
  res.json({ otpCode: latest.payload.otpCode, message: latest });
});

// ── DELETE /messages ──────────────────────────────────────────────────────────

app.delete('/messages', async (req, res) => {
  const { tenantId, clinicId, recipientPhone } = req.query;
  let messages = readMessages();

  if (tenantId)       messages = messages.filter(m => m.tenantId !== tenantId);
  else if (clinicId)  messages = messages.filter(m => m.clinicId !== clinicId);
  else if (recipientPhone) messages = messages.filter(m => m.recipientPhone !== recipientPhone);
  else messages = [];

  await writeMessages(messages);
  res.json({ ok: true, remaining: messages.length });
});

// ─────────────────────────────────────────────────────────────────────────────

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`\nWhatsApp Simulator running → http://localhost:${PORT}`);
  console.log('⚠  WARNING: This is a simulator. No real WhatsApp messages are ever sent.\n');
});
