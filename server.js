require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const mongoose = require('mongoose');
const cors = require('cors');
const crypto = require('crypto');
const path = require('path');
const https = require('https');
const { RtcTokenBuilder, RtcRole } = require('agora-token');

let smsGateway = null;
try {
  smsGateway = require('./smsGateway');
} catch (_) {
  smsGateway = null;
}

const DEFAULT_GATEWAY_URL = smsGateway?.DEFAULT_GATEWAY_URL || '';

function normalizeIndianPhone(raw) {
  if (typeof smsGateway?.normalizeIndianPhone === 'function') {
    return smsGateway.normalizeIndianPhone(raw);
  }
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 10) return digits;
  return '';
}

function generateSixDigitOtp() {
  if (typeof smsGateway?.generateSixDigitOtp === 'function') {
    return smsGateway.generateSixDigitOtp();
  }
  return String(Math.floor(100000 + Math.random() * 900000));
}

function hashOtpCode(phone, otpCode, secret) {
  if (typeof smsGateway?.hashOtpCode === 'function') {
    return smsGateway.hashOtpCode(phone, otpCode, secret);
  }
  return crypto.createHmac('sha256', String(secret || 'pankhi-otp-secret')).update(`${phone}:${otpCode}`).digest('hex');
}

async function sendOtpWithRetry(payload, maxRetries = 2) {
  if (typeof smsGateway?.sendOtpWithRetry === 'function') {
    return smsGateway.sendOtpWithRetry(payload, maxRetries);
  }
  return { ok: false, attempts: 1, error: 'SMS gateway not configured' };
}

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' },
  pingTimeout: 20000,
  pingInterval: 10000
});

app.use(cors());
app.use(express.json({ limit: '15mb' }));
app.use(express.static(__dirname));

const PORT = process.env.PORT || 3000;
const MONGO_URI = process.env.MONGO_URI;
const ENV_ADMIN_PIN = process.env.ADMIN_PIN || '1234';
const SECRET_ADMIN_SLUG = 'maka-bhosda';
const SECRET_ADMIN_API_BASE = `/api/${SECRET_ADMIN_SLUG}`;
const DEFAULT_WHATSAPP = '919756790689';
const APP_VERSION = process.env.APP_VERSION || '2026.12.12.1';
const AGORA_APP_ID = process.env.AGORA_APP_ID || '8e5d2860668e4342a4fa1ed48a483df9';
const AGORA_APP_CERTIFICATE = process.env.AGORA_APP_CERTIFICATE || 'd47b900e66254a759e2a2f47026d9b0d';
const INITIAL_FREE_COINS = 20;

const TELEGRAM_BOT_TOKEN = String(process.env.TELEGRAM_BOT_TOKEN || '').trim();
const TELEGRAM_CHAT_ID = String(process.env.TELEGRAM_CHAT_ID || '').trim();

const SMS_GATEWAY_URL = process.env.SMS_GATEWAY_URL || DEFAULT_GATEWAY_URL;
const SMS_GATEWAY_API_KEY = process.env.SMS_GATEWAY_API_KEY || '';
const OTP_SECRET = process.env.OTP_SECRET || process.env.AGORA_APP_CERTIFICATE || 'pankhi-otp-secret';
const OTP_EXPIRY_MS = Number(process.env.OTP_EXPIRY_MS || 5 * 60 * 1000);
const OTP_RESEND_COOLDOWN_MS = Number(process.env.OTP_RESEND_COOLDOWN_MS || 45 * 1000);
const OTP_MAX_SENDS_PER_HOUR = Number(process.env.OTP_MAX_SENDS_PER_HOUR || 5);
const OTP_MAX_VERIFY_ATTEMPTS = Number(process.env.OTP_MAX_VERIFY_ATTEMPTS || 5);
const REQUIRE_OTP_FOR_SIGNUP = String(process.env.REQUIRE_OTP_FOR_SIGNUP || 'true').toLowerCase() !== 'false';

if (!MONGO_URI) {
  console.error('❌ MONGO_URI missing in environment variables');
} else {
  mongoose.connect(MONGO_URI)
    .then(() => console.log('✅ Pankhi MongoDB Connected'))
    .catch((err) => console.error('❌ MongoDB Error:', err.message));
}

function hashPassword(rawPass) {
  return crypto.createHash('sha256').update(String(rawPass)).digest('hex');
}

function buildAgoraRtcToken(channelName, uid = 0) {
  if (!AGORA_APP_ID || !AGORA_APP_CERTIFICATE) return null;
  const nowSec = Math.floor(Date.now() / 1000);
  const expireSec = nowSec + 3600;
  return RtcTokenBuilder.buildTokenWithUid(
    AGORA_APP_ID,
    AGORA_APP_CERTIFICATE,
    channelName,
    Number(uid) || 0,
    RtcRole.PUBLISHER,
    expireSec,
    expireSec
  );
}

const COIN_PACKS = [
  { id: 'pack_50', rupees: 50, coins: 100, tag: 'Starter' },
  { id: 'pack_100', rupees: 100, coins: 200, tag: 'Popular' },
  { id: 'pack_200', rupees: 200, coins: 400, tag: 'Standard' },
  { id: 'pack_250', rupees: 250, coins: 500, tag: 'Value' },
  { id: 'pack_500', rupees: 500, coins: 1000, tag: 'Mega' },
  { id: 'pack_600_offer', rupees: 600, coins: 1500, tag: '🔥 Offer 1500' },
  { id: 'pack_800_offer', rupees: 800, coins: 2000, tag: '🔥 Offer 2000' }
];

const GIFT_CATALOG = {
  chappal: { id: 'chappal', name: 'Chappal', emoji: '🩴', coins: 5, hostShare: 0, sysShare: 5 },
  anda: { id: 'anda', name: 'Anda', emoji: '🥚', coins: 5, hostShare: 0, sysShare: 5 },
  tamatar: { id: 'tamatar', name: 'Tamatar', emoji: '🍅', coins: 5, hostShare: 0, sysShare: 5 },
  potty: { id: 'potty', name: 'Potty', emoji: '💩', coins: 10, hostShare: 0, sysShare: 10 },
  gulab: { id: 'gulab', name: 'Gulab', emoji: '🌹', coins: 10, hostShare: 5, sysShare: 5 },
  chocolate: { id: 'chocolate', name: 'Chocolate', emoji: '🍫', coins: 20, hostShare: 10, sysShare: 10 },
  dil: { id: 'dil', name: 'Dil', emoji: '💖', coins: 50, hostShare: 25, sysShare: 25 },
  ring: { id: 'ring', name: 'Ring', emoji: '💍', coins: 100, hostShare: 50, sysShare: 50 }
};

function makeEmptyGiftCounts() {
  return {
    chappal: 0,
    anda: 0,
    tamatar: 0,
    potty: 0,
    gulab: 0,
    chocolate: 0,
    dil: 0,
    ring: 0
  };
}

const WEEKLY_CHECKIN_REWARDS = [10, 20, 30, 40, 50, 60, 70];

function getIstDateStr(offsetDays = 0) {
  const istMs = Date.now() + 5.5 * 3600 * 1000 + offsetDays * 86400 * 1000;
  return new Date(istMs).toISOString().slice(0, 10);
}

function computeCheckinSummary(userDoc) {
  const todayStr = getIstDateStr(0);
  const yesterdayStr = getIstDateStr(-1);
  let streakIndex = Number(userDoc.checkinStreakIndex || 0);
  const lastDate = String(userDoc.lastCheckinDate || '');

  if (lastDate && lastDate !== todayStr && lastDate !== yesterdayStr) {
    streakIndex = 0;
  }

  const claimedToday = lastDate === todayStr;
  const activeDayIndex = claimedToday
    ? Math.max(0, Math.min(6, streakIndex - 1))
    : Math.max(0, Math.min(6, streakIndex));

  return {
    todayStr,
    yesterdayStr,
    streakIndex,
    activeDayIndex,
    claimedToday,
    rewardToday: WEEKLY_CHECKIN_REWARDS[activeDayIndex] || 10,
    rewards: WEEKLY_CHECKIN_REWARDS
  };
}

function fetchJsonHttps(urlStr, timeoutMs = 6000) {
  return new Promise((resolve) => {
    try {
      const req = https.get(urlStr, {
        headers: { 'User-Agent': 'PankhiAudioClub/1.0' }
      }, (resp) => {
        if (resp.statusCode && (resp.statusCode < 200 || resp.statusCode >= 300)) {
          resp.resume();
          return resolve(null);
        }
        let raw = '';
        resp.setEncoding('utf8');
        resp.on('data', (chunk) => {
          raw += chunk;
          if (raw.length > 2 * 1024 * 1024) {
            req.destroy();
            resolve(null);
          }
        });
        resp.on('end', () => {
          try {
            resolve(JSON.parse(raw));
          } catch (_) {
            resolve(null);
          }
        });
      });
      req.setTimeout(timeoutMs, () => {
        req.destroy();
        resolve(null);
      });
      req.on('error', () => resolve(null));
    } catch (_) {
      resolve(null);
    }
  });
}

const musicSearchCache = new Map();
const knownTracksById = new Map();

async function searchItunesSongs(term) {
  const cleanTerm = encodeURIComponent(term);
  const url = `https://itunes.apple.com/search?term=${cleanTerm}&media=music&entity=song&country=IN&limit=8`;
  const data = await fetchJsonHttps(url, 6000);
  if (!data || !Array.isArray(data.results)) return [];

  return data.results
    .filter((item) => item && item.previewUrl)
    .map((item) => {
      const durSec = Math.max(10, Math.round((Number(item.trackTimeMillis) || 30000) / 1000));
      const tr = {
        id: `it_${item.trackId || crypto.randomBytes(4).toString('hex')}`,
        title: String(item.trackName || 'Song').trim().slice(0, 65),
        artist: String(item.artistName || 'Artist').trim().slice(0, 45),
        durationSec: Math.min(durSec, 30),
        fullDurationSec: durSec,
        audioUrl: String(item.previewUrl)
      };
      knownTracksById.set(tr.id, tr);
      return tr;
    });
}

async function searchAudiusSongs(term) {
  const cleanTerm = encodeURIComponent(term);
  const url = `https://discoveryprovider.audius.co/v1/tracks/search?query=${cleanTerm}&app_name=PankhiClub`;
  const data = await fetchJsonHttps(url, 6000);
  if (!data || !Array.isArray(data.data)) return [];

  return data.data
    .filter((item) => item && item.id && item.title)
    .slice(0, 6)
    .map((item) => {
      const durSec = Math.max(15, Number(item.duration) || 180);
      const tr = {
        id: `au_${item.id}`,
        title: String(item.title || 'Track').trim().slice(0, 65),
        artist: String(item.user?.name || 'Audius').trim().slice(0, 45),
        durationSec: durSec,
        fullDurationSec: durSec,
        audioUrl: `https://discoveryprovider.audius.co/v1/tracks/${encodeURIComponent(item.id)}/stream?app_name=PankhiClub`
      };
      knownTracksById.set(tr.id, tr);
      return tr;
    });
}

async function searchMusicCatalog(queryStr = '', moodStr = '') {
  const q = String(queryStr || '').trim();
  const mood = String(moodStr || '').trim().toLowerCase();

  const searchQuery = q
    ? q
    : (mood === 'love' ? 'hindi romantic song'
      : mood === 'breakup' ? 'sad hindi song'
      : mood === 'rj' ? 'bollywood hits'
      : 'hindi song bollywood');

  const cacheKey = `${searchQuery.toLowerCase()}`;
  const cached = musicSearchCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < 5 * 60 * 1000) {
    return cached.tracks;
  }

  const [itunesList, audiusList] = await Promise.all([
    searchItunesSongs(searchQuery),
    searchAudiusSongs(searchQuery)
  ]);

  const combined = [...itunesList, ...audiusList].slice(0, 12);
  musicSearchCache.set(cacheKey, { ts: Date.now(), tracks: combined });
  return combined;
}

const BOT_FEMALE_PROFILES = [
  {
    _id: 'bot_female_priya',
    name: 'Priya',
    gender: 'female',
    isRj: false,
    isFounder: false,
    avatar: '',
    language: 'Hindi',
    isOnline: true,
    isBot: true,
    likesCount: 24,
    giftsSentCount: 4,
    giftsReceivedCount: 18,
    giftCountsReceived: { ...makeEmptyGiftCounts(), gulab: 8, chocolate: 5, dil: 3, ring: 1 },
    followersCount: 42,
    followingCount: 11,
    replies: [
      'Hi! Kaise ho aap? 😊',
      'Aaj din kaisa chal raha hai?',
      'Baat karke achha laga, kya kar rahe ho abhi?',
      'Achha chalo, main thoda busy ho rahi hoon abhi!'
    ]
  },
  {
    _id: 'bot_female_ananya',
    name: 'Ananya',
    gender: 'female',
    isRj: false,
    isFounder: false,
    avatar: '',
    language: 'Hinglish',
    isOnline: true,
    isBot: true,
    likesCount: 39,
    giftsSentCount: 7,
    giftsReceivedCount: 25,
    giftCountsReceived: { ...makeEmptyGiftCounts(), gulab: 11, chocolate: 6, dil: 4, ring: 2 },
    followersCount: 64,
    followingCount: 19,
    replies: [
      'Hello ji! Kahan se ho aap? ✨',
      'Music sunna pasand hai aapko?',
      'Haan bilkul, mood kaafi chill hai aaj.',
      'Chalo baad mein baat karte hain abhi.'
    ]
  },
  {
    _id: 'bot_female_kavya',
    name: 'Kavya',
    gender: 'female',
    isRj: false,
    isFounder: false,
    avatar: '',
    language: 'Hindi',
    isOnline: true,
    isBot: true,
    likesCount: 19,
    giftsSentCount: 2,
    giftsReceivedCount: 14,
    giftCountsReceived: { ...makeEmptyGiftCounts(), gulab: 7, chocolate: 4, dil: 2, ring: 1 },
    followersCount: 31,
    followingCount: 8,
    replies: [
      'Namaste! Kya haal chal? 🌸',
      'Kya khana-peena hua?',
      'Sahi hai, aise hi muskurate raho.',
      'Abhi thoda kaam aa gaya, bye!'
    ]
  }
];

function getBotProfileById(id) {
  return BOT_FEMALE_PROFILES.find((b) => String(b._id) === String(id)) || null;
}

const botReplyCountMap = new Map();
const memOtpStore = new Map();
const memSmsLogs = [];

const adminSessions = new Map();
const adminFailedAttempts = new Map();
let runtimeAdminPin = String(ENV_ADMIN_PIN || '1234').trim();

function getClientIp(req) {
  const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return fwd || req.ip || 'unknown';
}

function createAdminSessionToken() {
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = Date.now() + 4 * 60 * 60 * 1000;
  adminSessions.set(token, expiresAt);
  return { token, expiresAt };
}

function verifyAdminToken(req) {
  const authHeader = String(req.headers['authorization'] || '');
  const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const headerToken = String(req.headers['x-admin-token'] || '').trim();
  const token = bearerToken || headerToken;
  if (!token) return false;

  const exp = adminSessions.get(token);
  if (!exp) return false;
  if (Date.now() > exp) {
    adminSessions.delete(token);
    return false;
  }
  return true;
}

function requireAdminAuth(req, res, next) {
  if (!verifyAdminToken(req)) {
    return res.status(401).json({ success: false, error: 'Unauthorized admin session' });
  }
  return next();
}

function safeCompareSecret(a, b) {
  const aBuf = Buffer.from(String(a || ''));
  const bBuf = Buffer.from(String(b || ''));
  return aBuf.length > 0 && aBuf.length === bBuf.length && crypto.timingSafeEqual(aBuf, bBuf);
}

const giftBreakdownSchema = new mongoose.Schema({
  chappal: { type: Number, default: 0 },
  anda: { type: Number, default: 0 },
  tamatar: { type: Number, default: 0 },
  potty: { type: Number, default: 0 },
  gulab: { type: Number, default: 0 },
  chocolate: { type: Number, default: 0 },
  dil: { type: Number, default: 0 },
  ring: { type: Number, default: 0 }
}, { _id: false });

