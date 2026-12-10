const crypto = require('crypto');

const DEFAULT_GATEWAY_URL = 'https://sms-gateway-api.rajputgirljulijuli.workers.dev';

function normalizeIndianPhone(rawPhone) {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 10) return digits;
  return '';
}

function generateSixDigitOtp() {
  return String(crypto.randomInt(100000, 999999));
}

function hashOtpCode(phone, code, secret) {
  return crypto
    .createHmac('sha256', secret || 'pankhi-otp-secret')
    .update(`${phone}:${code}`)
    .digest('hex');
}

async function sendSmsThroughGateway({ phone, message, gatewayUrl, apiKey }) {
  const baseUrl = String(gatewayUrl || process.env.SMS_GATEWAY_URL || DEFAULT_GATEWAY_URL).replace(/\/+$/, '');
  const key = String(apiKey || process.env.SMS_GATEWAY_API_KEY || '').trim();
  if (!key) {
    throw new Error('SMS_GATEWAY_API_KEY missing in environment');
  }

  const cleanPhone = normalizeIndianPhone(phone);
  if (!cleanPhone) {
    throw new Error('Invalid phone number');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);

  try {
    const resp = await fetch(`${baseUrl}/api/send`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${key}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        phone: cleanPhone,
        message: String(message || '').slice(0, 320)
      }),
      signal: controller.signal
    });

    const data = await resp.json().catch(() => ({}));
    if (!resp.ok || !data.success) {
      throw new Error(data.error || data.message || `Gateway HTTP ${resp.status}`);
    }

    return {
      gatewaySmsId: data.id ? String(data.id) : '',
      status: data.status || 'pending'
    };
  } finally {
    clearTimeout(timer);
  }
}

async function sendOtpWithRetry(params, maxRetries = 2) {
  let lastErr = null;
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const result = await sendSmsThroughGateway(params);
      return { ok: true, attempts: attempt, ...result };
    } catch (err) {
      lastErr = err;
      if (attempt < maxRetries) {
        await new Promise((r) => setTimeout(r, 700));
      }
    }
  }
  return {
    ok: false,
    attempts: maxRetries,
    error: lastErr?.message || 'SMS Gateway error'
  };
}

module.exports = {
  DEFAULT_GATEWAY_URL,
  normalizeIndianPhone,
  generateSixDigitOtp,
  hashOtpCode,
  sendSmsThroughGateway,
  sendOtpWithRetry
};