const userSchema = new mongoose.Schema({
  phone: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  passwordHash: { type: String, default: '' },
  failedLoginAttempts: { type: Number, default: 0 },
  loginLockUntil: { type: Number, default: 0 },
  gender: { type: String, enum: ['male', 'female'], required: true },
  isRj: { type: Boolean, default: false },
  isFounder: { type: Boolean, default: false },
  avatar: { type: String, default: '' },
  language: { type: String, default: 'Hindi' },
  preferredLanguage: { type: String, default: 'en' },
  deviceId: { type: String, default: '', index: true },
  deviceApproved: { type: Boolean, default: true },
  femaleApproved: { type: Boolean, default: true },
  voiceVerified: { type: Boolean, default: false },
  voiceScore: { type: Number, default: 0 },
  coins: { type: Number, default: INITIAL_FREE_COINS },
  earnedCoins: { type: Number, default: 0 },
  likedBy: [{ type: String }],
  giftsSentCount: { type: Number, default: 0 },
  giftsReceivedCount: { type: Number, default: 0 },
  giftCountsReceived: { type: giftBreakdownSchema, default: () => ({}) },
  checkinStreakIndex: { type: Number, default: 0 },
  lastCheckinDate: { type: String, default: '' },
  referralBonusRupees: { type: Number, default: 0 },
  referredCount: { type: Number, default: 0 },
  referredBy: { type: String, default: '' },
  firstRechargeRewardGiven: { type: Boolean, default: false },
  maleMsgCounter: { type: Number, default: 0 },
  lastRoomMsgAt: { type: Number, default: 0 },
  lastRoomMsgText: { type: String, default: '' },
  leakWarnings: { type: Number, default: 0 },
  isBanned: { type: Boolean, default: false },
  upiId: { type: String, default: '' },
  following: [{ type: String }],
  friends: [{ type: String }],
  blockedUsers: [{ type: String }],
  isOnline: { type: Boolean, default: true },
  lastSeen: { type: Date, default: Date.now }
}, { timestamps: true });

const User = mongoose.model('User', userSchema);

const rechargeRequestSchema = new mongoose.Schema({
  userId: { type: String, required: true },
  userName: { type: String, required: true },
  phone: { type: String, required: true },
  packId: { type: String, required: true },
  rupees: { type: Number, required: true },
  coins: { type: Number, required: true },
  utrRef: { type: String, required: true, unique: true },
  status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
  adminNote: { type: String, default: '' }
}, { timestamps: true });

const RechargeRequest = mongoose.model('RechargeRequest', rechargeRequestSchema);

const dmSchema = new mongoose.Schema({
  pairKey: { type: String, required: true, index: true },
  senderId: { type: String, required: true },
  senderName: { type: String, required: true },
  senderGender: { type: String, default: 'male' },
  receiverId: { type: String, required: true },
  msgType: { type: String, enum: ['text', 'image', 'audio'], default: 'text' },
  text: { type: String, default: '' },
  mediaData: { type: String, default: '' },
  unlockedBy: [{ type: String }],
  isRead: { type: Boolean, default: false },
  time: { type: String, required: true }
}, { timestamps: true });

const DirectMessage = mongoose.model('DirectMessage', dmSchema);

const withdrawalSchema = new mongoose.Schema({
  userId: { type: String, required: true },
  userName: { type: String, required: true },
  phone: { type: String, required: true },
  upiId: { type: String, required: true },
  coinsAmount: { type: Number, required: true },
  rupeesAmount: { type: Number, required: true },
  status: { type: String, enum: ['pending', 'paid', 'rejected'], default: 'pending' },
  adminNote: { type: String, default: '' }
}, { timestamps: true });

const Withdrawal = mongoose.model('Withdrawal', withdrawalSchema);

const configSchema = new mongoose.Schema({
  key: { type: String, default: 'main', unique: true },
  freeMode: { type: Boolean, default: false },
  adminPin: { type: String, default: '' },
  adminUpiId: { type: String, default: '' },
  adminQrImage: { type: String, default: '' },
  adminUpiId2: { type: String, default: '' },
  adminQrImage2: { type: String, default: '' },
  adminPayeeName: { type: String, default: 'Pankhi Official' },
  paymentNote: { type: String, default: 'Pankhi Coins Recharge' },
  whatsappNumber: { type: String, default: DEFAULT_WHATSAPP },
  systemSavedCoins: { type: Number, default: 0 }
}, { timestamps: true });

const AppConfig = mongoose.model('AppConfig', configSchema);

const otpChallengeSchema = new mongoose.Schema({
  phone: { type: String, required: true, unique: true, index: true },
  deviceId: { type: String, default: '' },
  otpHash: { type: String, default: '' },
  expiresAt: { type: Number, default: 0 },
  attempts: { type: Number, default: 0 },
  verified: { type: Boolean, default: false },
  verifiedAt: { type: Number, default: 0 },
  consumed: { type: Boolean, default: false },
  lastSentAt: { type: Number, default: 0 },
  sendHistory: [{ type: Number }],
  lastGatewaySmsId: { type: String, default: '' },
  lastStatus: { type: String, default: 'none' }
}, { timestamps: true });

const OtpChallenge = mongoose.model('OtpChallenge', otpChallengeSchema);

const smsLogSchema = new mongoose.Schema({
  phone: { type: String, required: true, index: true },
  deviceId: { type: String, default: '' },
  gatewaySmsId: { type: String, default: '' },
  status: { type: String, required: true },
  attempts: { type: Number, default: 1 },
  error: { type: String, default: '' }
}, { timestamps: true });

const SmsLog = mongoose.model('SmsLog', smsLogSchema);

// ================= TELEGRAM BOT & APPROVAL HELPERS =================

function isTelegramEnabled() {
  return Boolean(TELEGRAM_BOT_TOKEN && TELEGRAM_CHAT_ID);
}

async function tgApiCall(method, payload) {
  if (!isTelegramEnabled() || typeof fetch !== 'function') return null;
  try {
    const res = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    return await res.json();
  } catch (err) {
    console.error('Telegram API error:', err.message);
    return null;
  }
}

function sendTelegramAlert(text, replyMarkup = null) {
  if (!isTelegramEnabled()) return;
  const payload = {
    chat_id: TELEGRAM_CHAT_ID,
    text,
    parse_mode: 'HTML'
  };
  if (replyMarkup) payload.reply_markup = replyMarkup;
  tgApiCall('sendMessage', payload).catch(() => {});
}

async function applyRechargeDecision(rechargeId, status) {
  const rDoc = await RechargeRequest.findById(rechargeId);
  if (!rDoc) return { ok: false, error: 'Not found' };
  if (rDoc.status !== 'pending') {
    return { ok: true, alreadyDone: true, status: rDoc.status, doc: rDoc };
  }

  if (status === 'approved') {
    const buyer = await User.findByIdAndUpdate(rDoc.userId, { $inc: { coins: rDoc.coins } }, { new: true });
    if (buyer && buyer.referredBy && !buyer.firstRechargeRewardGiven) {
      const refUser = await User.findById(buyer.referredBy);
      if (refUser && refUser.gender === 'male' && buyer.gender === 'male') {
        refUser.coins = (refUser.coins || 0) + 50;
        await refUser.save();
      }
      buyer.firstRechargeRewardGiven = true;
      await buyer.save();
    }
  }
  rDoc.status = status;
  await rDoc.save();
  return { ok: true, alreadyDone: false, status: rDoc.status, doc: rDoc };
}

async function applyWithdrawalDecision(withdrawalId, status) {
  const wd = await Withdrawal.findById(withdrawalId);
  if (!wd) return { ok: false, error: 'Not found' };
  if (wd.status !== 'pending') {
    return { ok: true, alreadyDone: true, status: wd.status, doc: wd };
  }

  if (status === 'rejected') {
    await User.findByIdAndUpdate(wd.userId, { $inc: { earnedCoins: wd.coinsAmount } });
  }
  wd.status = status;
  await wd.save();
  return { ok: true, alreadyDone: false, status: wd.status, doc: wd };
}

let tgPollingActive = false;
let tgOffset = 0;

async function pollTelegramCallbacks() {
  if (!isTelegramEnabled() || tgPollingActive || typeof fetch !== 'function') return;
  tgPollingActive = true;
  try {
    const res = await fetch(
      `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/getUpdates?offset=${tgOffset}&timeout=20&allowed_updates=${encodeURIComponent(JSON.stringify(['callback_query']))}`
    );
    const data = await res.json();
    if (data?.ok && Array.isArray(data.result)) {
      for (const upd of data.result) {
        tgOffset = Number(upd.update_id) + 1;
        const cq = upd.callback_query;
        if (!cq || !cq.data) continue;

        const fromChatId = String(cq.message?.chat?.id || cq.from?.id || '');
        if (fromChatId !== TELEGRAM_CHAT_ID) {
          await tgApiCall('answerCallbackQuery', {
            callback_query_id: cq.id,
            text: 'Unauthorized admin',
            show_alert: true
          });
          continue;
        }

        const parts = String(cq.data).split(':');
        const kind = parts[0];
        const action = parts[1];
        const targetId = parts[2];

        if (kind === 'rc' && targetId && ['approved', 'rejected'].includes(action)) {
          const outcome = await applyRechargeDecision(targetId, action);
          const label = action === 'approved' ? '✅ APPROVED' : '❌ REJECTED';
          await tgApiCall('answerCallbackQuery', {
            callback_query_id: cq.id,
            text: outcome.alreadyDone ? `Already ${outcome.status.toUpperCase()}` : label
          });
          if (cq.message && outcome.doc) {
            await tgApiCall('editMessageText', {
              chat_id: TELEGRAM_CHAT_ID,
              message_id: cq.message.message_id,
              text: `${cq.message.text || ''}\n\n<b>Status:</b> ${label}`,
              parse_mode: 'HTML'
            });
          }
        } else if (kind === 'wd' && targetId && ['paid', 'rejected'].includes(action)) {
          const outcome = await applyWithdrawalDecision(targetId, action);
          const label = action === 'paid' ? '💸 MARKED PAID' : '❌ REJECTED';
          await tgApiCall('answerCallbackQuery', {
            callback_query_id: cq.id,
            text: outcome.alreadyDone ? `Already ${outcome.status.toUpperCase()}` : label
          });
          if (cq.message && outcome.doc) {
            await tgApiCall('editMessageText', {
              chat_id: TELEGRAM_CHAT_ID,
              message_id: cq.message.message_id,
              text: `${cq.message.text || ''}\n\n<b>Status:</b> ${label}`,
              parse_mode: 'HTML'
            });
          }
        }
      }
    }
  } catch (_) {} finally {
    tgPollingActive = false;
  }
}

if (isTelegramEnabled()) {
  setInterval(pollTelegramCallbacks, 2500);
}

// ================= OTP & DB HELPERS =================

function isDbReady() {
  return mongoose.connection.readyState === 1;
}

async function getEffectiveAdminPin() {
  if (isDbReady()) {
    const cfg = await AppConfig.findOne({ key: 'main' }).select('adminPin');
    if (cfg && cfg.adminPin && String(cfg.adminPin).trim()) {
      runtimeAdminPin = String(cfg.adminPin).trim();
      return runtimeAdminPin;
    }
  }
  return runtimeAdminPin;
}

async function recordSmsLog(entry) {
  const doc = {
    phone: String(entry.phone || ''),
    deviceId: String(entry.deviceId || ''),
    gatewaySmsId: String(entry.gatewaySmsId || ''),
    status: String(entry.status || 'unknown'),
    attempts: Number(entry.attempts || 1),
    error: String(entry.error || ''),
    createdAt: new Date()
  };

  memSmsLogs.unshift(doc);
  if (memSmsLogs.length > 200) memSmsLogs.length = 200;

  if (isDbReady()) {
    try {
      await SmsLog.create(doc);
    } catch (_) {}
  }
}

async function getOrInitOtpChallenge(phone, deviceId = '') {
  if (isDbReady()) {
    let ch = await OtpChallenge.findOne({ phone });
    if (!ch) {
      ch = await OtpChallenge.create({ phone, deviceId: String(deviceId || ''), sendHistory: [] });
    }
    return ch;
  }

  let ch = memOtpStore.get(phone);
  if (!ch) {
    ch = {
      phone,
      deviceId: String(deviceId || ''),
      otpHash: '',
      expiresAt: 0,
      attempts: 0,
      verified: false,
      verifiedAt: 0,
      consumed: false,
      lastSentAt: 0,
      sendHistory: [],
      lastGatewaySmsId: '',
      lastStatus: 'none'
    };
    memOtpStore.set(phone, ch);
  }
  return ch;
}

async function saveOtpChallenge(ch) {
  if (isDbReady() && typeof ch.save === 'function') {
    await ch.save();
  }
}

async function checkIsOtpVerifiedForSignup(rawPhone, rawDeviceId = '') {
  if (!REQUIRE_OTP_FOR_SIGNUP) return true;
  const phone = normalizeIndianPhone(rawPhone);
  if (!phone) return false;

  const ch = isDbReady()
    ? await OtpChallenge.findOne({ phone })
    : memOtpStore.get(phone);

  if (!ch || !ch.verified || ch.consumed) return false;
  if (Date.now() > Number(ch.expiresAt || 0) + 10 * 60 * 1000) return false;
  if (ch.deviceId && rawDeviceId && String(ch.deviceId) !== String(rawDeviceId)) return false;
  return true;
}

async function markOtpConsumed(rawPhone) {
  const phone = normalizeIndianPhone(rawPhone);
  if (!phone) return;
  if (isDbReady()) {
    await OtpChallenge.findOneAndUpdate({ phone }, { $set: { consumed: true, verified: false } });
  } else {
    const ch = memOtpStore.get(phone);
    if (ch) {
      ch.consumed = true;
      ch.verified = false;
    }
  }
}

function safeUserPayload(u) {
  const obj = u.toObject ? u.toObject() : { ...u };
  delete obj.passwordHash;
  return obj;
}

function sanitizePublicConfig(cfg) {
  return {
    freeMode: Boolean(cfg.freeMode),
    adminUpiId: cfg.adminUpiId || '',
    adminQrImage: cfg.adminQrImage || '',
    adminUpiId2: cfg.adminUpiId2 || '',
    adminQrImage2: cfg.adminQrImage2 || '',
    adminPayeeName: cfg.adminPayeeName || 'Pankhi Official',
    paymentNote: cfg.paymentNote || 'Pankhi Coins Recharge',
    whatsappNumber: cfg.whatsappNumber || DEFAULT_WHATSAPP
  };
}

async function getConfig() {
  if (!isDbReady()) {
    return {
      freeMode: false,
      adminPin: runtimeAdminPin,
      adminUpiId: '',
      adminQrImage: '',
      adminUpiId2: '',
      adminQrImage2: '',
      adminPayeeName: 'Pankhi Official',
      paymentNote: 'Pankhi Coins Recharge',
      whatsappNumber: DEFAULT_WHATSAPP,
      systemSavedCoins: 0
    };
  }
  let cfg = await AppConfig.findOne({ key: 'main' });
  if (!cfg) {
    cfg = await AppConfig.create({ key: 'main', adminPin: runtimeAdminPin, whatsappNumber: DEFAULT_WHATSAPP });
  }
  return cfg;
}

async function addSystemSavings(coins) {
  if (!coins || coins <= 0 || !isDbReady()) return;
  await AppConfig.findOneAndUpdate(
    { key: 'main' },
    { $inc: { systemSavedCoins: coins } },
    { upsert: true }
  );
}

function detectContactOrSocialLeak(rawText) {
  const text = String(rawText || '').toLowerCase();
  const compact = text.replace(/[\s.\-_*()\/\\]+/g, '');
  const digitsOnly = text.replace(/\D/g, '');
  if (digitsOnly.length >= 8) {
    return 'मोबाइल नंबर शेयर करना सख़्त मना है।';
  }
  const wordDigits = text.match(/\b(zero|one|two|three|four|five|six|seven|eight|nine|ek|do|teen|char|paanch|chhe|saat|aath|nau)\b/g);
  if (wordDigits && wordDigits.length >= 5) {
    return 'शब्दों में मोबाइल नंबर लिखना मना है।';
  }
  const blockedPatterns = [
    /@[a-z0-9._]{2,}/i, /insta/i, /instagram/i, /\big\b/i, /igid/i,
    /snapchat/i, /\bsnap\b/i, /telegram/i, /\btg\b/i, /whatsapp/i,
    /wa\.me/i, /https?:\/\//i, /www\./i, /\.com\b/i, /\.in\b/i
  ];
  for (const rx of blockedPatterns) {
    if (rx.test(text) || rx.test(compact)) {
      return 'Instagram ID, सोशल हैंडल या लिंक शेयर करना मना है।';
    }
  }
  return null;
}

function getPairKey(id1, id2) {
  return [String(id1), String(id2)].sort().join('__');
}

async function checkAndPromoteFriendship(userAId, userBId) {
  if (String(userAId).startsWith('bot_') || String(userBId).startsWith('bot_')) return false;
  const pairKey = getPairKey(userAId, userBId);
  const aToB = await DirectMessage.countDocuments({ pairKey, senderId: String(userAId), receiverId: String(userBId), msgType: 'text' });
  const bToA = await DirectMessage.countDocuments({ pairKey, senderId: String(userBId), receiverId: String(userAId), msgType: 'text' });
  if (aToB >= 4 && bToA >= 4) {
    const uA = await User.findById(userAId);
    const uB = await User.findById(userBId);
    if (uA && uB) {
      const aStr = String(uA._id);
      const bStr = String(uB._id);
      let promoted = false;
      if (!(uA.friends || []).includes(bStr)) {
        uA.friends = [...(uA.friends || []), bStr];
        await uA.save();
        promoted = true;
      }
      if (!(uB.friends || []).includes(aStr)) {
        uB.friends = [...(uB.friends || []), aStr];
        await uB.save();
        promoted = true;
      }
      return promoted;
    }
  }
  return false;
}

// ================= ROOMS (AMBIENT, FRIEND/LOVE/BREAKUP/RJ, PRIVATE 2-SEAT, FOUNDERS) =================

const VALID_ROOM_TYPES = ['friend_making', 'love', 'breakup', 'rj', 'private', 'founder'];
const AMBIENT_ROOM_IDS = ['pankhi-ambient-1', 'pankhi-ambient-2'];

function normalizeRoomType(rawType) {
  if (rawType === 'voice') return 'friend_making';
  return VALID_ROOM_TYPES.includes(rawType) ? rawType : 'friend_making';
}

function makeDefaultMusicState() {
  return {
    currentTrack: null,
    isPlaying: false,
    startedAt: 0,
    pausedAtSec: 0,
    queue: []
  };
}

function makeRoomObject(roomId, title, creatorId, creatorName, roomType = 'friend_making', isAmbient = false) {
  const normType = normalizeRoomType(roomType);
  const memberSeatCount = normType === 'private' ? 1 : 6;
  return {
    roomId,
    roomType: normType,
    isAmbient: Boolean(isAmbient),
    title,
    createdBy: creatorId || null,
    createdByName: creatorName || 'Host',
    createdAt: Date.now(),
    hostSeats: [null, null],
    seats: Array(memberSeatCount).fill(null),
    seatRequests: [],
    kickedUsers: {},
    messages: [],
    music: makeDefaultMusicState()
  };
}

const roomsMap = {
  'pankhi-ambient-1': (() => {
    const r = makeRoomObject('pankhi-ambient-1', 'Dil Ki Baat Adda', 'bot_host_riya', 'Riya', 'friend_making', true);
    r.hostSeats = [
      { userId: 'bot_host_riya', name: 'Riya', avatar: '', language: 'Hindi', micOn: false, joinedAt: Date.now() - 420000 },
      { userId: 'bot_host_meera', name: 'Meera', avatar: '', language: 'Hindi', micOn: false, joinedAt: Date.now() - 310000 }
    ];
    return r;
  })(),
  'pankhi-ambient-2': (() => {
    const r = makeRoomObject('pankhi-ambient-2', 'Midnight Love Lounge', 'bot_host_tanya', 'Tanya', 'love', true);
    r.hostSeats = [
      { userId: 'bot_host_tanya', name: 'Tanya', avatar: '', language: 'Hinglish', micOn: false, joinedAt: Date.now() - 500000 },
      { userId: 'bot_host_nisha', name: 'Nisha', avatar: '', language: 'Hindi', micOn: false, joinedAt: Date.now() - 240000 }
    ];
    return r;
  })(),
  'pankhi-founders-room': makeRoomObject('pankhi-founders-room', 'Founders Room', null, 'Founders', 'founder', false)
};

async function ensureAmbientRoomsPlaying() {
  for (const ambId of AMBIENT_ROOM_IDS) {
    const r = roomsMap[ambId];
    if (!r) continue;
    if (!Array.isArray(r.hostSeats) || !r.hostSeats[0] || !r.hostSeats[1]) {
      if (ambId === 'pankhi-ambient-1') {
        r.hostSeats = [
          { userId: 'bot_host_riya', name: 'Riya', avatar: '', language: 'Hindi', micOn: false, joinedAt: Date.now() - 420000 },
          { userId: 'bot_host_meera', name: 'Meera', avatar: '', language: 'Hindi', micOn: false, joinedAt: Date.now() - 310000 }
        ];
      } else {
        r.hostSeats = [
          { userId: 'bot_host_tanya', name: 'Tanya', avatar: '', language: 'Hinglish', micOn: false, joinedAt: Date.now() - 500000 },
          { userId: 'bot_host_nisha', name: 'Nisha', avatar: '', language: 'Hindi', micOn: false, joinedAt: Date.now() - 240000 }
        ];
      }
    } else {
      r.hostSeats = r.hostSeats.map((h) => (h ? { ...h, micOn: false } : h));
    }

    if (!r.music) r.music = makeDefaultMusicState();
    if (!r.music.currentTrack || !r.music.isPlaying) {
      try {
        const list = await searchMusicCatalog('', r.roomType);
        const pick = list[0] || null;
        if (pick && pick.audioUrl) {
          r.music.currentTrack = pick;
          r.music.isPlaying = true;
          r.music.pausedAtSec = 0;
          r.music.startedAt = Date.now();
        }
      } catch (_) {}
    }
  }
}

setInterval(() => {
  ensureAmbientRoomsPlaying().catch(() => {});
}, 25000);

function countSeatedInRoom(r) {
  if (!r) return 0;
  return (r.hostSeats || []).filter(Boolean).length + (r.seats || []).filter(Boolean).length;
}

function findParticipantInRoom(r, userId) {
  if (!r || !userId) return null;
  const uid = String(userId);
  const hIdx = (r.hostSeats || []).findIndex((h) => h && String(h.userId) === uid);
  if (hIdx >= 0) {
    return { ...r.hostSeats[hIdx], seatType: 'host', seatIndex: hIdx };
  }
  const sIdx = (r.seats || []).findIndex((s) => s && String(s.userId) === uid);
  if (sIdx >= 0) {
    return { ...r.seats[sIdx], seatType: 'member', seatIndex: sIdx };
  }
  return null;
}

function isUserSeatedInRoom(r, userId) {
  return Boolean(findParticipantInRoom(r, userId));
}

function canControlMusicInRoom(r, userId) {
  if (!r || !userId) return false;
  const p = findParticipantInRoom(r, userId);
  if (!p) return false;
  return p.seatType === 'host';
}

function getMaleMembersInRoom(r) {
  return r ? (r.seats || []).filter((s) => s && s.gender === 'male' && s.userId && !String(s.userId).startsWith('bot_')) : [];
}

function getFemaleHostsInRoom(r) {
  return r ? (r.hostSeats || []).filter((h) => h && h.userId) : [];
}

function enforceHostPresenceInRoom(r) {
  if (!r || r.isAmbient || r.roomType === 'founder') return false;
  const hasHost = (r.hostSeats || []).some(Boolean);
  if (!hasHost) {
    let kicked = false;
    r.seats = (r.seats || []).map((s) => {
      if (s) kicked = true;
      return null;
    });
    if (r.music && r.music.isPlaying) {
      r.music.isPlaying = false;
      r.music.pausedAtSec = 0;
    }
    return kicked;
  }
  return false;
}

function sanitizeRoomForClient(r) {
  return {
    roomId: r.roomId,
    roomType: normalizeRoomType(r.roomType),
    maxSeats: r.roomType === 'private' ? 2 : 8,
    title: r.title,
    createdBy: r.createdBy,
    createdByName: r.createdByName,
    hostSeats: r.hostSeats,
    seats: r.seats,
    seatRequests: r.seatRequests || [],
    messages: r.messages || [],
    music: r.music || makeDefaultMusicState()
  };
}

function isRealUserRoom(r) {
  if (!r || r.isAmbient) return false;
  if (r.roomId === 'pankhi-founders-room') return true;
  const hasRealHost = (r.hostSeats || []).some((h) => h && h.userId && !String(h.userId).startsWith('bot_'));
  const hasRealSeat = (r.seats || []).some((s) => s && s.userId && !String(s.userId).startsWith('bot_'));
  return hasRealHost || hasRealSeat;
}

function getRoomsList() {
  const realRooms = [];
  const ambientRooms = [];

  Object.values(roomsMap).forEach((r) => {
    if (!r) return;
    if (r.isAmbient) {
      const activeHost = (r.hostSeats || []).find(Boolean);
      ambientRooms.push({
        roomId: r.roomId,
        roomType: normalizeRoomType(r.roomType),
        maxSeats: 8,
        title: r.title,
        ownerName: activeHost ? activeHost.name : (r.createdByName || 'Host'),
        createdBy: r.createdBy,
        hostsCount: r.hostSeats.filter(Boolean).length,
        seatsCount: r.seats.filter(Boolean).length,
        musicPlaying: Boolean(r.music && r.music.isPlaying && r.music.currentTrack),
        currentTrackTitle: r.music?.currentTrack?.title || '',
        isReal: false
      });
      return;
    }

    if (isRealUserRoom(r)) {
      const activeHost = (r.hostSeats || []).find(Boolean);
      realRooms.push({
        roomId: r.roomId,
        roomType: normalizeRoomType(r.roomType),
        maxSeats: r.roomType === 'private' ? 2 : 8,
        title: r.title,
        ownerName: activeHost ? activeHost.name : (r.createdByName || 'Host'),
        createdBy: r.createdBy,
        hostsCount: r.hostSeats.filter(Boolean).length,
        seatsCount: r.seats.filter(Boolean).length,
        musicPlaying: Boolean(r.music && r.music.isPlaying && r.music.currentTrack),
        currentTrackTitle: r.music?.currentTrack?.title || '',
        isReal: true
      });
    }
  });

  return [...realRooms, ...ambientRooms];
}

function cleanupEmptyDynamicRooms(exceptRoomId = '') {
  let changed = false;
  Object.keys(roomsMap).forEach((rid) => {
    const r = roomsMap[rid];
    if (!r || r.isAmbient || rid === 'pankhi-founders-room' || rid === exceptRoomId) return;
    enforceHostPresenceInRoom(r);
    if (!isRealUserRoom(r)) {
      delete roomsMap[rid];
      changed = true;
    }
  });
  if (changed) {
    io.emit('rooms:list', getRoomsList());
  }
}

function removeUserFromAllRooms(uid, keepRoomId = '', skipEmit = false) {
  if (!uid) return false;
  const uidStr = String(uid);
  let anyChanged = false;

  Object.values(roomsMap).forEach((r) => {
    if (!r || (keepRoomId && r.roomId === keepRoomId)) return;
    let roomChanged = false;
    r.hostSeats = r.hostSeats.map((h) => {
      if (h && String(h.userId) === uidStr) { roomChanged = true; return null; }
      return h;
    });
    r.seats = r.seats.map((s) => {
      if (s && String(s.userId) === uidStr) { roomChanged = true; return null; }
      return s;
    });
    if (enforceHostPresenceInRoom(r)) roomChanged = true;
    r.seatRequests = (r.seatRequests || []).filter((req) => String(req.userId) !== uidStr);

    if (roomChanged) {
      anyChanged = true;
      io.to(r.roomId).emit('room:state', sanitizeRoomForClient(r));
    }
  });

  cleanupEmptyDynamicRooms(keepRoomId);
  if (anyChanged && !skipEmit) {
    io.emit('rooms:list', getRoomsList());
  }
  return anyChanged;
}

async function pruneStaleUsers() {
  cleanupEmptyDynamicRooms();
  if (!isDbReady()) return;
  const cutoff = new Date(Date.now() - 25000);
  try {
    const stale = await User.find({ isOnline: true, lastSeen: { $lt: cutoff } }).select('_id');
    if (stale.length > 0) {
      await User.updateMany({ _id: { $in: stale.map((u) => u._id) } }, { $set: { isOnline: false } });
      stale.forEach((u) => removeUserFromAllRooms(u._id, '', true));
      io.emit('rooms:list', getRoomsList());
      io.emit('presence:updated');
    }
  } catch (_) {}
}
setInterval(pruneStaleUsers, 12000);

setInterval(async () => {
  if (!isDbReady()) return;
  try {
    const cfg = await getConfig();
    if (cfg.freeMode) return;
    let listDirty = false;

    for (const r of Object.values(roomsMap)) {
      if (!r || r.isAmbient || r.roomType === 'founder') continue;
      const hosts = getFemaleHostsInRoom(r);
      const maleSeats = getMaleMembersInRoom(r);
      if (!hosts.length || !maleSeats.length) continue;

      const isPrivate = r.roomType === 'private';
      const maleChargePerMin = isPrivate ? 6 : 4;
      let activeMales = 0;
      let roomDirty = false;

      for (const mSeat of maleSeats) {
        const maleDoc = await User.findById(mSeat.userId);
        if (!maleDoc || maleDoc.gender !== 'male') continue;
        if ((maleDoc.coins || 0) < maleChargePerMin) {
          r.seats = r.seats.map((s) => (s && String(s.userId) === String(mSeat.userId) ? null : s));
          roomDirty = true;
          listDirty = true;
          io.to(r.roomId).emit('room:kicked_member', {
            roomId: r.roomId,
            targetUserId: String(mSeat.userId),
            reason: 'LOW_COINS'
          });
          continue;
        }
        maleDoc.coins -= maleChargePerMin;
        await maleDoc.save();
        await addSystemSavings(maleChargePerMin);
        activeMales++;
      }

      if (activeMales > 0) {
        const reward = isPrivate ? 3 : (activeMales > 1 ? 2 : 1);
        for (const hSeat of hosts) {
          const hostDoc = await User.findById(hSeat.userId);
          if (hostDoc && hostDoc.gender === 'female') {
            hostDoc.earnedCoins = (hostDoc.earnedCoins || 0) + reward;
            await hostDoc.save();
          }
        }
      }

      if (roomDirty) {
        io.to(r.roomId).emit('room:state', sanitizeRoomForClient(r));
      }
    }

    if (listDirty) {
      cleanupEmptyDynamicRooms();
      io.emit('rooms:list', getRoomsList());
    }
  } catch (_) {}
}, 60000);

// ================= REST API ROUTES =================

app.get('/api/health', async (req, res) => {
  const cfg = await getConfig();
  res.json({
    ok: true,
    app: 'Pankhi',
    appVersion: APP_VERSION,
    freeMode: cfg.freeMode,
    otpRequiredForSignup: REQUIRE_OTP_FOR_SIGNUP,
    smsGatewayConfigured: Boolean(SMS_GATEWAY_API_KEY),
    telegramConfigured: isTelegramEnabled(),
    dbConnected: isDbReady()
  });
});

app.get('/api/config', async (req, res) => {
  const cfg = await getConfig();
  res.json({
    success: true,
    appVersion: APP_VERSION,
    agoraAppId: AGORA_APP_ID,
    initialFreeCoins: INITIAL_FREE_COINS,
    otpRequiredForSignup: REQUIRE_OTP_FOR_SIGNUP,
    ...sanitizePublicConfig(cfg),
    gifts: Object.values(GIFT_CATALOG),
    packs: COIN_PACKS
  });
});

app.get('/api/music/search', async (req, res) => {
  try {
    const q = String(req.query.q || '').trim();
    const mood = String(req.query.mood || '').trim();
    const tracks = await searchMusicCatalog(q, mood);
    res.json({ success: true, tracks });
  } catch (_) {
    res.json({ success: true, tracks: [] });
  }
});

app.get('/api/checkin/status', async (req, res) => {
  try {
    const userId = String(req.query.userId || '').trim();
    if (!userId) return res.status(400).json({ error: 'userId required' });
    const u = await User.findById(userId);
    if (!u) return res.status(404).json({ error: 'User not found' });
    res.json({ success: true, checkin: computeCheckinSummary(u) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/checkin/claim', async (req, res) => {
  try {
    const userId = String(req.body?.userId || '').trim();
    if (!userId) return res.status(400).json({ error: 'userId required' });
    const u = await User.findById(userId);
    if (!u) return res.status(404).json({ error: 'User not found' });

    const info = computeCheckinSummary(u);
    if (info.claimedToday) {
      return res.status(400).json({ success: false, error: 'आज का Check-In पहले ही क्लेम हो चुका है।' });
    }

    const rewardCoins = info.rewardToday;
    const nextStreak = (info.activeDayIndex + 1) >= 7 ? 0 : (info.activeDayIndex + 1);

    u.checkinStreakIndex = nextStreak;
    u.lastCheckinDate = info.todayStr;
    if (u.gender === 'female') {
      u.earnedCoins = (u.earnedCoins || 0) + rewardCoins;
    } else {
      u.coins = (u.coins || 0) + rewardCoins;
    }
    await u.save();

    res.json({
      success: true,
      rewardCoins,
      coins: u.coins,
      earnedCoins: u.earnedCoins,
      checkin: computeCheckinSummary(u)
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/user/profile', async (req, res) => {
  try {
    const targetId = String(req.query.targetUserId || '').trim();
    const viewerId = String(req.query.viewerId || '').trim();
    if (!targetId) return res.status(400).json({ error: 'targetUserId required' });

    const bot = getBotProfileById(targetId);
    if (bot) {
      const viewerDoc = viewerId && !viewerId.startsWith('bot_') ? await User.findById(viewerId) : null;
      const isFollowing = Boolean(viewerDoc && (viewerDoc.following || []).includes(String(bot._id)));
      const isLiked = Boolean(viewerDoc && (viewerDoc.following || []).includes('like_' + String(bot._id)));
      return res.json({
        success: true,
        profile: {
          _id: bot._id,
          name: bot.name,
          gender: bot.gender,
          isRj: false,
          isFounder: false,
          avatar: '',
          language: bot.language,
          isOnline: true,
          lastSeen: new Date(),
          likesCount: Number(bot.likesCount || 0) + (isLiked ? 1 : 0),
          isLiked,
          followersCount: bot.followersCount + (isFollowing ? 1 : 0),
          followingCount: bot.followingCount,
          followersList: [],
          followingList: [],
          giftsSentCount: bot.giftsSentCount,
          giftsReceivedCount: bot.giftsReceivedCount,
          giftCountsReceived: bot.giftCountsReceived,
          isFollowing
        }
      });
    }

    const targetUser = await User.findById(targetId).select('-passwordHash');
    if (!targetUser) return res.status(404).json({ error: 'User not found' });

    const followerDocs = await User.find({ following: String(targetUser._id) }).select('name gender isRj isFounder avatar isOnline lastSeen language');
    const followingDocs = (targetUser.following || []).length
      ? await User.find({ _id: { $in: targetUser.following } }).select('name gender isRj isFounder avatar isOnline lastSeen language')
      : [];

    const viewerDoc = viewerId && !viewerId.startsWith('bot_') ? await User.findById(viewerId) : null;
    const isFollowing = Boolean(viewerDoc && (viewerDoc.following || []).includes(String(targetUser._id)));
    const likedList = (targetUser.likedBy || []).map(String);
    const isLiked = Boolean(viewerId && likedList.includes(viewerId));

    res.json({
      success: true,
      profile: {
        _id: String(targetUser._id),
        name: targetUser.name,
        gender: targetUser.gender,
        isRj: Boolean(targetUser.isRj),
        isFounder: Boolean(targetUser.isFounder),
        avatar: targetUser.avatar || '',
        language: targetUser.language || 'Hindi',
        preferredLanguage: targetUser.preferredLanguage || 'en',
        isOnline: Boolean(targetUser.isOnline),
        lastSeen: targetUser.lastSeen || targetUser.updatedAt || new Date(),
        likesCount: likedList.length,
        isLiked,
        followersCount: followerDocs.length,
        followingCount: followingDocs.length,
        followersList: followerDocs,
        followingList: followingDocs,
        giftsSentCount: Number(targetUser.giftsSentCount || 0),
        giftsReceivedCount: Number(targetUser.giftsReceivedCount || 0),
        giftCountsReceived: targetUser.giftCountsReceived || makeEmptyGiftCounts(),
        isFollowing
      }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/user/like', async (req, res) => {
  try {
    const viewerId = String(req.body?.viewerId || '').trim();
    const targetId = String(req.body?.targetUserId || '').trim();
    if (!viewerId || !targetId) {
      return res.status(400).json({ error: 'Invalid like request' });
    }

    const bot = getBotProfileById(targetId);
    if (bot) {
      const viewer = await User.findById(viewerId);
      const marker = 'like_' + String(bot._id);
      let isLiked = false;
      if (viewer) {
        const has = (viewer.following || []).includes(marker);
        if (has) {
          viewer.following = (viewer.following || []).filter((x) => x !== marker);
          isLiked = false;
        } else {
          viewer.following = [...(viewer.following || []), marker];
          isLiked = true;
        }
        await viewer.save();
      }
      return res.json({
        success: true,
        isLiked,
        likesCount: Number(bot.likesCount || 0) + (isLiked ? 1 : 0)
      });
    }

    const targetUser = await User.findById(targetId);
    if (!targetUser) return res.status(404).json({ error: 'User not found' });

    const currentLiked = (targetUser.likedBy || []).map(String);
    const alreadyLiked = currentLiked.includes(viewerId);
    if (alreadyLiked) {
      targetUser.likedBy = currentLiked.filter((id) => id !== viewerId);
    } else {
      targetUser.likedBy = [...currentLiked, viewerId];
    }
    await targetUser.save();

    res.json({
      success: true,
      isLiked: !alreadyLiked,
      likesCount: (targetUser.likedBy || []).length
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/user/follow', async (req, res) => {
  try {
    const viewerId = String(req.body?.viewerId || '').trim();
    const targetId = String(req.body?.targetUserId || '').trim();
    if (!viewerId || !targetId || viewerId === targetId) {
      return res.status(400).json({ error: 'Invalid follow request' });
    }

    const viewer = await User.findById(viewerId);
    if (!viewer) return res.status(404).json({ error: 'User not found' });

    const already = (viewer.following || []).includes(targetId);
    if (already) {
      viewer.following = (viewer.following || []).filter((id) => id !== targetId);
    } else {
      viewer.following = [...(viewer.following || []), targetId];
    }
    await viewer.save();

    let followersCount = 0;
    const followingCount = (viewer.following || []).filter((x) => !String(x).startsWith('like_')).length;

    const bot = getBotProfileById(targetId);
    if (bot) {
      followersCount = bot.followersCount + (!already ? 1 : 0);
    } else {
      followersCount = await User.countDocuments({ following: targetId });
    }

    io.emit('presence:updated');
    res.json({
      success: true,
      isFollowing: !already,
      followersCount,
      followingCount
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/agora/token', (req, res) => {
  try {
    const rawChannel = String(req.body?.channel || '').trim();
    const uid = Number(req.body?.uid) || 0;
    const channelName = rawChannel.replace(/[^a-zA-Z0-9_]/g, '_').slice(0, 60) || 'pankhi_room';
    const token = buildAgoraRtcToken(channelName, uid);
    res.json({
      success: true,
      appId: AGORA_APP_ID,
      channelName,
      uid,
      token
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/auth/send-otp', async (req, res) => {
  try {
    const phone = normalizeIndianPhone(req.body?.phone);
    const deviceId = String(req.body?.deviceId || '').trim();

    if (!phone) {
      return res.status(400).json({ success: false, error: 'सही 10 अंकों का मोबाइल नंबर डालें' });
    }

    const existingUser = await User.findOne({ phone });
    if (existingUser && existingUser.isBanned) {
      return res.status(403).json({ success: false, error: 'यह अकाउंट सस्पेंड है।' });
    }

    const now = Date.now();
    const ch = await getOrInitOtpChallenge(phone, deviceId);

    if (ch.lastSentAt && now - Number(ch.lastSentAt) < OTP_RESEND_COOLDOWN_MS) {
      const waitSec = Math.ceil((OTP_RESEND_COOLDOWN_MS - (now - Number(ch.lastSentAt))) / 1000);
      return res.status(429).json({
        success: false,
        retryAfterSec: waitSec,
        error: `कृपया ${waitSec} सेकंड बाद दोबारा OTP भेजें`
      });
    }

    const oneHourAgo = now - 60 * 60 * 1000;
    const recentSends = (ch.sendHistory || []).filter((ts) => Number(ts) >= oneHourAgo);
    if (recentSends.length >= OTP_MAX_SENDS_PER_HOUR) {
      await recordSmsLog({
        phone,
        deviceId,
        status: 'blocked',
        error: 'Hourly OTP rate limit exceeded'
      });
      return res.status(429).json({
        success: false,
        error: 'इस नंबर पर 1 घंटे की OTP सीमा पूरी हो गई है'
      });
    }

    const otpCode = generateSixDigitOtp();
    const message = `Your Pankhi OTP is ${otpCode}. Valid for 5 minutes.`;

    const sendRes = await sendOtpWithRetry({
      phone,
      message,
      gatewayUrl: SMS_GATEWAY_URL,
      apiKey: SMS_GATEWAY_API_KEY
    }, 2);

    if (!sendRes.ok) {
      ch.lastStatus = 'failed';
      await saveOtpChallenge(ch);
      await recordSmsLog({
        phone,
        deviceId,
        status: 'failed',
        attempts: sendRes.attempts,
        error: sendRes.error
      });
      return res.status(502).json({
        success: false,
        error: 'OTP भेजने में समस्या आई, कृपया थोड़ी देर बाद फिर प्रयास करें'
      });
    }

    ch.deviceId = deviceId || ch.deviceId || '';
    ch.otpHash = hashOtpCode(phone, otpCode, OTP_SECRET);
    ch.expiresAt = now + OTP_EXPIRY_MS;
    ch.attempts = 0;
    ch.verified = false;
    ch.verifiedAt = 0;
    ch.consumed = false;
    ch.lastSentAt = now;
    ch.sendHistory = [...recentSends, now];
    ch.lastGatewaySmsId = sendRes.gatewaySmsId || '';
    ch.lastStatus = sendRes.status || 'pending';
    await saveOtpChallenge(ch);

    await recordSmsLog({
      phone,
      deviceId,
      gatewaySmsId: sendRes.gatewaySmsId || '',
      status: sendRes.status || 'pending',
      attempts: sendRes.attempts
    });

    return res.json({
      success: true,
      phone,
      expiresInSec: Math.floor(OTP_EXPIRY_MS / 1000),
      resendAfterSec: Math.floor(OTP_RESEND_COOLDOWN_MS / 1000),
      message: 'OTP आपके मोबाइल नंबर पर भेज दिया गया है'
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message || 'OTP send failed' });
  }
});

app.post('/api/auth/verify-otp', async (req, res) => {
  try {
    const phone = normalizeIndianPhone(req.body?.phone);
    const otp = String(req.body?.otp || '').trim();
    const deviceId = String(req.body?.deviceId || '').trim();

    if (!phone || !/^\d{6}$/.test(otp)) {
      return res.status(400).json({ success: false, error: '6 अंकों का सही OTP डालें' });
    }

    const ch = isDbReady()
      ? await OtpChallenge.findOne({ phone })
      : memOtpStore.get(phone);

    if (!ch || !ch.otpHash || !ch.expiresAt) {
      return res.status(400).json({ success: false, error: 'पहले इस नंबर पर OTP मँगवाएं' });
    }

    const now = Date.now();
    if (now > Number(ch.expiresAt)) {
      ch.otpHash = '';
      ch.lastStatus = 'expired';
      await saveOtpChallenge(ch);
      return res.status(400).json({ success: false, error: 'OTP एक्सपायर हो गया है, कृपया Resend करें' });
    }

    if ((ch.attempts || 0) >= OTP_MAX_VERIFY_ATTEMPTS) {
      ch.otpHash = '';
      ch.lastStatus = 'locked';
      await saveOtpChallenge(ch);
      return res.status(429).json({ success: false, error: 'बहुत बार गलत OTP डाला गया, नया OTP मँगवाएं' });
    }

    const expectedHash = String(ch.otpHash);
    const actualHash = hashOtpCode(phone, otp, OTP_SECRET);
    const matched =
      expectedHash.length === actualHash.length &&
      crypto.timingSafeEqual(Buffer.from(expectedHash, 'hex'), Buffer.from(actualHash, 'hex'));

    if (!matched) {
      ch.attempts = (ch.attempts || 0) + 1;
      await saveOtpChallenge(ch);
      const remaining = Math.max(0, OTP_MAX_VERIFY_ATTEMPTS - ch.attempts);
      return res.status(400).json({
        success: false,
        error: `गलत OTP है (${remaining} प्रयास शेष)`
      });
    }

    ch.verified = true;
    ch.verifiedAt = now;
    ch.consumed = false;
    ch.otpHash = '';
    if (deviceId) ch.deviceId = deviceId;
    ch.lastStatus = 'verified';
    await saveOtpChallenge(ch);

    await recordSmsLog({
      phone,
      deviceId: ch.deviceId || deviceId,
      gatewaySmsId: ch.lastGatewaySmsId || '',
      status: 'verified'
    });

    return res.json({
      success: true,
      phone,
      verified: true,
      message: 'OTP सफलतापूर्वक वेरिफ़ाई हो गया'
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message || 'OTP verification failed' });
  }
});

app.post('/api/auth/enter', async (req, res) => {
  try {
    const {
      phone, name, password, gender, avatar, language,
      preferredLanguage, deviceId, voiceVerified, voiceScore, referredBy
    } = req.body;

    const rawPhoneStr = String(phone || '').trim();
    const cleanPhone = normalizeIndianPhone(rawPhoneStr) || rawPhoneStr;
    const cleanPass = String(password || '').trim();
    if (!cleanPhone || cleanPass.length < 4) {
      return res.status(400).json({ error: 'मोबाइल नंबर और कम से कम 4 अक्षर का पासवर्ड ज़रूरी है' });
    }

    const cfg = await getConfig();
    const cleanDevice = String(deviceId || '').trim();
    const waNum = cfg.whatsappNumber || DEFAULT_WHATSAPP;
    const incomingHash = hashPassword(cleanPass);

    let user = await User.findOne({ phone: cleanPhone });

    if (user) {
      if (user.isBanned) {
        return res.status(403).json({
          blockedByDevice: true,
          error: 'आपकी ID सस्पेंड है। सहायता के लिए WhatsApp पर संपर्क करें।',
          whatsappNumber: waNum
        });
      }
      if (Date.now() < (user.loginLockUntil || 0)) {
        const secLeft = Math.ceil((user.loginLockUntil - Date.now()) / 1000);
        return res.status(429).json({ error: `बार-बार गलत पासवर्ड के कारण ${secLeft} सेकंड लॉक है।` });
      }
      if (user.passwordHash && user.passwordHash !== incomingHash) {
        const nextFails = (user.failedLoginAttempts || 0) + 1;
        user.failedLoginAttempts = nextFails;
        if (nextFails >= 5) {
          user.loginLockUntil = Date.now() + 60000;
          user.failedLoginAttempts = 0;
        }
        await user.save();
        return res.status(401).json({ error: 'गलत पासवर्ड! कृपया सही पासवर्ड डालें।' });
      }
      if (!user.passwordHash) user.passwordHash = incomingHash;
      user.failedLoginAttempts = 0;
      user.loginLockUntil = 0;

      if (gender && user.gender !== gender) {
        return res.status(403).json({
          blockedByDevice: true,
          error: `यह नंबर पहले से ${user.gender === 'female' ? 'Female' : 'Male'} ID से रजिस्टर्ड है।`,
          whatsappNumber: waNum
        });
      }
      if (user.deviceId && cleanDevice && user.deviceId !== cleanDevice) {
        return res.status(403).json({
          blockedByDevice: true,
          error: 'यह ID किसी दूसरे डिवाइस से लॉक है। रीसेट के लिए WhatsApp पर संपर्क करें।',
          whatsappNumber: waNum
        });
      }

      if (name && String(name).trim()) user.name = String(name).trim();
      if (avatar) user.avatar = avatar;
      if (language) user.language = language;
      if (preferredLanguage) user.preferredLanguage = String(preferredLanguage).trim();
      if (!user.deviceId && cleanDevice) user.deviceId = cleanDevice;
      if (user.gender === 'female') {
        user.femaleApproved = true;
        if (voiceVerified) {
          user.voiceVerified = true;
          user.voiceScore = Number(voiceScore) || user.voiceScore;
        }
      }
      user.isOnline = true;
      user.lastSeen = new Date();
      await user.save();
    } else {
      if (!name || !String(name).trim() || !['male', 'female'].includes(gender)) {
        return res.status(400).json({ error: 'नया अकाउंट बनाने के लिए नाम, पासवर्ड और जेंडर चुनें' });
      }
      const otpOk = await checkIsOtpVerifiedForSignup(cleanPhone, cleanDevice);
      if (!otpOk) {
        return res.status(400).json({
          otpRequired: true,
          error: 'नया अकाउंट बनाने से पहले मोबाइल नंबर पर OTP वेरिफ़ाई करें।'
        });
      }
      if (!cleanDevice || cleanDevice.length < 6) {
        return res.status(403).json({
          blockedByDevice: true,
          error: 'वैध डिवाइस पहचान के बिना नया अकाउंट नहीं बन सकता।',
          whatsappNumber: waNum
        });
      }
      const existingOnDevice = await User.findOne({ deviceId: cleanDevice });
      if (existingOnDevice) {
        return res.status(403).json({
          blockedByDevice: true,
          error: `इस डिवाइस पर पहले से एक अकाउंट (${existingOnDevice.phone}) मौजूद है।`,
          whatsappNumber: waNum
        });
      }
      if (gender === 'female' && !voiceVerified) {
        return res.status(400).json({
          voiceRequired: true,
          error: 'Female ID के लिए Auto Voice Test सफल होना ज़रूरी है।'
        });
      }

      let validRefId = '';
      if (referredBy && mongoose.Types.ObjectId.isValid(String(referredBy))) {
        const referrer = await User.findById(String(referredBy));
        if (referrer && referrer.phone !== cleanPhone && (!cleanDevice || referrer.deviceId !== cleanDevice)) {
          validRefId = String(referrer._id);
          referrer.referredCount = (referrer.referredCount || 0) + 1;
          await referrer.save();
        }
      }

      user = await User.create({
        phone: cleanPhone,
        name: String(name).trim(),
        passwordHash: incomingHash,
        gender,
        isRj: false,
        isFounder: false,
        avatar: avatar || '',
        language: language || 'Hindi',
        preferredLanguage: String(preferredLanguage || 'en').trim(),
        deviceId: cleanDevice,
        deviceApproved: true,
        femaleApproved: true,
        voiceVerified: gender === 'female' ? Boolean(voiceVerified) : true,
        voiceScore: Number(voiceScore) || 0,
        coins: INITIAL_FREE_COINS,
        earnedCoins: 0,
        giftsSentCount: 0,
        giftsReceivedCount: 0,
        giftCountsReceived: makeEmptyGiftCounts(),
        referredBy: validRefId,
        isOnline: true,
        lastSeen: new Date()
      });

      await markOtpConsumed(cleanPhone);

      sendTelegramAlert(
        `🆕 <b>नया यूज़र साइन-अप (Pankhi)</b>\n` +
        `• नाम: <b>${user.name}</b>\n` +
        `• मोबाइल: <code>${user.phone}</code>\n` +
        `• जेंडर: <b>${user.gender}</b>\n` +
        `• समय: ${new Date().toLocaleString('en-IN')}`
      );
    }

    io.emit('presence:updated');
    res.json({
      success: true,
      appVersion: APP_VERSION,
      agoraAppId: AGORA_APP_ID,
      user: safeUserPayload(user),
      freeMode: cfg.freeMode,
      whatsappNumber: waNum
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const LANG_LABEL_MAP = {
  en: 'English',
  hi: 'Hindi',
  bho: 'Bhojpuri',
  hinglish: 'Hinglish',
  mr: 'Marathi',
  ta: 'Tamil',
  te: 'Telugu',
  bn: 'Bengali',
  gu: 'Gujarati',
  kn: 'Kannada',
  ml: 'Malayalam',
  pa: 'Punjabi'
};

app.post('/api/profile/language', async (req, res) => {
  try {
    const { userId, preferredLanguage, language } = req.body;
    const cleanPref = String(preferredLanguage || '').trim();
    const cleanLangName = String(language || LANG_LABEL_MAP[cleanPref] || cleanPref || 'Hindi').trim();
    const updateObj = {
      language: cleanLangName,
      ...(cleanPref ? { preferredLanguage: cleanPref } : {})
    };
    const user = await User.findByIdAndUpdate(userId, updateObj, { new: true });
    if (!user) return res.status(404).json({ error: 'User not found' });
    io.emit('presence:updated');
    res.json({ success: true, user: safeUserPayload(user) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/auth/logout', async (req, res) => {
  try {
    const { userId } = req.body;
    if (userId) {
      removeUserFromAllRooms(userId);
      await User.findByIdAndUpdate(userId, { isOnline: false, lastSeen: new Date() });
      io.emit('presence:updated');
    }
    res.json({ success: true });
  } catch (_) {
    res.json({ success: true });
  }
});

app.post('/api/profile/avatar', async (req, res) => {
  try {
    const { userId, avatar } = req.body;
    const user = await User.findByIdAndUpdate(userId, { avatar }, { new: true });
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json({ success: true, user: safeUserPayload(user) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/profile/summary', async (req, res) => {
  try {
    const { userId } = req.query;
    const me = await User.findById(userId).select('-passwordHash');
    if (!me) return res.status(404).json({ error: 'User not found' });

    const followerDocs = await User.find({ following: String(me._id) }).select('name gender isRj isFounder avatar isOnline lastSeen language');
    const followingDocs = (me.following || []).length
      ? await User.find({ _id: { $in: me.following } }).select('name gender isRj isFounder avatar isOnline lastSeen language')
      : [];
    const friendDocs = (me.friends || []).length
      ? await User.find({ _id: { $in: me.friends } }).select('name gender isRj isFounder avatar isOnline lastSeen language')
      : [];

    res.json({
      success: true,
      user: me,
      followersList: followerDocs,
      followingList: followingDocs,
      friendsList: friendDocs
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/presence/ping', async (req, res) => {
  try {
    const { userId } = req.body;
    if (!userId) return res.json({ success: false });
    const u = await User.findByIdAndUpdate(userId, { isOnline: true, lastSeen: new Date() }, { new: true });
    res.json({
      success: true,
      appVersion: APP_VERSION,
      agoraAppId: AGORA_APP_ID,
      coins: u?.coins ?? 0,
      earnedCoins: u?.earnedCoins ?? 0,
      giftsSentCount: u?.giftsSentCount ?? 0,
      giftsReceivedCount: u?.giftsReceivedCount ?? 0,
      giftCountsReceived: u?.giftCountsReceived || makeEmptyGiftCounts(),
      referredCount: u?.referredCount ?? 0,
      language: u?.language || 'Hindi',
      preferredLanguage: u?.preferredLanguage || 'en',
      isRj: Boolean(u?.isRj),
      isFounder: Boolean(u?.isFounder),
      isBanned: Boolean(u?.isBanned)
    });
  } catch (_) {
    res.json({ success: false });
  }
});

app.post('/api/room/gift', async (req, res) => {
  try {
    const { senderId, hostUserId, targetUserId, roomId, giftId } = req.body;
    const gift = GIFT_CATALOG[giftId];
    if (!gift) return res.status(400).json({ error: 'अमान्य गिफ़्ट' });

    const r = roomsMap[roomId] || roomsMap['pankhi-ambient-1'];
    const cfg = await getConfig();
    const sender = await User.findById(senderId);
    if (!sender) return res.status(404).json({ error: 'Sender नहीं मिला' });

    const chosenTargetId = String(targetUserId || hostUserId || '');
    const seatedTarget = chosenTargetId ? findParticipantInRoom(r, chosenTargetId) : null;
    const fallbackHost = (r.hostSeats || []).find(Boolean);
    const finalTargetId = seatedTarget ? String(seatedTarget.userId) : String(fallbackHost?.userId || chosenTargetId || '');

    if (!finalTargetId) {
      return res.status(400).json({ error: 'गिफ़्ट पाने वाला यूज़र रूम में नहीं मिला' });
    }

    const receiverUser = String(finalTargetId).startsWith('bot_') ? null : await User.findById(finalTargetId);

    if (!cfg.freeMode && sender.gender === 'male') {
      if ((sender.coins || 0) < gift.coins) {
        return res.status(402).json({ lowCoins: true, error: `${gift.name} भेजने के लिए पर्याप्त Coins नहीं हैं।` });
      }
      sender.coins -= gift.coins;
      sender.giftsSentCount = (sender.giftsSentCount || 0) + 1;
      await sender.save();

      if (gift.hostShare > 0 && receiverUser && receiverUser.gender === 'female') {
        receiverUser.earnedCoins = (receiverUser.earnedCoins || 0) + gift.hostShare;
        await addSystemSavings(gift.sysShare);
      } else {
        await addSystemSavings(gift.coins);
      }
    } else {
      sender.giftsSentCount = (sender.giftsSentCount || 0) + 1;
      await sender.save();
    }

    if (receiverUser) {
      receiverUser.giftsReceivedCount = (receiverUser.giftsReceivedCount || 0) + 1;
      const curCounts = receiverUser.giftCountsReceived || {};
      const nextCounts = { ...makeEmptyGiftCounts(), ...curCounts };
      nextCounts[gift.id] = Number(nextCounts[gift.id] || 0) + 1;
      receiverUser.giftCountsReceived = nextCounts;
      await receiverUser.save();
    } else {
      const bot = getBotProfileById(finalTargetId);
      if (bot) {
        bot.giftsReceivedCount = Number(bot.giftsReceivedCount || 0) + 1;
        bot.giftCountsReceived = { ...makeEmptyGiftCounts(), ...(bot.giftCountsReceived || {}) };
        bot.giftCountsReceived[gift.id] = Number(bot.giftCountsReceived[gift.id] || 0) + 1;
      }
    }

    const targetName = seatedTarget?.name || receiverUser?.name || getBotProfileById(finalTargetId)?.name || 'User';
    const senderSeatInfo = findParticipantInRoom(r, sender._id);

    const giftEventPayload = {
      roomId: r.roomId,
      fromUserId: String(sender._id),
      fromName: sender.name,
      fromSeatType: senderSeatInfo?.seatType || null,
      fromSeatIndex: senderSeatInfo?.seatIndex ?? null,
      toUserId: finalTargetId,
      toName: targetName,
      toSeatType: seatedTarget?.seatType || null,
      toSeatIndex: seatedTarget?.seatIndex ?? null,
      giftId: gift.id,
      giftName: gift.name,
      emoji: gift.emoji
    };

    io.to(r.roomId).emit('room:gift', giftEventPayload);

    res.json({
      success: true,
      gift,
      coins: sender.coins,
      earnedCoins: receiverUser?.earnedCoins ?? sender.earnedCoins ?? 0,
      giftsSentCount: sender.giftsSentCount
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/call/minute', async (req, res) => {
  try {
    const { callerId, calleeId, callType } = req.body;
    const type = callType === 'video' ? 'video' : 'voice';
    const cfg = await getConfig();
    const caller = await User.findById(callerId);
    const callee = (!calleeId || String(calleeId).startsWith('bot_')) ? null : await User.findById(calleeId);
    if (!caller) return res.status(404).json({ error: 'Caller not found' });

    if (cfg.freeMode) {
      return res.json({ success: true, freeMode: true, coins: caller.coins, earnedCoins: callee?.earnedCoins ?? 0 });
    }

    const maleCharge = type === 'video' ? 50 : 4;
    const femaleReward = type === 'video' ? 10 : 2;

    if (caller.gender === 'male') {
      if ((caller.coins || 0) < maleCharge) {
        return res.json({ success: false, reason: 'LOW_COINS', coins: caller.coins });
      }
      caller.coins -= maleCharge;
      await caller.save();
      await addSystemSavings(maleCharge);

      if (callee && callee.gender === 'female') {
        callee.earnedCoins = (callee.earnedCoins || 0) + femaleReward;
        await callee.save();
      }
    }

    res.json({
      success: true,
      coins: caller.coins,
      earnedCoins: callee?.gender === 'female' ? callee.earnedCoins : (caller.earnedCoins || 0)
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/billing/seat-minute', async (req, res) => {
  try {
    const { userId, roomId } = req.body;
    const cfg = await getConfig();
    const male = await User.findById(userId);
    if (!male) return res.status(404).json({ error: 'User not found' });
    if (cfg.freeMode || male.gender !== 'male') {
      return res.json({ success: true, freeMode: true, coins: male.coins });
    }
    const r = roomsMap[roomId];
    if (!r || r.roomType === 'founder' || !isUserSeatedInRoom(r, userId) || getFemaleHostsInRoom(r).length === 0) {
      return res.json({ success: true, skipped: true, coins: male.coins });
    }
    const charge = r.roomType === 'private' ? 6 : 4;
    if ((male.coins || 0) < charge) {
      r.seats = r.seats.map((s) => (s && String(s.userId) === String(userId) ? null : s));
      cleanupEmptyDynamicRooms();
      io.emit('rooms:list', getRoomsList());
      io.to(r.roomId).emit('room:state', sanitizeRoomForClient(r));
      return res.json({ success: false, reason: 'LOW_COINS', coins: male.coins });
    }
    male.coins -= charge;
    await male.save();
    await addSystemSavings(charge);
    res.json({ success: true, coins: male.coins });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/billing/host-minute', async (req, res) => {
  try {
    const { userId, roomId } = req.body;
    const cfg = await getConfig();
    const female = await User.findById(userId);
    if (!female || female.gender !== 'female') return res.status(400).json({ error: 'Invalid host' });
    const r = roomsMap[roomId];
    const isHost = r && (r.hostSeats || []).some((h) => h && String(h.userId) === String(userId));
    if (!isHost) return res.json({ success: false, reason: 'NOT_HOSTING' });
    const maleCount = getMaleMembersInRoom(r).length;
    if (!maleCount || cfg.freeMode || r.roomType === 'founder') {
      return res.json({ success: true, earnedCoins: female.earnedCoins || 0 });
    }
    const reward = r.roomType === 'private' ? 3 : (maleCount > 1 ? 2 : 1);
    female.earnedCoins = (female.earnedCoins || 0) + reward;
    await female.save();
    res.json({ success: true, earnedCoins: female.earnedCoins });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/wallet/recharge', async (req, res) => {
  try {
    const { userId, packId, utrRef } = req.body;
    const cleanUtr = String(utrRef || '').trim().toUpperCase();
    if (!cleanUtr || cleanUtr.length < 6) return res.status(400).json({ error: 'सही UTR डालें' });
    const pack = COIN_PACKS.find((p) => p.id === packId);
    if (!pack) return res.status(400).json({ error: 'अमान्य पैक' });
    const user = await User.findById(userId);
    if (!user || user.gender !== 'male') return res.status(400).json({ error: 'Invalid user' });
    const dup = await RechargeRequest.findOne({ utrRef: cleanUtr });
    if (dup) return res.status(400).json({ error: 'यह UTR पहले से दर्ज है' });

    const reqDoc = await RechargeRequest.create({
      userId: String(user._id),
      userName: user.name,
      phone: user.phone,
      packId: pack.id,
      rupees: pack.rupees,
      coins: pack.coins,
      utrRef: cleanUtr,
      status: 'pending'
    });

    sendTelegramAlert(
      `💰 <b>नई रिचार्ज रिक्वेस्ट (Pankhi)</b>\n` +
      `• यूज़र: <b>${user.name}</b> (<code>${user.phone}</code>)\n` +
      `• पैक: <b>₹${pack.rupees}</b> → <b>${pack.coins} Coins</b>\n` +
      `• UTR: <code>${cleanUtr}</code>`,
      {
        inline_keyboard: [[
          { text: '✅ Approve', callback_data: `rc:approved:${reqDoc._id}` },
          { text: '❌ Reject', callback_data: `rc:rejected:${reqDoc._id}` }
        ]]
      }
    );

    res.json({ success: true, request: reqDoc });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/wallet/recharges', async (req, res) => {
  try {
    const list = await RechargeRequest.find({ userId: String(req.query.userId) }).sort({ createdAt: -1 }).limit(20);
    res.json({ success: true, recharges: list });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/host/upi', async (req, res) => {
  try {
    const { userId, upiId } = req.body;
    const user = await User.findById(userId);
    if (!user || user.gender !== 'female') return res.status(403).json({ error: 'Only for Female Host' });
    user.upiId = String(upiId || '').trim();
    await user.save();
    res.json({ success: true, user: safeUserPayload(user) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/female/withdraw', async (req, res) => {
  try {
    const { userId, coinsToWithdraw } = req.body;
    const user = await User.findById(userId);
    if (!user || user.gender !== 'female') return res.status(403).json({ error: 'Only for Female Host' });
    if (!user.upiId || !user.upiId.includes('@')) return res.status(400).json({ error: 'पहले UPI ID सेव करें' });
    const reqCoins = Math.floor(Number(coinsToWithdraw) || 0);
    if (reqCoins < 100 || (user.earnedCoins || 0) < reqCoins) {
      return res.status(400).json({ error: 'न्यूनतम 100 Coins और पर्याप्त बैलेंस ज़रूरी है' });
    }
    const rupeesAmount = Number((reqCoins / 2).toFixed(2));
    user.earnedCoins -= reqCoins;
    await user.save();

    const wd = await Withdrawal.create({
      userId: String(user._id),
      userName: user.name,
      phone: user.phone,
      upiId: user.upiId,
      coinsAmount: reqCoins,
      rupeesAmount,
      status: 'pending'
    });

    sendTelegramAlert(
      `💸 <b>नई विथड्रॉल रिक्वेस्ट (Pankhi)</b>\n` +
      `• होस्ट: <b>${user.name}</b> (<code>${user.phone}</code>)\n` +
      `• राशि: <b>₹${rupeesAmount}</b> (${reqCoins} Coins)\n` +
      `• UPI: <code>${user.upiId}</code>`,
      {
        inline_keyboard: [[
          { text: '💸 Mark Paid', callback_data: `wd:paid:${wd._id}` },
          { text: '❌ Reject', callback_data: `wd:rejected:${wd._id}` }
        ]]
      }
    );

    res.json({ success: true, withdrawal: wd, user: safeUserPayload(user) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/female/withdrawals', async (req, res) => {
  try {
    const list = await Withdrawal.find({ userId: String(req.query.userId) }).sort({ createdAt: -1 }).limit(20);
    res.json({ success: true, withdrawals: list });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/block/toggle', async (req, res) => {
  try {
    const { userId, targetUserId } = req.body;
    const me = await User.findById(userId);
    if (!me) return res.status(404).json({ error: 'User not found' });
    const targetStr = String(targetUserId);
    const isBlocked = (me.blockedUsers || []).includes(targetStr);
    if (isBlocked) {
      me.blockedUsers = me.blockedUsers.filter((id) => id !== targetStr);
    } else {
      me.blockedUsers = [...(me.blockedUsers || []), targetStr];
      me.following = (me.following || []).filter((id) => id !== targetStr);
      me.friends = (me.friends || []).filter((id) => id !== targetStr);
    }
    await me.save();
    res.json({ success: true, blockedUsers: me.blockedUsers, isBlocked: !isBlocked });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/social/people', async (req, res) => {
  try {
    await pruneStaleUsers();
    const { userId } = req.query;
    const me = userId ? await User.findById(userId) : null;
    const friendIds = me ? (me.friends || []).map(String) : [];
    const blockedIds = me ? (me.blockedUsers || []).map(String) : [];
    const activeCutoff = new Date(Date.now() - 25000);

    const blockers = userId ? await User.find({ blockedUsers: String(userId) }).select('_id') : [];
    const blockedByIds = blockers.map((b) => String(b._id));
    const excludeIds = [...new Set([...blockedIds, ...blockedByIds, ...(userId ? [String(userId)] : [])])];

    const allPlatformUsers = await User.find({
      isBanned: { $ne: true },
      _id: { $nin: excludeIds }
    }).select('name gender isRj isFounder avatar language isOnline lastSeen').sort({ isOnline: -1, lastSeen: -1, createdAt: -1 }).limit(80);

    const formattedUsers = allPlatformUsers.map((u) => {
      const reallyOnline = Boolean(u.isOnline && u.lastSeen && new Date(u.lastSeen).getTime() >= activeCutoff.getTime());
      return {
        _id: String(u._id),
        name: u.name,
        gender: u.gender,
        isRj: Boolean(u.isRj),
        isFounder: Boolean(u.isFounder),
        avatar: u.avatar || '',
        language: u.language || 'Hindi',
        isOnline: reallyOnline,
        lastSeen: u.lastSeen || u.updatedAt || new Date()
      };
    });

    const visibleBots = BOT_FEMALE_PROFILES
      .filter((b) => !blockedIds.includes(String(b._id)))
      .map((b) => ({
        _id: b._id,
        name: b.name,
        gender: b.gender,
        isRj: false,
        isFounder: false,
        avatar: '',
        language: b.language,
        isOnline: true,
        lastSeen: new Date(),
        isBot: true
      }));

    const blockedBots = BOT_FEMALE_PROFILES
      .filter((b) => blockedIds.includes(String(b._id)))
      .map((b) => ({ _id: b._id, name: b.name, gender: b.gender, avatar: '', language: b.language }));
    const realBlockedIds = blockedIds.filter((id) => !String(id).startsWith('bot_'));
    const realBlockedDocs = realBlockedIds.length
      ? await User.find({ _id: { $in: realBlockedIds } }).select('name gender avatar language lastSeen')
      : [];

    res.json({
      success: true,
      friendIds,
      blockedIds,
      onlinePeople: [...visibleBots, ...formattedUsers],
      blockedPeople: [...blockedBots, ...realBlockedDocs]
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/dm/history', async (req, res) => {
  try {
    const { userA, userB } = req.query;
    if (!userA || !userB) return res.json({ success: true, messages: [], isFriend: false });
    const pairKey = getPairKey(userA, userB);
    const viewerStr = String(userA);
    const partnerStr = String(userB);

    if (!partnerStr.startsWith('bot_')) {
      await DirectMessage.updateMany(
        { pairKey, senderId: partnerStr, receiverId: viewerStr, isRead: { $ne: true } },
        { $set: { isRead: true } }
      );
      io.to('user_' + partnerStr).emit('dm:read', { pairKey, readerId: viewerStr, senderId: partnerStr });
    }

    const latestDocs = await DirectMessage.find({ pairKey }).sort({ createdAt: -1 }).limit(20);
    const docs = latestDocs.reverse();

    let isFriend = false;
    if (!partnerStr.startsWith('bot_')) {
      const uA = await User.findById(userA);
      isFriend = Boolean(uA && (uA.friends || []).includes(partnerStr));
    }

    const list = docs.map((d) => {
      const obj = d.toObject();
      const isSender = String(obj.senderId) === viewerStr;
      if (!isSender && partnerStr.startsWith('bot_')) {
        obj.isRead = true;
      }
      const isUnlocked = isSender || (obj.unlockedBy || []).includes(viewerStr);
      if (obj.msgType === 'image' && !isUnlocked) {
        obj.mediaData = '';
        obj.needsUnlock = true;
      }
      return obj;
    });

    res.json({ success: true, messages: list, isFriend });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/dm/mark-read', async (req, res) => {
  try {
    const { userId, partnerId } = req.body;
    if (!userId || !partnerId) return res.json({ success: false });
    const viewerStr = String(userId);
    const partnerStr = String(partnerId);
    if (partnerStr.startsWith('bot_')) return res.json({ success: true });

    const pairKey = getPairKey(viewerStr, partnerStr);
    await DirectMessage.updateMany(
      { pairKey, senderId: partnerStr, receiverId: viewerStr, isRead: { $ne: true } },
      { $set: { isRead: true } }
    );
    io.to('user_' + partnerStr).emit('dm:read', { pairKey, readerId: viewerStr, senderId: partnerStr });
    res.json({ success: true });
  } catch (_) {
    res.json({ success: false });
  }
});

app.post('/api/dm/send', async (req, res) => {
  try {
    const { senderId, receiverId, text, msgType, mediaData } = req.body;
    const type = ['image', 'audio'].includes(msgType) ? msgType : 'text';
    const cleanText = String(text || '').trim();
    if (!senderId || !receiverId) return res.status(400).json({ error: 'Receiver चुनें' });

    const cfg = await getConfig();
    const sender = await User.findById(senderId);
    if (!sender) return res.status(404).json({ error: 'User not found' });

    const botReceiver = getBotProfileById(receiverId);
    const receiver = botReceiver || (await User.findById(receiverId));
    if (!receiver) return res.status(404).json({ error: 'User not found' });

    if (type === 'text') {
      const leakError = detectContactOrSocialLeak(cleanText);
      if (leakError) return res.status(400).json({ error: `⚠️ ${leakError}` });
    }

    if (!cfg.freeMode && sender.gender === 'male') {
      if (type === 'image') {
        if ((sender.coins || 0) < 100) return res.status(402).json({ lowCoins: true });
        sender.coins -= 100;
        await addSystemSavings(100);
      } else if (type === 'audio') {
        if ((sender.coins || 0) < 10) return res.status(402).json({ lowCoins: true });
        sender.coins -= 10;
        await addSystemSavings(10);
      } else if (type === 'text') {
        const nextCount = (sender.maleMsgCounter || 0) + 1;
        if (nextCount % 4 === 0) {
          if ((sender.coins || 0) < 2) return res.status(402).json({ lowCoins: true });
          sender.coins -= 2;
          await addSystemSavings(2);
        }
        sender.maleMsgCounter = nextCount;
      }
      await sender.save();
    }

    const pairKey = getPairKey(senderId, receiverId);
    const previewText = type === 'text' ? cleanText.slice(0, 300) : (type === 'image' ? '📷 Photo' : '🎙️ Voice Note');
    const created = await DirectMessage.create({
      pairKey,
      senderId: String(sender._id),
      senderName: sender.name,
      senderGender: sender.gender,
      receiverId: String(receiver._id),
      msgType: type,
      text: previewText,
      mediaData: type === 'text' ? '' : String(mediaData),
      unlockedBy: [String(sender._id)],
      isRead: false,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    });

    const becameFriend = !botReceiver && type === 'text'
      ? await checkAndPromoteFriendship(sender._id, receiver._id)
      : false;

    const outMsg = created.toObject();
    if (type === 'image') {
      outMsg.mediaData = '';
      outMsg.needsUnlock = true;
    }

    io.emit('dm:message', outMsg);

    if (!botReceiver) {
      io.to('user_' + String(receiver._id)).emit('notify:dm', {
        type: 'dm',
        fromUserId: String(sender._id),
        fromName: sender.name,
        toUserId: String(receiver._id),
        preview: previewText,
        receiverOnline: Boolean(receiver.isOnline),
        time: outMsg.time
      });
    }

    if (botReceiver && type === 'text') {
      setTimeout(async () => {
        try {
          await DirectMessage.findByIdAndUpdate(created._id, { $set: { isRead: true } });
          io.to('user_' + String(sender._id)).emit('dm:read', {
            pairKey,
            messageId: String(created._id),
            readerId: String(botReceiver._id),
            senderId: String(sender._id)
          });
        } catch (_) {}
      }, 650);

      const convKey = `${botReceiver._id}__${sender._id}`;
      const usedCount = botReplyCountMap.get(convKey) || 0;
      if (usedCount < 3) {
        const replyText = botReceiver.replies[usedCount % botReceiver.replies.length];
        botReplyCountMap.set(convKey, usedCount + 1);
        setTimeout(async () => {
          try {
            const botMsg = await DirectMessage.create({
              pairKey,
              senderId: String(botReceiver._id),
              senderName: botReceiver.name,
              senderGender: 'female',
              receiverId: String(sender._id),
              msgType: 'text',
              text: replyText,
              unlockedBy: [String(sender._id)],
              isRead: true,
              time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            });
            io.emit('dm:message', botMsg.toObject());
          } catch (_) {}
        }, 1050);
      }
    }

    res.json({ success: true, message: outMsg, coins: sender.coins, earnedCoins: sender.earnedCoins, becameFriend });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/dm/unlock-photo', async (req, res) => {
  try {
    const { messageId, userId } = req.body;
    const msg = await DirectMessage.findById(messageId);
    const user = await User.findById(userId);
    if (!msg || !user) return res.status(404).json({ error: 'Not found' });

    const uidStr = String(user._id);
    const cfg = await getConfig();
    const alreadyUnlocked = String(msg.senderId) === uidStr || (msg.unlockedBy || []).includes(uidStr);

    if (!alreadyUnlocked && !cfg.freeMode && user.gender === 'male' && msg.msgType === 'image') {
      if ((user.coins || 0) < 100) return res.status(402).json({ lowCoins: true });
      user.coins -= 100;
      await user.save();
      await addSystemSavings(100);
    }
    if (!alreadyUnlocked) {
      msg.unlockedBy = [...(msg.unlockedBy || []), uidStr];
      await msg.save();
    }
    res.json({ success: true, mediaData: msg.mediaData, coins: user.coins });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ================= SECRET ADMIN ROUTES (/api/maka-bhosda/*) =================

app.post(`${SECRET_ADMIN_API_BASE}/login`, async (req, res) => {
  try {
    const ip = getClientIp(req);
    const now = Date.now();
    const rec = adminFailedAttempts.get(ip) || { count: 0, lockUntil: 0 };

    if (now < rec.lockUntil) {
      const secLeft = Math.ceil((rec.lockUntil - now) / 1000);
      return res.status(429).json({
        success: false,
        error: `बहुत बार गलत प्रयास, ${secLeft} सेकंड बाद कोशिश करें`
      });
    }

    const submittedPin = String(req.body?.pin || '').trim();
    const expectedPin = await getEffectiveAdminPin();

    if (!safeCompareSecret(submittedPin, expectedPin)) {
      rec.count += 1;
      if (rec.count >= 5) {
        rec.lockUntil = now + 15 * 60 * 1000;
        rec.count = 0;
      }
      adminFailedAttempts.set(ip, rec);
      return res.status(401).json({ success: false, error: 'गलत Password / PIN' });
    }

    adminFailedAttempts.delete(ip);
    const session = createAdminSessionToken();
    return res.json({ success: true, token: session.token, expiresAt: session.expiresAt });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

app.post(`${SECRET_ADMIN_API_BASE}/dashboard`, requireAdminAuth, async (req, res) => {
  try {
    const cfg = await getConfig();
    const recharges = await RechargeRequest.find({}).sort({ createdAt: -1 }).limit(50);
    const users = await User.find({}).select('-passwordHash').sort({ createdAt: -1 }).limit(100);
    const withdrawals = await Withdrawal.find({}).sort({ createdAt: -1 }).limit(50);
    const smsLogs = isDbReady()
      ? await SmsLog.find({}).sort({ createdAt: -1 }).limit(60)
      : memSmsLogs.slice(0, 60);

    const safeCfg = cfg.toObject ? cfg.toObject() : { ...cfg };
    delete safeCfg.adminPin;

    res.json({ success: true, config: safeCfg, recharges, users, withdrawals, smsLogs });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post(`${SECRET_ADMIN_API_BASE}/change-pin`, requireAdminAuth, async (req, res) => {
  try {
    const currentPin = String(req.body?.currentPin || '').trim();
    const newPin = String(req.body?.newPin || '').trim();

    if (newPin.length < 4 || newPin.length > 64) {
      return res.status(400).json({ success: false, error: 'नया पासवर्ड कम से कम 4 अक्षर का रखें' });
    }

    const expectedPin = await getEffectiveAdminPin();
    if (!safeCompareSecret(currentPin, expectedPin)) {
      return res.status(401).json({ success: false, error: 'पुराना पासवर्ड गलत है' });
    }

    runtimeAdminPin = newPin;
    if (isDbReady()) {
      await AppConfig.findOneAndUpdate(
        { key: 'main' },
        { $set: { adminPin: newPin } },
        { upsert: true }
      );
    }

    adminSessions.clear();
    const freshSession = createAdminSessionToken();
    return res.json({
      success: true,
      token: freshSession.token,
      message: 'नया पासवर्ड सेव हो गया है'
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

app.get(`${SECRET_ADMIN_API_BASE}/sms-logs`, requireAdminAuth, async (req, res) => {
  try {
    const logs = isDbReady()
      ? await SmsLog.find({}).sort({ createdAt: -1 }).limit(80)
      : memSmsLogs.slice(0, 80);
    res.json({ success: true, logs });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post(`${SECRET_ADMIN_API_BASE}/recharge-action`, requireAdminAuth, async (req, res) => {
  try {
    const { rechargeId, status } = req.body;
    const outcome = await applyRechargeDecision(rechargeId, status);
    if (!outcome.ok) return res.status(404).json({ error: outcome.error || 'Not found' });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post(`${SECRET_ADMIN_API_BASE}/recharge-delete`, requireAdminAuth, async (req, res) => {
  try {
    const { rechargeId } = req.body;
    if (!rechargeId) return res.status(400).json({ error: 'rechargeId required' });
    await RechargeRequest.findByIdAndDelete(rechargeId);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post(`${SECRET_ADMIN_API_BASE}/settings`, requireAdminAuth, async (req, res) => {
  try {
    const {
      freeMode,
      adminUpiId,
      adminQrImage,
      adminUpiId2,
      adminQrImage2,
      adminPayeeName,
      paymentNote,
      whatsappNumber
    } = req.body;

    const updated = await AppConfig.findOneAndUpdate(
      { key: 'main' },
      {
        freeMode: Boolean(freeMode),
        adminUpiId: String(adminUpiId || '').trim(),
        adminQrImage: String(adminQrImage || '').trim(),
        adminUpiId2: String(adminUpiId2 || '').trim(),
        adminQrImage2: String(adminQrImage2 || '').trim(),
        adminPayeeName: String(adminPayeeName || 'Pankhi Official').trim(),
        paymentNote: String(paymentNote || 'Pankhi Coins Recharge').trim(),
        whatsappNumber: String(whatsappNumber || DEFAULT_WHATSAPP).trim()
      },
      { new: true, upsert: true }
    );

    const publicCfg = sanitizePublicConfig(updated);
    io.emit('config:updated', publicCfg);
    res.json({ success: true, config: publicCfg });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post(`${SECRET_ADMIN_API_BASE}/device-action`, requireAdminAuth, async (req, res) => {
  try {
    const { userId, action } = req.body;
    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ error: 'Not found' });
    if (action === 'reset') { user.deviceId = ''; user.deviceApproved = true; }
    else if (action === 'approve') { user.deviceApproved = true; user.isBanned = false; }
    else if (action === 'ban') { user.isBanned = !user.isBanned; }
    else if (action === 'toggle_rj') { user.isRj = !user.isRj; }
    else if (action === 'mark_founder') {
      user.isFounder = !user.isFounder;
      if (!user.isFounder) {
        const fRoom = roomsMap['pankhi-founders-room'];
        if (fRoom) {
          fRoom.hostSeats = fRoom.hostSeats.map((h) => (h && String(h.userId) === String(user._id) ? null : h));
          fRoom.seats = fRoom.seats.map((s) => (s && String(s.userId) === String(user._id) ? null : s));
          io.to(fRoom.roomId).emit('room:state', sanitizeRoomForClient(fRoom));
        }
      }
    }
    await user.save();
    res.json({ success: true, isFounder: Boolean(user.isFounder) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post(`${SECRET_ADMIN_API_BASE}/withdrawal-action`, requireAdminAuth, async (req, res) => {
  try {
    const { withdrawalId, status } = req.body;
    const outcome = await applyWithdrawalDecision(withdrawalId, status);
    if (!outcome.ok) return res.status(404).json({ error: outcome.error || 'Not found' });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post(`${SECRET_ADMIN_API_BASE}/withdrawal-delete`, requireAdminAuth, async (req, res) => {
  try {
    const { withdrawalId } = req.body;
    if (!withdrawalId) return res.status(400).json({ error: 'withdrawalId required' });
    await Withdrawal.findByIdAndDelete(withdrawalId);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post(`${SECRET_ADMIN_API_BASE}/reset-offline`, requireAdminAuth, async (req, res) => {
  try {
    await User.updateMany({}, { $set: { isOnline: false, lastSeen: new Date() } });
    io.emit('presence:updated');
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post(`${SECRET_ADMIN_API_BASE}/delete-user`, requireAdminAuth, async (req, res) => {
  try {
    const { userId } = req.body;
    removeUserFromAllRooms(userId);
    await User.findByIdAndDelete(userId);
    io.emit('presence:updated');
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ================= SOCKET.IO SIGNALING =================

const userSockets = new Map();

function registerUserSocket(userId, socketId) {
  const uid = String(userId);
  if (!userSockets.has(uid)) userSockets.set(uid, new Set());
  userSockets.get(uid).add(socketId);
}

function unregisterUserSocket(userId, socketId) {
  if (!userId) return;
  const uid = String(userId);
  const set = userSockets.get(uid);
  if (set) {
    set.delete(socketId);
    if (set.size === 0) userSockets.delete(uid);
  }
}

function emitToUser(userId, event, payload) {
  io.to('user_' + String(userId)).emit(event, payload);
}

async function notifyFollowersUserCameOnline(onlineUserId) {
  if (!onlineUserId || !isDbReady()) return;
  try {
    const actor = await User.findById(onlineUserId).select('name avatar');
    if (!actor) return;
    const followers = await User.find({ following: String(onlineUserId) }).select('_id isOnline');
    followers.forEach((f) => {
      emitToUser(String(f._id), 'notify:following_online', {
        type: 'following_online',
        targetUserId: String(actor._id),
        targetName: actor.name,
        targetAvatar: actor.avatar || '',
        subscriberOnline: Boolean(f.isOnline),
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      });
    });
  } catch (_) {}
}

io.on('connection', (socket) => {
  socket.data.userId = null;
  socket.data.joinedRoom = null;

  ensureAmbientRoomsPlaying().then(() => {
    socket.emit('rooms:list', getRoomsList());
  }).catch(() => {
    socket.emit('rooms:list', getRoomsList());
  });

  socket.on('user:online', async ({ userId }) => {
    if (!userId) return;
    const uid = String(userId);
    socket.data.userId = uid;
    registerUserSocket(uid, socket.id);
    socket.join('user_' + uid);
    try {
      await User.findByIdAndUpdate(uid, { isOnline: true, lastSeen: new Date() });
      await notifyFollowersUserCameOnline(uid);
      io.emit('presence:updated');
    } catch (_) {}
  });

  socket.on('call:invite', async ({ callerId, calleeId, callType }) => {
    if (!callerId || !calleeId) return;
    try {
      const caller = await User.findById(callerId);
      if (!caller) return;

      const type = 'voice';
      const callKey = 'call_' + [String(callerId), String(calleeId)].sort().join('_');

      if (getBotProfileById(calleeId)) {
        setTimeout(() => {
          emitToUser(callerId, 'call:accepted', {
            callKey,
            callerId: String(callerId),
            calleeId: String(calleeId),
            callType: type
          });
        }, 1200);
        return;
      }

      const callee = await User.findById(calleeId);
      if (!callee) return;
      if ((caller.blockedUsers || []).includes(String(calleeId)) || (callee.blockedUsers || []).includes(String(callerId))) {
        return;
      }

      emitToUser(calleeId, 'call:incoming', {
        callKey,
        callerId: String(callerId),
        callerName: caller.name,
        callerAvatar: caller.avatar || '',
        calleeId: String(calleeId),
        callType: type
      });
    } catch (_) {}
  });

  socket.on('call:accept', ({ callKey, callerId, calleeId, callType }) => {
    const key = callKey || ('call_' + [String(callerId), String(calleeId)].sort().join('_'));
    const payload = {
      callKey: key,
      callerId: String(callerId),
      calleeId: String(calleeId),
      callType: 'voice'
    };
    emitToUser(callerId, 'call:accepted', payload);
    emitToUser(calleeId, 'call:accepted', payload);
  });

  socket.on('call:decline', ({ callKey, callerId, calleeId }) => {
    emitToUser(callerId, 'call:declined', { callKey });
    emitToUser(calleeId, 'call:declined', { callKey });
  });

  socket.on('call:end', ({ callKey, peerUserId }) => {
    if (peerUserId) {
      emitToUser(peerUserId, 'call:ended', { callKey });
    }
  });

  socket.on('room:join', async ({ roomId, userId }) => {
    await ensureAmbientRoomsPlaying();
    const targetId = roomsMap[roomId] ? roomId : 'pankhi-ambient-1';
    const targetRoom = roomsMap[targetId];
    const uid = String(userId || socket.data.userId || '');

    if (targetRoom?.roomType === 'founder') {
      let uDoc = null;
      try { if (uid) uDoc = await User.findById(uid); } catch (_) {}
      if (!uDoc || !uDoc.isFounder) {
        socket.emit('room:error', { error: 'Founders Room में केवल Founder लिस्ट वाले यूज़र ही जुड़ सकते हैं।' });
        return;
      }
    }

    if (socket.data.joinedRoom && socket.data.joinedRoom !== targetId) {
      socket.leave(socket.data.joinedRoom);
    }
    if (uid) removeUserFromAllRooms(uid, targetId, true);
    socket.data.joinedRoom = targetId;
    socket.join(targetId);
    socket.emit('room:state', sanitizeRoomForClient(targetRoom));
    io.emit('rooms:list', getRoomsList());
  });

  socket.on('room:exit', ({ roomId, userId }) => {
    const r = roomsMap[roomId] || (socket.data.joinedRoom ? roomsMap[socket.data.joinedRoom] : null);
    const uid = String(userId || socket.data.userId || '');
    if (uid && r) {
      r.hostSeats = r.hostSeats.map((h) => (h && String(h.userId) === uid ? null : h));
      r.seats = r.seats.map((s) => (s && String(s.userId) === uid ? null : s));
      enforceHostPresenceInRoom(r);
      r.seatRequests = (r.seatRequests || []).filter((req) => String(req.userId) !== uid);
      io.to(r.roomId).emit('room:state', sanitizeRoomForClient(r));
    }
    if (r) socket.leave(r.roomId);
    if (socket.data.joinedRoom === r?.roomId) socket.data.joinedRoom = null;
    cleanupEmptyDynamicRooms();
    io.emit('rooms:list', getRoomsList());
  });

  socket.on('room:create', async ({ userId, name, title, roomType }) => {
    let u = null;
    try { if (userId) u = await User.findById(userId); } catch (_) {}
    const isRj = Boolean(u && u.isRj);
    const isFounder = Boolean(u && u.isFounder);
    const isFemale = Boolean(u && u.gender === 'female');
    const type = normalizeRoomType(roomType);

    if (type === 'founder') {
      if (!isFounder) {
        socket.emit('room:error', { error: 'Founders Room केवल Founder यूज़र ही बना/खोल सकते हैं।' });
        return;
      }
    } else if (type === 'rj') {
      if (!isRj) {
        socket.emit('room:error', { error: 'RJ Room केवल Approved RJ ही बना सकते हैं।' });
        return;
      }
    } else if (!isFemale && !isRj) {
      socket.emit('room:error', { error: 'केवल Female Host या RJ ही रूम बना सकते हैं।' });
      return;
    }

    const creatorName = (u && u.name) || name || 'Host';
    const typeDefaultTitle =
      type === 'love' ? `${creatorName} Love Room`
      : type === 'breakup' ? `${creatorName} Break-up Room`
      : type === 'rj' ? `${creatorName} RJ`
      : type === 'private' ? `${creatorName} Private (2)`
      : type === 'founder' ? `${creatorName} Founders Room`
      : `${creatorName} Friend Room`;
    const cleanTitle = String(title || '').trim().slice(0, 40) || typeDefaultTitle;
    const newId = 'room_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 5);
    const newRoom = makeRoomObject(newId, cleanTitle, userId, creatorName, type, false);

    if (userId) removeUserFromAllRooms(userId, newId, true);
    newRoom.hostSeats[0] = {
      userId: String(userId || socket.id),
      name: creatorName,
      avatar: (u && u.avatar) || '',
      language: (u && u.language) || 'Hindi',
      micOn: true,
      joinedAt: Date.now()
    };

    roomsMap[newId] = newRoom;
    cleanupEmptyDynamicRooms(newId);

    if (socket.data.joinedRoom) socket.leave(socket.data.joinedRoom);
    socket.data.joinedRoom = newId;
    socket.join(newId);

    io.emit('rooms:list', getRoomsList());
    socket.emit('room:switched', sanitizeRoomForClient(newRoom));
    io.to(newId).emit('room:state', sanitizeRoomForClient(newRoom));
  });

  socket.on('room:become_host', async ({ roomId, hostSeatIndex, userId, name, language }) => {
    const r = roomsMap[roomId] || roomsMap['pankhi-ambient-1'];
    if (!r || !userId) return;
    let u = null;
    try { u = await User.findById(userId); } catch (_) {}

    const uid = String(userId);
    const alreadyInThisRoom = isUserSeatedInRoom(r, uid);

    if (r.roomType === 'founder') {
      if (!(u && u.isFounder)) {
        socket.emit('room:error', { error: 'Founders Room में केवल Founder लिस्ट वाले यूज़र ही बैठ सकते हैं।' });
        return;
      }
    } else if (r.roomType === 'rj') {
      if (!(u && u.isRj)) {
        socket.emit('room:error', { error: 'RJ Room में होस्ट केवल RJ ही बन सकता है।' });
        return;
      }
    } else if (u && u.gender !== 'female' && !u.isRj) {
      socket.emit('room:error', { error: 'Host Seat केवल Female Host या RJ के लिए है।' });
      return;
    }

    if (r.roomType === 'private' && !alreadyInThisRoom && countSeatedInRoom(r) >= 2) {
      socket.emit('room:error', { error: 'इस प्राइवेट रूम में सिर्फ़ 2 लोग ही बैठ सकते हैं।' });
      return;
    }

    removeUserFromAllRooms(uid, r.roomId, true);
    const idx = r.roomType === 'private' ? 0 : (hostSeatIndex === 1 ? 1 : 0);
    r.hostSeats = r.hostSeats.map((h) => (h && String(h.userId) === uid ? null : h));
    r.seats = r.seats.map((s) => (s && String(s.userId) === uid ? null : s));
    r.hostSeats[idx] = {
      userId: uid,
      name: (u && u.name) || name || 'Host',
      avatar: (u && u.avatar) || '',
      language: (u && u.language) || language || 'Hindi',
      micOn: true,
      joinedAt: Date.now()
    };

    socket.data.joinedRoom = r.roomId;
    socket.join(r.roomId);
    cleanupEmptyDynamicRooms(r.roomId);
    io.emit('rooms:list', getRoomsList());
    io.to(r.roomId).emit('room:state', sanitizeRoomForClient(r));
  });

  socket.on('room:leave_host', ({ roomId, userId }) => {
    const r = roomsMap[roomId] || roomsMap['pankhi-ambient-1'];
    r.hostSeats = r.hostSeats.map((h) => (h && String(h.userId) === String(userId) ? null : h));
    enforceHostPresenceInRoom(r);
    cleanupEmptyDynamicRooms();
    io.emit('rooms:list', getRoomsList());
    io.to(r.roomId).emit('room:state', sanitizeRoomForClient(r));
  });

  socket.on('rj:request_seat', async ({ roomId, userId }) => {
    const r = roomsMap[roomId];
    if (!r || r.roomType !== 'rj' || !userId) return;
    try {
      const u = await User.findById(userId);
      if (!u || u.gender === 'female' || !getFemaleHostsInRoom(r).length) return;
      const uid = String(u._id);
      r.seatRequests = (r.seatRequests || []).filter((req) => String(req.userId) !== uid);
      r.seatRequests.push({ userId: uid, name: u.name, avatar: u.avatar || '', requestedAt: Date.now() });
      io.to(r.roomId).emit('room:state', sanitizeRoomForClient(r));
    } catch (_) {}
  });

  socket.on('rj:assign_seat', async ({ roomId, rjUserId, targetUserId }) => {
    const r = roomsMap[roomId];
    if (!r || r.roomType !== 'rj') return;
    try {
      const rjDoc = rjUserId ? await User.findById(rjUserId) : null;
      const isHost = (r.hostSeats || []).some((h) => h && String(h.userId) === String(rjUserId));
      if (!isHost || !(rjDoc && rjDoc.isRj)) return;
      const targetDoc = await User.findById(targetUserId);
      if (!targetDoc || targetDoc.gender === 'female') return;

      const tUid = String(targetDoc._id);
      removeUserFromAllRooms(tUid, r.roomId, true);
      const slot = r.seats.findIndex((s) => !s);
      if (slot < 0) return;

      r.seats[slot] = {
        userId: tUid,
        name: targetDoc.name,
        avatar: targetDoc.avatar || '',
        gender: targetDoc.gender,
        micOn: true,
        joinedAt: Date.now()
      };
      r.seatRequests = (r.seatRequests || []).filter((req) => String(req.userId) !== tUid);
      io.emit('rooms:list', getRoomsList());
      io.to(r.roomId).emit('room:state', sanitizeRoomForClient(r));
    } catch (_) {}
  });

  socket.on('room:take_seat', async ({ roomId, seatIndex, user }) => {
    const r = roomsMap[roomId] || roomsMap['pankhi-ambient-1'];
    if (!r || seatIndex < 0 || seatIndex >= r.seats.length || !user?.userId) return;
    let uDoc = null;
    try { uDoc = await User.findById(user.userId); } catch (_) {}

    const uid = String(user.userId);
    const alreadyInThisRoom = isUserSeatedInRoom(r, uid);

    if (r.roomType === 'founder') {
      if (!(uDoc && uDoc.isFounder)) {
        socket.emit('room:error', { error: 'Founders Room में केवल Founder लिस्ट वाले यूज़र ही बैठ सकते हैं।' });
        return;
      }
      if (Date.now() < (r.kickedUsers?.[uid] || 0)) {
        socket.emit('room:kicked_notice', { message: 'आपको इस सीट से हटाया गया है' });
        return;
      }
      removeUserFromAllRooms(uid, r.roomId, true);
      r.seats = r.seats.map((s) => (s && String(s.userId) === uid ? null : s));
      r.hostSeats = r.hostSeats.map((h) => (h && String(h.userId) === uid ? null : h));
      r.seats[seatIndex] = {
        userId: uid,
        name: (uDoc && uDoc.name) || user.name || 'Founder',
        avatar: (uDoc && uDoc.avatar) || user.avatar || '',
        gender: (uDoc && uDoc.gender) || user.gender || 'male',
        isFounder: true,
        micOn: true,
        joinedAt: Date.now()
      };
      socket.data.joinedRoom = r.roomId;
      socket.join(r.roomId);
      io.emit('rooms:list', getRoomsList());
      io.to(r.roomId).emit('room:state', sanitizeRoomForClient(r));
      return;
    }

    const gender = (uDoc && uDoc.gender) || user.gender || 'male';
    if (gender === 'female') {
      socket.emit('room:error', { error: 'लड़कियाँ केवल Host Seat पर बैठ सकती हैं।' });
      return;
    }
    if (!getFemaleHostsInRoom(r).length) {
      socket.emit('room:error', { error: 'अभी रूम में कोई Host उपलब्ध नहीं है।' });
      return;
    }
    if (r.roomType === 'rj') {
      socket.emit('room:error', { error: 'RJ Room में सीट के लिए Request भेजें।' });
      return;
    }
    if (r.roomType === 'private' && !alreadyInThisRoom && countSeatedInRoom(r) >= 2) {
      socket.emit('room:error', { error: 'प्राइवेट वॉइस रूम में सिर्फ़ 2 लोग ही बैठ सकते हैं।' });
      return;
    }

    if (Date.now() < (r.kickedUsers?.[uid] || 0)) {
      socket.emit('room:kicked_notice', { message: 'Host ने आपको इस सीट से हटाया है' });
      return;
    }

    removeUserFromAllRooms(uid, r.roomId, true);
    r.seats = r.seats.map((s) => (s && String(s.userId) === uid ? null : s));
    r.hostSeats = r.hostSeats.map((h) => (h && String(h.userId) === uid ? null : h));
    r.seats[seatIndex] = {
      userId: uid,
      name: (uDoc && uDoc.name) || user.name || 'User',
      avatar: (uDoc && uDoc.avatar) || user.avatar || '',
      gender,
      micOn: true,
      joinedAt: Date.now()
    };

    socket.data.joinedRoom = r.roomId;
    socket.join(r.roomId);
    cleanupEmptyDynamicRooms(r.roomId);
    io.emit('rooms:list', getRoomsList());
    io.to(r.roomId).emit('room:state', sanitizeRoomForClient(r));
  });

  socket.on('room:leave_seat', ({ roomId, userId }) => {
    const r = roomsMap[roomId] || roomsMap['pankhi-ambient-1'];
    r.seats = r.seats.map((s) => (s && String(s.userId) === String(userId) ? null : s));
    cleanupEmptyDynamicRooms();
    io.emit('rooms:list', getRoomsList());
    io.to(r.roomId).emit('room:state', sanitizeRoomForClient(r));
  });

  socket.on('room:music_play', async ({ roomId, userId, trackId, trackData }) => {
    const r = roomsMap[roomId];
    if (!r) return;
    if (!canControlMusicInRoom(r, userId)) {
      socket.emit('room:error', { error: 'Music sirf Host/RJ chala sakte hain.' });
      return;
    }

    let chosenTrack =
      (trackData && trackData.audioUrl ? trackData : null) ||
      knownTracksById.get(String(trackId)) ||
      (r.music && r.music.currentTrack) ||
      (r.music && r.music.queue && r.music.queue[0]) ||
      null;

    if (!chosenTrack) {
      const list = await searchMusicCatalog('', r.roomType);
      chosenTrack = list[0] || null;
    }
    if (!chosenTrack || !chosenTrack.audioUrl) {
      socket.emit('room:error', { error: 'कोई गाना नहीं मिला, सर्च करके प्ले करें।' });
      return;
    }

    if (!r.music) r.music = makeDefaultMusicState();

    const sameTrack = r.music.currentTrack && String(r.music.currentTrack.id) === String(chosenTrack.id);
    const resumeSec = sameTrack ? Number(r.music.pausedAtSec || 0) : 0;

    r.music.currentTrack = chosenTrack;
    r.music.isPlaying = true;
    r.music.pausedAtSec = resumeSec;
    r.music.startedAt = Date.now() - resumeSec * 1000;

    io.to(r.roomId).emit('room:state', sanitizeRoomForClient(r));
    io.emit('rooms:list', getRoomsList());
  });

  socket.on('room:music_pause', ({ roomId, userId, currentSec }) => {
    const r = roomsMap[roomId];
    if (!r || !r.music) return;
    if (!canControlMusicInRoom(r, userId)) {
      socket.emit('room:error', { error: 'Music control sirf Host/RJ ko hai.' });
      return;
    }

    const elapsedSec = typeof currentSec === 'number' && !Number.isNaN(currentSec)
      ? Math.max(0, currentSec)
      : (r.music.startedAt ? Math.max(0, (Date.now() - r.music.startedAt) / 1000) : Number(r.music.pausedAtSec || 0));

    r.music.isPlaying = false;
    r.music.pausedAtSec = elapsedSec;
    io.to(r.roomId).emit('room:state', sanitizeRoomForClient(r));
    io.emit('rooms:list', getRoomsList());
  });

  socket.on('room:music_queue_add', async ({ roomId, userId, trackId, trackData }) => {
    const r = roomsMap[roomId];
    if (!r) return;
    if (!canControlMusicInRoom(r, userId)) {
      socket.emit('room:error', { error: 'Music queue sirf Host/RJ ke liye hai.' });
      return;
    }
    const tr =
      (trackData && trackData.audioUrl ? trackData : null) ||
      knownTracksById.get(String(trackId));
    if (!tr || !tr.audioUrl) return;

    if (!r.music) r.music = makeDefaultMusicState();
    r.music.queue = [...(r.music.queue || []).slice(-14), tr];
    if (!r.music.currentTrack) {
      r.music.currentTrack = tr;
      r.music.isPlaying = true;
      r.music.pausedAtSec = 0;
      r.music.startedAt = Date.now();
    }
    io.to(r.roomId).emit('room:state', sanitizeRoomForClient(r));
  });

  socket.on('room:music_next', async ({ roomId, userId }) => {
    const r = roomsMap[roomId];
    if (!r || !r.music) return;
    if (!canControlMusicInRoom(r, userId)) {
      socket.emit('room:error', { error: 'Next track sirf Host/RJ chala sakte hain.' });
      return;
    }

    const q = r.music.queue || [];
    let nextTrack = null;
    if (q.length > 0) {
      nextTrack = q[0];
      r.music.queue = q.slice(1);
    } else {
      const list = await searchMusicCatalog('', r.roomType);
      if (list.length > 0) {
        const curIdx = list.findIndex((t) => String(t.id) === String(r.music.currentTrack?.id));
        nextTrack = list[(curIdx + 1) % list.length];
      }
    }

    if (!nextTrack || !nextTrack.audioUrl) return;

    r.music.currentTrack = nextTrack;
    r.music.isPlaying = true;
    r.music.pausedAtSec = 0;
    r.music.startedAt = Date.now();

    io.to(r.roomId).emit('room:state', sanitizeRoomForClient(r));
    io.emit('rooms:list', getRoomsList());
  });

  socket.on('room:toggle_mic', async ({ roomId, actorUserId, targetUserId, micOn }) => {
    const r = roomsMap[roomId] || roomsMap['pankhi-ambient-1'];
    const targetId = String(targetUserId || actorUserId);
    const actorId = String(actorUserId || '');
    const isHost = (r.hostSeats || []).some((h) => h && String(h.userId) === actorId);
    if (actorId !== targetId && !isHost) return;

    const nextMic = Boolean(micOn);
    r.hostSeats = r.hostSeats.map((h) => (h && String(h.userId) === targetId ? { ...h, micOn: nextMic } : h));
    r.seats = r.seats.map((s) => (s && String(s.userId) === targetId ? { ...s, micOn: nextMic } : s));

    io.to(r.roomId).emit('room:mic_forced', { roomId: r.roomId, targetUserId: targetId, micOn: nextMic });
    io.to(r.roomId).emit('room:state', sanitizeRoomForClient(r));
  });

  socket.on('room:speaking', ({ roomId, userId, speaking }) => {
    const r = roomsMap[roomId] || roomsMap['pankhi-ambient-1'];
    if (!r || !userId || socket.data.joinedRoom !== r.roomId) return;
    io.to(r.roomId).emit('room:speaking', {
      roomId: r.roomId,
      userId: String(userId),
      speaking: Boolean(speaking)
    });
  });

  socket.on('room:kick_member', ({ roomId, hostUserId, targetUserId }) => {
    const r = roomsMap[roomId] || roomsMap['pankhi-ambient-1'];
    const isHost = (r.hostSeats || []).some((h) => h && String(h.userId) === String(hostUserId));
    if (!isHost) return;

    const targetStr = String(targetUserId);
    r.seats = r.seats.map((s) => (s && String(s.userId) === targetStr ? null : s));
    r.kickedUsers[targetStr] = Date.now() + 60000;

    cleanupEmptyDynamicRooms();
    io.emit('rooms:list', getRoomsList());
    io.to(r.roomId).emit('room:kicked_member', { roomId: r.roomId, targetUserId: targetStr });
    io.to(r.roomId).emit('room:state', sanitizeRoomForClient(r));
  });

  socket.on('room:reaction', ({ roomId, emoji, fromUserId, fromName, toUserId }) => {
    const r = roomsMap[roomId] || roomsMap['pankhi-ambient-1'];
    if (!r || !emoji) return;
    const senderInfo = fromUserId ? findParticipantInRoom(r, fromUserId) : null;
    const targetInfo = toUserId ? findParticipantInRoom(r, toUserId) : null;
    io.to(r.roomId).emit('room:reaction', {
      roomId: r.roomId,
      emoji,
      fromUserId: fromUserId ? String(fromUserId) : '',
      fromName: fromName || 'User',
      fromSeatType: senderInfo?.seatType || null,
      fromSeatIndex: senderInfo?.seatIndex ?? null,
      toUserId: toUserId ? String(toUserId) : '',
      toName: targetInfo?.name || '',
      toSeatType: targetInfo?.seatType || null,
      toSeatIndex: targetInfo?.seatIndex ?? null
    });
  });

  socket.on('room:chat', ({ roomId, senderId, senderName, gender, text }) => {
    const r = roomsMap[roomId] || roomsMap['pankhi-ambient-1'];
    const clean = String(text || '').trim();
    if (!r || !clean || detectContactOrSocialLeak(clean)) return;
    if (senderId && !isUserSeatedInRoom(r, senderId)) {
      socket.emit('room:chat_blocked', { error: 'पहले सीट पर बैठें' });
      return;
    }
    const msg = {
      id: Date.now().toString() + '_' + Math.random().toString(36).slice(2, 6),
      roomId: r.roomId,
      senderName,
      gender,
      text: clean.slice(0, 200),
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
    r.messages = [...(r.messages || []).slice(-39), msg];
    io.to(r.roomId).emit('room:chat', msg);
  });

  socket.on('disconnect', async () => {
    const uid = socket.data.userId;
    unregisterUserSocket(uid, socket.id);
    if (uid && !userSockets.has(String(uid))) {
      try {
        removeUserFromAllRooms(uid);
        await User.findByIdAndUpdate(uid, { isOnline: false, lastSeen: new Date() });
        io.emit('presence:updated');
      } catch (_) {}
    }
  });
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

server.listen(PORT, async () => {
  await ensureAmbientRoomsPlaying().catch(() => {});
  console.log(`🚀 Pankhi Agora Token server running on port ${PORT} (v${APP_VERSION})`);
});
