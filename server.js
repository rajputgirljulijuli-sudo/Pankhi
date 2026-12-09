require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const mongoose = require('mongoose');
const cors = require('cors');
const crypto = require('crypto');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' }
});

app.use(cors());
app.use(express.json({ limit: '12mb' }));
app.use(express.static(__dirname));

const PORT = process.env.PORT || 3000;
const MONGO_URI = process.env.MONGO_URI;
const ADMIN_PIN = process.env.ADMIN_PIN || '1234';
const DEFAULT_WHATSAPP = '919756790689';
const APP_VERSION = process.env.APP_VERSION || '2026.12.09.4';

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

const COIN_PACKS = [
  { id: 'pack_50', rupees: 50, coins: 100, tag: 'Starter' },
  { id: 'pack_100', rupees: 100, coins: 200, tag: 'Popular' },
  { id: 'pack_200', rupees: 200, coins: 400, tag: 'Standard' },
  { id: 'pack_250', rupees: 250, coins: 500, tag: 'Value' },
  { id: 'pack_500', rupees: 500, coins: 1000, tag: 'Mega' },
  { id: 'pack_600_offer', rupees: 600, coins: 1500, tag: '🔥 Offer 1500' },
  { id: 'pack_800_offer', rupees: 800, coins: 2000, tag: '🔥 Offer 2000' }
];

// Always-online female profiles in chat (auto-replies 2-4 times, then stops)
const BOT_FEMALE_PROFILES = [
  {
    _id: 'bot_female_priya',
    name: 'Priya',
    gender: 'female',
    isRj: false,
    avatar: '',
    language: 'Hindi',
    isOnline: true,
    isBot: true,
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
    avatar: '',
    language: 'Hinglish',
    isOnline: true,
    isBot: true,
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
    avatar: '',
    language: 'Hindi',
    isOnline: true,
    isBot: true,
    replies: [
      'Namaste! Kya haal chal? 🌸',
      'Kya khana-peena hua?',
      'Sahi hai, aise hi muskurate raho.',
      'Abhi thoda kaam aa gaya, bye!'
    ]
  },
  {
    _id: 'bot_female_riya',
    name: 'Riya',
    gender: 'female',
    isRj: false,
    avatar: '',
    language: 'Hinglish',
    isOnline: true,
    isBot: true,
    replies: [
      'Hey! Welcome to Pankhi 💕',
      'Kaunsa gaana favorite hai aapka?',
      'Wah, achhi choice hai!',
      'Okay ji, abhi offline ja rahi hoon.'
    ]
  },
  {
    _id: 'bot_female_neha',
    name: 'Neha',
    gender: 'female',
    isRj: false,
    avatar: '',
    language: 'Hindi',
    isOnline: true,
    isBot: true,
    replies: [
      'Hi! Kaise chal rahi hai aaj ki shaam?',
      'Kya aap voice room mein bhi jaate ho?',
      'Mast baat hai, wahan maza aata hai.',
      'Theek hai, baad mein milte hain!'
    ]
  }
];

function getBotProfileById(id) {
  return BOT_FEMALE_PROFILES.find((b) => String(b._id) === String(id)) || null;
}

const botReplyCountMap = new Map();

const userSchema = new mongoose.Schema({
  phone: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  passwordHash: { type: String, default: '' },
  failedLoginAttempts: { type: Number, default: 0 },
  loginLockUntil: { type: Number, default: 0 },
  gender: { type: String, enum: ['male', 'female'], required: true },
  isRj: { type: Boolean, default: false },
  avatar: { type: String, default: '' },
  language: { type: String, default: 'Hindi' },
  preferredLanguage: { type: String, default: 'en' },
  deviceId: { type: String, default: '', index: true },
  deviceApproved: { type: Boolean, default: true },
  femaleApproved: { type: Boolean, default: true },
  voiceVerified: { type: Boolean, default: false },
  voiceScore: { type: Number, default: 0 },
  coins: { type: Number, default: 50 },
  earnedCoins: { type: Number, default: 0 },
  referralBonusRupees: { type: Number, default: 0 },
  referredCount: { type: Number, default: 0 },
  referredBy: { type: String, default: '' },
  firstRechargeRewardGiven: { type: Boolean, default: false },
  maleMsgCounter: { type: Number, default: 0 },
  femaleReplyCounter: { type: Number, default: 0 },
  lastReplyRewardAt: { type: Number, default: 0 },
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
  adminUpiId: { type: String, default: '' },
  adminPayeeName: { type: String, default: 'Pankhi Official' },
  paymentNote: { type: String, default: 'Pankhi Coins Recharge' },
  whatsappNumber: { type: String, default: DEFAULT_WHATSAPP },
  systemSavedCoins: { type: Number, default: 0 }
}, { timestamps: true });

const AppConfig = mongoose.model('AppConfig', configSchema);

const GIFT_CATALOG = {
  gulab: { id: 'gulab', name: 'Gulab', emoji: '🌹', coins: 10, hostShare: 5, sysShare: 5 },
  chocolate: { id: 'chocolate', name: 'Chocolate', emoji: '🍫', coins: 20, hostShare: 10, sysShare: 10 },
  dil: { id: 'dil', name: 'Dil', emoji: '💖', coins: 50, hostShare: 25, sysShare: 25 },
  ring: { id: 'ring', name: 'Ring', emoji: '💍', coins: 100, hostShare: 50, sysShare: 50 }
};

function safeUserPayload(u) {
  const obj = u.toObject ? u.toObject() : { ...u };
  delete obj.passwordHash;
  return obj;
}

async function getConfig() {
  if (mongoose.connection.readyState !== 1) {
    return {
      freeMode: false,
      adminUpiId: '',
      adminPayeeName: 'Pankhi Official',
      paymentNote: 'Pankhi Coins Recharge',
      whatsappNumber: DEFAULT_WHATSAPP,
      systemSavedCoins: 0
    };
  }
  let cfg = await AppConfig.findOne({ key: 'main' });
  if (!cfg) {
    cfg = await AppConfig.create({ key: 'main', whatsappNumber: DEFAULT_WHATSAPP });
  }
  return cfg;
}

async function addSystemSavings(coins) {
  if (!coins || coins <= 0 || mongoose.connection.readyState !== 1) return;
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
    /@[a-z0-9._]{2,}/i,
    /insta/i,
    /instagram/i,
    /\big\b/i,
    /igid/i,
    /snapchat/i,
    /\bsnap\b/i,
    /telegram/i,
    /\btg\b/i,
    /whatsapp/i,
    /wa\.me/i,
    /https?:\/\//i,
    /www\./i,
    /\.com\b/i,
    /\.in\b/i,
    /followme/i,
    /dmmeon/i
  ];

  for (const rx of blockedPatterns) {
    if (rx.test(text) || rx.test(compact)) {
      return 'Instagram ID, सोशल हैंडल या लिंक शेयर करना मना है।';
    }
  }

  return null;
}

function makeRoomObject(roomId, title, creatorId, creatorName, creatorGender, roomType = 'voice') {
  return {
    roomId,
    roomType: roomType === 'rj' ? 'rj' : 'voice',
    title,
    createdBy: creatorId || null,
    createdByName: creatorName || 'Host',
    createdByGender: creatorGender || 'female',
    createdAt: Date.now(),
    hostSeats: [null, null],
    seats: Array(6).fill(null),
    seatRequests: [],
    kickedUsers: {},
    messages: []
  };
}

let roomsMap = {
  'pankhi-main-room': makeRoomObject('pankhi-main-room', 'Pankhi Main Voice Room', null, 'Host', 'female', 'voice'),
  'pankhi-rj-studio': makeRoomObject('pankhi-rj-studio', 'Pankhi RJ Live Studio', null, 'RJ Studio', 'female', 'rj')
};

function isUserSeatedInRoom(r, userId) {
  if (!r || !userId) return false;
  const uidStr = String(userId);
  const inHost = (r.hostSeats || []).some((h) => h && String(h.userId) === uidStr);
  const inSeat = (r.seats || []).some((s) => s && String(s.userId) === uidStr);
  return inHost || inSeat;
}

function getMaleMembersInRoom(r) {
  if (!r) return [];
  return (r.seats || []).filter((s) => s && s.gender === 'male' && s.userId);
}

function getFemaleHostsInRoom(r) {
  if (!r) return [];
  return (r.hostSeats || []).filter((h) => h && h.userId);
}

// A room is active/available only when it has at least one host seated;
// if a host leaves and no host remains, remove stray male seats so males never sit alone in a hostless room
function enforceHostPresenceInRoom(r) {
  if (!r) return false;
  const hasHost = (r.hostSeats || []).some(Boolean);
  if (!hasHost) {
    let kickedMale = false;
    r.seats = (r.seats || []).map((s) => {
      if (s) {
        kickedMale = true;
        return null;
      }
      return null;
    });
    return kickedMale;
  }
  return false;
}

function cleanupEmptyDynamicRooms(exceptRoomId = '') {
  let listChanged = false;
  Object.keys(roomsMap).forEach((rid) => {
    const r = roomsMap[rid];
    enforceHostPresenceInRoom(r);
    if (rid === 'pankhi-main-room' || rid === 'pankhi-rj-studio' || rid === exceptRoomId) return;
    const hasHost = (r.hostSeats || []).some(Boolean);
    if (!hasHost) {
      delete roomsMap[rid];
      listChanged = true;
    }
  });
  if (listChanged) {
    io.emit('rooms:list', getRoomsList());
  }
}

function sanitizeRoomForClient(r) {
  return {
    roomId: r.roomId,
    roomType: r.roomType || 'voice',
    title: r.title,
    createdBy: r.createdBy,
    createdByName: r.createdByName,
    createdByGender: r.createdByGender,
    hostSeats: r.hostSeats,
    seats: r.seats,
    seatRequests: r.seatRequests || [],
    messages: r.messages || []
  };
}

function getRoomsList() {
  return Object.values(roomsMap)
    .filter((r) => (r.hostSeats || []).some(Boolean))
    .map((r) => {
      const activeHost = (r.hostSeats || []).find(Boolean);
      const displayOwnerName = activeHost ? activeHost.name : (r.createdByName || 'Host');

      return {
        roomId: r.roomId,
        roomType: r.roomType || 'voice',
        title: r.title,
        ownerName: displayOwnerName,
        ownerGender: 'female',
        createdBy: r.createdBy,
        createdByName: r.createdByName,
        hostsCount: r.hostSeats.filter(Boolean).length,
        seatsCount: r.seats.filter(Boolean).length
      };
    });
}

function removeUserFromAllRooms(uid, keepRoomId = '', skipListEmit = false) {
  if (!uid) return false;
  const uidStr = String(uid);
  let anyChanged = false;

  Object.values(roomsMap).forEach((r) => {
    if (keepRoomId && r.roomId === keepRoomId) return;
    let roomChanged = false;
    r.hostSeats = r.hostSeats.map((h) => {
      if (h && String(h.userId) === uidStr) {
        roomChanged = true;
        return null;
      }
      return h;
    });
    r.seats = r.seats.map((s) => {
      if (s && String(s.userId) === uidStr) {
        roomChanged = true;
        return null;
      }
      return s;
    });
    if (enforceHostPresenceInRoom(r)) {
      roomChanged = true;
    }
    r.seatRequests = (r.seatRequests || []).filter((req) => String(req.userId) !== uidStr);
    if (roomChanged) {
      anyChanged = true;
      io.to(r.roomId).emit('room:state', sanitizeRoomForClient(r));
    }
  });

  cleanupEmptyDynamicRooms(keepRoomId);
  if (anyChanged && !skipListEmit) {
    io.emit('rooms:list', getRoomsList());
  }
  return anyChanged;
}

function getPairKey(id1, id2) {
  return [String(id1), String(id2)].sort().join('__');
}

async function checkAndPromoteFriendship(userAId, userBId) {
  if (String(userAId).startsWith('bot_') || String(userBId).startsWith('bot_')) return false;
  const pairKey = getPairKey(userAId, userBId);
  const aToBCount = await DirectMessage.countDocuments({
    pairKey,
    senderId: String(userAId),
    receiverId: String(userBId),
    msgType: 'text'
  });
  const bToACount = await DirectMessage.countDocuments({
    pairKey,
    senderId: String(userBId),
    receiverId: String(userAId),
    msgType: 'text'
  });

  if (aToBCount >= 4 && bToACount >= 4) {
    const uA = await User.findById(userAId);
    const uB = await User.findById(userBId);
    if (uA && uB) {
      const aStr = String(uA._id);
      const bStr = String(uB._id);
      let becameFriendNow = false;
      if (!(uA.friends || []).includes(bStr)) {
        uA.friends = [...(uA.friends || []), bStr];
        await uA.save();
        becameFriendNow = true;
      }
      if (!(uB.friends || []).includes(aStr)) {
        uB.friends = [...(uB.friends || []), aStr];
        await uB.save();
        becameFriendNow = true;
      }
      return becameFriendNow;
    }
  }
  return false;
}

async function pruneStaleUsers() {
  cleanupEmptyDynamicRooms();
  if (mongoose.connection.readyState !== 1) return;
  const cutoff = new Date(Date.now() - 25000);
  try {
    const staleUsers = await User.find({ isOnline: true, lastSeen: { $lt: cutoff } }).select('_id');
    if (staleUsers.length > 0) {
      const ids = staleUsers.map((u) => u._id);
      await User.updateMany({ _id: { $in: ids } }, { $set: { isOnline: false } });
      staleUsers.forEach((u) => removeUserFromAllRooms(u._id, '', true));
      io.emit('rooms:list', getRoomsList());
      io.emit('presence:updated');
    }
  } catch (_) {}
}

setInterval(pruneStaleUsers, 12000);

// Server-side 60s room economy tick:
// Only runs when there is at least 1 female host AND at least 1 male member in the room.
// Deducts 4 coins/min from each male member; gives 1 coin/min per host if 1 male member, or 2 coins/min per host if >1 male members.
setInterval(async () => {
  if (mongoose.connection.readyState !== 1) return;
  try {
    const cfg = await getConfig();
    if (cfg.freeMode) return;

    let anyRoomsChanged = false;
    for (const r of Object.values(roomsMap)) {
      const hosts = getFemaleHostsInRoom(r);
      const maleSeats = getMaleMembersInRoom(r);
      if (hosts.length === 0 || maleSeats.length === 0) continue;

      const perHostReward = maleSeats.length > 1 ? 2 : 1;
      let activeMaleCount = 0;

      for (const mSeat of maleSeats) {
        const maleDoc = await User.findById(mSeat.userId);
        if (!maleDoc || maleDoc.gender !== 'male') continue;

        if ((maleDoc.coins || 0) < 4) {
          r.seats = r.seats.map((s) => (s && String(s.userId) === String(mSeat.userId) ? null : s));
          anyRoomsChanged = true;
          io.to(r.roomId).emit('room:kicked_member', {
            roomId: r.roomId,
            targetUserId: String(mSeat.userId),
            reason: 'LOW_COINS'
          });
          continue;
        }

        maleDoc.coins -= 4;
        await maleDoc.save();
        await addSystemSavings(4);
        activeMaleCount++;
      }

      if (activeMaleCount > 0) {
        const finalReward = activeMaleCount > 1 ? 2 : perHostReward;
        for (const hSeat of hosts) {
          const hostDoc = await User.findById(hSeat.userId);
          if (hostDoc && hostDoc.gender === 'female') {
            hostDoc.earnedCoins = (hostDoc.earnedCoins || 0) + finalReward;
            await hostDoc.save();
          }
        }
      }

      if (anyRoomsChanged) {
        io.to(r.roomId).emit('room:state', sanitizeRoomForClient(r));
      }
    }

    if (anyRoomsChanged) {
      cleanupEmptyDynamicRooms();
      io.emit('rooms:list', getRoomsList());
    }
  } catch (_) {}
}, 60000);

const activeCallsMap = new Map();

app.get('/api/health', async (req, res) => {
  const cfg = await getConfig();
  res.json({
    ok: true,
    app: 'Pankhi',
    appVersion: APP_VERSION,
    freeMode: cfg.freeMode,
    dbConnected: mongoose.connection.readyState === 1
  });
});

app.get('/api/config', async (req, res) => {
  const cfg = await getConfig();
  res.json({
    success: true,
    appVersion: APP_VERSION,
    freeMode: cfg.freeMode,
    adminUpiId: cfg.adminUpiId,
    adminPayeeName: cfg.adminPayeeName,
    paymentNote: cfg.paymentNote,
    whatsappNumber: cfg.whatsappNumber || DEFAULT_WHATSAPP,
    gifts: Object.values(GIFT_CATALOG),
    packs: COIN_PACKS
  });
});

app.post('/api/auth/enter', async (req, res) => {
  try {
    const {
      phone,
      name,
      password,
      gender,
      avatar,
      language,
      preferredLanguage,
      deviceId,
      voiceVerified,
      voiceScore,
      referredBy
    } = req.body;

    const cleanPhone = String(phone || '').trim();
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
        return res.status(429).json({
          error: `बार-बार गलत पासवर्ड के कारण ${secLeft} सेकंड लॉक है।`
        });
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

      if (!user.passwordHash) {
        user.passwordHash = incomingHash;
      }
      user.failedLoginAttempts = 0;
      user.loginLockUntil = 0;

      if (gender && user.gender !== gender) {
        return res.status(403).json({
          blockedByDevice: true,
          error: `यह नंबर पहले से ${user.gender === 'female' ? 'Female' : 'Male'} ID से रजिस्टर्ड है। जेंडर बदला नहीं जा सकता।`,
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
      if (!user.deviceId && cleanDevice) {
        user.deviceId = cleanDevice;
      }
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
          error: `इस डिवाइस पर पहले से एक अकाउंट (${existingOnDevice.phone}) मौजूद है। एक डिवाइस में एक ही ID बन सकती है।`,
          whatsappNumber: waNum
        });
      }

      if (gender === 'female' && !voiceVerified) {
        return res.status(400).json({
          voiceRequired: true,
          error: 'Female ID के लिए Auto Voice Test सफल होना ज़रूरी है। टेस्ट फेल होने पर ID नहीं बनेगी।'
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
        avatar: avatar || '',
        language: language || 'Hindi',
        preferredLanguage: String(preferredLanguage || 'en').trim(),
        deviceId: cleanDevice,
        deviceApproved: true,
        femaleApproved: true,
        voiceVerified: gender === 'female' ? Boolean(voiceVerified) : true,
        voiceScore: Number(voiceScore) || 0,
        coins: 50,
        earnedCoins: 0,
        referralBonusRupees: 0,
        referredCount: 0,
        referredBy: validRefId,
        firstRechargeRewardGiven: false,
        following: [],
        friends: [],
        blockedUsers: [],
        isOnline: true,
        lastSeen: new Date()
      });
    }

    io.emit('presence:updated');
    res.json({
      success: true,
      appVersion: APP_VERSION,
      user: safeUserPayload(user),
      freeMode: cfg.freeMode,
      whatsappNumber: waNum
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/profile/language', async (req, res) => {
  try {
    const { userId, preferredLanguage } = req.body;
    if (!userId || !preferredLanguage) {
      return res.status(400).json({ error: 'भाषा चुनें' });
    }
    const user = await User.findByIdAndUpdate(
      userId,
      { preferredLanguage: String(preferredLanguage).trim() },
      { new: true }
    );
    if (!user) return res.status(404).json({ error: 'User not found' });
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
    if (!userId || !avatar) return res.status(400).json({ error: 'DP फ़ोटो चुनें' });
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

    const followingDocs = (me.following || []).length
      ? await User.find({ _id: { $in: me.following } }).select('name gender isRj avatar isOnline')
      : [];

    const followerDocs = await User.find({ following: String(me._id) }).select('name gender isRj avatar isOnline');
    const friendDocs = (me.friends || []).length
      ? await User.find({ _id: { $in: me.friends } }).select('name gender isRj avatar isOnline')
      : [];

    res.json({
      success: true,
      user: me,
      followingList: followingDocs,
      followersList: followerDocs,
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
    const u = await User.findByIdAndUpdate(
      userId,
      { isOnline: true, lastSeen: new Date() },
      { new: true }
    );
    res.json({
      success: true,
      appVersion: APP_VERSION,
      coins: u?.coins ?? 0,
      earnedCoins: u?.earnedCoins ?? 0,
      referralBonusRupees: u?.referralBonusRupees ?? 0,
      referredCount: u?.referredCount ?? 0,
      preferredLanguage: u?.preferredLanguage || 'en',
      isRj: Boolean(u?.isRj),
      isBanned: Boolean(u?.isBanned)
    });
  } catch (_) {
    res.json({ success: false });
  }
});

app.post('/api/room/gift', async (req, res) => {
  try {
    const { senderId, hostUserId, roomId, giftId } = req.body;
    const gift = GIFT_CATALOG[giftId];
    if (!gift) return res.status(400).json({ error: 'अमान्य गिफ़्ट' });

    const cfg = await getConfig();
    const sender = await User.findById(senderId);
    const host = await User.findById(hostUserId);
    if (!sender || !host) return res.status(404).json({ error: 'User या Host नहीं मिला' });

    if (!cfg.freeMode && sender.gender === 'male') {
      if ((sender.coins || 0) < gift.coins) {
        return res.status(402).json({
          lowCoins: true,
          error: `${gift.name} (${gift.coins} Coins) भेजने के लिए पर्याप्त Coins नहीं हैं।`
        });
      }
      sender.coins -= gift.coins;
      await sender.save();

      host.earnedCoins = (host.earnedCoins || 0) + gift.hostShare;
      await host.save();

      await addSystemSavings(gift.sysShare);
    }

    const r = roomsMap[roomId] || roomsMap['pankhi-main-room'];
    const giftEvent = {
      roomId: r.roomId,
      senderName: sender.name,
      hostName: host.name,
      giftName: gift.name,
      emoji: gift.emoji,
      coins: gift.coins,
      at: Date.now()
    };

    const sysMsg = {
      id: Date.now().toString() + '_' + Math.random().toString(36).slice(2, 5),
      roomId: r.roomId,
      senderName: '🎁 Gift',
      gender: 'system',
      text: `${sender.name} ने ${host.name} को ${gift.emoji} ${gift.name} (${gift.coins} Coins) भेजा!`,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
    r.messages = [...(r.messages || []).slice(-39), sysMsg];

    io.to(r.roomId).emit('room:gift', giftEvent);
    io.to(r.roomId).emit('room:chat', sysMsg);

    res.json({
      success: true,
      gift,
      coins: sender.coins,
      earnedCoins: sender.earnedCoins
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
    const callee = (!calleeId || String(calleeId).startsWith('bot_'))
      ? null
      : await User.findById(calleeId);
    if (!caller) return res.status(404).json({ error: 'Caller not found' });

    const maleCharge = type === 'video' ? 50 : 4;
    const femaleReward = type === 'video' ? 10 : 2;

    if (cfg.freeMode) {
      return res.json({ success: true, freeMode: true, coins: caller.coins, earnedCoins: callee?.earnedCoins ?? 0 });
    }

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

app.post('/api/wallet/recharge', async (req, res) => {
  try {
    const { userId, packId, utrRef } = req.body;
    const cleanUtr = String(utrRef || '').trim().toUpperCase();
    if (!cleanUtr || cleanUtr.length < 6) {
      return res.status(400).json({ error: 'पेमेंट के बाद सही UTR / Transaction ID डालें' });
    }

    const pack = COIN_PACKS.find((p) => p.id === packId);
    if (!pack) return res.status(400).json({ error: 'अमान्य रिचार्ज पैक' });

    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ error: 'User not found' });
    if (user.gender !== 'male') {
      return res.status(400).json({ error: 'रिचार्ज केवल Male यूज़र के लिए है' });
    }

    const dup = await RechargeRequest.findOne({ utrRef: cleanUtr });
    if (dup) {
      return res.status(400).json({ error: 'यह UTR नंबर पहले ही सबमिट हो चुका है' });
    }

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

    res.json({
      success: true,
      request: reqDoc,
      message: 'UTR रिक्वेस्ट भेज दी गई है। पेमेंट वेरीफाई होते ही Admin आपके Coins जोड़ देंगे।'
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(400).json({ error: 'यह UTR नंबर पहले ही दर्ज है' });
    }
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/wallet/recharges', async (req, res) => {
  try {
    const { userId } = req.query;
    const list = await RechargeRequest.find({ userId: String(userId) }).sort({ createdAt: -1 }).limit(20);
    res.json({ success: true, recharges: list });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/host/upi', async (req, res) => {
  try {
    const { userId, upiId } = req.body;
    const user = await User.findById(userId);
    if (!user || user.gender !== 'female') {
      return res.status(403).json({ error: 'UPI सेटिंग केवल Female Host के लिए है' });
    }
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
    if (!user) return res.status(404).json({ error: 'User not found' });
    if (user.gender !== 'female') {
      return res.status(403).json({ error: 'लड़कों के लिए Withdrawal उपलब्ध नहीं है' });
    }
    if (!user.upiId || !user.upiId.includes('@')) {
      return res.status(400).json({ error: 'पहले सही UPI ID सेव करें' });
    }

    const reqCoins = Math.floor(Number(coinsToWithdraw) || 0);
    if (reqCoins < 100) {
      return res.status(400).json({ error: 'न्यूनतम Withdrawal 100 Coins (₹50) है' });
    }
    if ((user.earnedCoins || 0) < reqCoins) {
      return res.status(400).json({ error: 'पर्याप्त Earned Coins नहीं हैं' });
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

    res.json({ success: true, withdrawal: wd, user: safeUserPayload(user) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/female/withdrawals', async (req, res) => {
  try {
    const { userId } = req.query;
    const list = await Withdrawal.find({ userId: String(userId) }).sort({ createdAt: -1 }).limit(20);
    res.json({ success: true, withdrawals: list });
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
    if (!r || !isUserSeatedInRoom(r, userId) || getFemaleHostsInRoom(r).length === 0) {
      return res.json({ success: true, skipped: true, coins: male.coins });
    }

    if ((male.coins || 0) < 4) {
      r.seats = r.seats.map((s) => (s && String(s.userId) === String(userId) ? null : s));
      cleanupEmptyDynamicRooms();
      io.emit('rooms:list', getRoomsList());
      io.to(r.roomId).emit('room:state', sanitizeRoomForClient(r));
      return res.json({ success: false, reason: 'LOW_COINS', coins: male.coins });
    }

    male.coins -= 4;
    await male.save();
    await addSystemSavings(4);

    res.json({
      success: true,
      deducted: 4,
      coins: male.coins
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/billing/host-minute', async (req, res) => {
  try {
    const { userId, roomId } = req.body;
    const cfg = await getConfig();
    const female = await User.findById(userId);
    if (!female || female.gender !== 'female') {
      return res.status(400).json({ error: 'Invalid host user' });
    }

    const r = roomsMap[roomId];
    const isActuallyHosting = r && (r.hostSeats || []).some((h) => h && String(h.userId) === String(userId));
    if (!isActuallyHosting) {
      return res.json({ success: false, reason: 'NOT_HOSTING' });
    }

    const maleCount = getMaleMembersInRoom(r).length;
    if (maleCount === 0) {
      return res.json({ success: true, earnedAdded: 0, earnedCoins: female.earnedCoins || 0 });
    }

    if (cfg.freeMode) {
      return res.json({ success: true, freeMode: true, earnedCoins: female.earnedCoins });
    }

    const perHostGain = maleCount > 1 ? 2 : 1;
    female.earnedCoins = (female.earnedCoins || 0) + perHostGain;
    await female.save();

    res.json({
      success: true,
      earnedAdded: perHostGain,
      earnedCoins: female.earnedCoins
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/follow/toggle', async (req, res) => {
  try {
    const { userId, targetUserId } = req.body;
    if (!userId || !targetUserId || String(userId) === String(targetUserId)) {
      return res.status(400).json({ error: 'Invalid target' });
    }
    const me = await User.findById(userId);
    if (!me) return res.status(404).json({ error: 'User not found' });

    const targetStr = String(targetUserId);
    const botTarget = getBotProfileById(targetStr);
    const target = botTarget || (await User.findById(targetUserId));
    if (!target) return res.status(404).json({ error: 'User not found' });

    if (!botTarget && ((me.blockedUsers || []).includes(targetStr) || (target.blockedUsers || []).includes(String(userId)))) {
      return res.status(403).json({ error: 'यह यूज़र ब्लॉक है' });
    }

    const exists = (me.following || []).includes(targetStr);
    if (exists) {
      me.following = me.following.filter((id) => id !== targetStr);
    } else {
      me.following = [...(me.following || []), targetStr];
    }
    await me.save();

    res.json({
      success: true,
      following: me.following,
      isFollowing: !exists,
      targetName: target.name
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/block/toggle', async (req, res) => {
  try {
    const { userId, targetUserId } = req.body;
    if (!userId || !targetUserId || String(userId) === String(targetUserId)) {
      return res.status(400).json({ error: 'Invalid target' });
    }
    const me = await User.findById(userId);
    if (!me) return res.status(404).json({ error: 'User not found' });

    const targetStr = String(targetUserId);
    const botTarget = getBotProfileById(targetStr);
    const target = botTarget || (await User.findById(targetUserId));
    if (!target) return res.status(404).json({ error: 'User not found' });

    const isBlocked = (me.blockedUsers || []).includes(targetStr);
    if (isBlocked) {
      me.blockedUsers = me.blockedUsers.filter((id) => id !== targetStr);
    } else {
      me.blockedUsers = [...(me.blockedUsers || []), targetStr];
      me.following = (me.following || []).filter((id) => id !== targetStr);
      me.friends = (me.friends || []).filter((id) => id !== targetStr);
    }
    await me.save();

    res.json({
      success: true,
      blockedUsers: me.blockedUsers,
      isBlocked: !isBlocked,
      targetName: target.name
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/social/people', async (req, res) => {
  try {
    await pruneStaleUsers();
    const { userId } = req.query;
    const me = userId ? await User.findById(userId) : null;
    const followingIds = me ? (me.following || []).map(String) : [];
    const friendIds = me ? (me.friends || []).map(String) : [];
    const blockedIds = me ? (me.blockedUsers || []).map(String) : [];
    const activeCutoff = new Date(Date.now() - 25000);

    const blockers = userId
      ? await User.find({ blockedUsers: String(userId) }).select('_id')
      : [];
    const blockedByIds = blockers.map((b) => String(b._id));
    const excludeIds = [...new Set([...blockedIds, ...blockedByIds, ...(userId ? [String(userId)] : [])])];

    const realOnlinePeople = await User.find({
      isOnline: true,
      isBanned: { $ne: true },
      lastSeen: { $gte: activeCutoff },
      _id: { $nin: excludeIds }
    }).select('name gender isRj avatar language isOnline');

    const visibleBots = BOT_FEMALE_PROFILES
      .filter((b) => !blockedIds.includes(String(b._id)))
      .map((b) => ({
        _id: b._id,
        name: b.name,
        gender: b.gender,
        isRj: false,
        avatar: b.avatar || '',
        language: b.language,
        isOnline: true,
        isBot: true
      }));

    const onlinePeople = [...visibleBots, ...realOnlinePeople];

    const visibleFollowingIds = followingIds.filter((id) => !blockedIds.includes(id) && !blockedByIds.includes(id));
    const botFollowing = BOT_FEMALE_PROFILES
      .filter((b) => visibleFollowingIds.includes(String(b._id)))
      .map((b) => ({
        _id: b._id,
        name: b.name,
        gender: b.gender,
        isRj: false,
        avatar: b.avatar || '',
        language: b.language,
        isOnline: true,
        isBot: true
      }));

    const realFollowingIds = visibleFollowingIds.filter((id) => !String(id).startsWith('bot_'));
    const followedDocs = realFollowingIds.length
      ? await User.find({ _id: { $in: realFollowingIds } }).select('name gender isRj avatar language isOnline lastSeen')
      : [];

    const followedPeople = [
      ...botFollowing,
      ...followedDocs.map((p) => ({
        _id: p._id,
        name: p.name,
        gender: p.gender,
        isRj: Boolean(p.isRj),
        avatar: p.avatar || '',
        language: p.language,
        isOnline: Boolean(p.isOnline && p.lastSeen && new Date(p.lastSeen) >= activeCutoff)
      }))
    ];

    const blockedBotDocs = BOT_FEMALE_PROFILES
      .filter((b) => blockedIds.includes(String(b._id)))
      .map((b) => ({ _id: b._id, name: b.name, gender: b.gender, isRj: false, avatar: '', language: b.language }));
    const realBlockedIds = blockedIds.filter((id) => !String(id).startsWith('bot_'));
    const realBlockedDocs = realBlockedIds.length
      ? await User.find({ _id: { $in: realBlockedIds } }).select('name gender isRj avatar language')
      : [];
    const blockedPeople = [...blockedBotDocs, ...realBlockedDocs];

    res.json({
      success: true,
      followingIds: visibleFollowingIds,
      friendIds,
      blockedIds,
      onlinePeople,
      followedPeople,
      blockedPeople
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
    const docs = await DirectMessage.find({ pairKey }).sort({ createdAt: 1 }).limit(60);
    const viewerStr = String(userA);

    let isFriend = false;
    if (!String(userB).startsWith('bot_')) {
      const uA = await User.findById(userA);
      isFriend = Boolean(uA && (uA.friends || []).includes(String(userB)));
    }

    const list = docs.map((d) => {
      const obj = d.toObject();
      const isSender = String(obj.senderId) === viewerStr;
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

app.post('/api/dm/send', async (req, res) => {
  try {
    const { senderId, receiverId, text, msgType, mediaData } = req.body;
    const type = ['image', 'audio'].includes(msgType) ? msgType : 'text';
    const cleanText = String(text || '').trim();

    if (!senderId || !receiverId) {
      return res.status(400).json({ error: 'Receiver चुनें' });
    }
    if (type === 'text' && !cleanText) {
      return res.status(400).json({ error: 'मैसेज खाली है' });
    }
    if ((type === 'image' || type === 'audio') && !mediaData) {
      return res.status(400).json({ error: 'फ़ाइल अटैच करें' });
    }

    const cfg = await getConfig();
    const sender = await User.findById(senderId);
    if (!sender) return res.status(404).json({ error: 'User not found' });

    const botReceiver = getBotProfileById(receiverId);
    const receiver = botReceiver || (await User.findById(receiverId));
    if (!receiver) return res.status(404).json({ error: 'User not found' });

    if (!botReceiver && (
      (sender.blockedUsers || []).includes(String(receiverId)) ||
      (receiver.blockedUsers || []).includes(String(senderId))
    )) {
      return res.status(403).json({ error: 'ब्लॉक होने के कारण मैसेज नहीं भेजा जा सकता' });
    }

    if (type === 'text') {
      const leakError = detectContactOrSocialLeak(cleanText);
      if (leakError) {
        sender.leakWarnings = (sender.leakWarnings || 0) + 1;
        await sender.save();
        return res.status(400).json({
          leakBlocked: true,
          error: `⚠️ ${leakError} (चेतावनी ${sender.leakWarnings})`
        });
      }
    }

    let coinsDeducted = 0;

    if (!cfg.freeMode && sender.gender === 'male') {
      if (type === 'image') {
        if ((sender.coins || 0) < 100) {
          return res.status(402).json({
            lowCoins: true,
            error: 'फ़ोटो भेजने के लिए 100 Coins चाहिए। कृपया रिचार्ज करें।'
          });
        }
        sender.coins -= 100;
        coinsDeducted = 100;
        await addSystemSavings(100);
      } else if (type === 'audio') {
        if ((sender.coins || 0) < 10) {
          return res.status(402).json({
            lowCoins: true,
            error: 'वॉइस नोट भेजने के लिए 10 Coins चाहिए। कृपया रिचार्ज करें।'
          });
        }
        sender.coins -= 10;
        coinsDeducted = 10;
        await addSystemSavings(10);
      } else if (type === 'text') {
        const nextCount = (sender.maleMsgCounter || 0) + 1;
        if (nextCount % 4 === 0) {
          if (sender.coins < 2) {
            return res.status(402).json({
              lowCoins: true,
              error: '4 मैसेज के लिए कम से कम 2 Coins चाहिए। कृपया रिचार्ज करें।'
            });
          }
          sender.coins -= 2;
          coinsDeducted = 2;
          await addSystemSavings(2);
        }
        sender.maleMsgCounter = nextCount;
      }
      await sender.save();
    }

    const pairKey = getPairKey(senderId, receiverId);
    const created = await DirectMessage.create({
      pairKey,
      senderId: String(sender._id),
      senderName: sender.name,
      senderGender: sender.gender,
      receiverId: String(receiver._id),
      msgType: type,
      text: type === 'text' ? cleanText.slice(0, 300) : (type === 'image' ? '📷 Photo' : '🎙️ Voice Note'),
      mediaData: type === 'text' ? '' : String(mediaData),
      unlockedBy: [String(sender._id)],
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

    // Bot female profile auto-replies 2-4 times per user, then stops
    if (botReceiver && type === 'text') {
      const convKey = `${botReceiver._id}__${sender._id}`;
      const usedCount = botReplyCountMap.get(convKey) || 0;
      const maxReplies = 2 + (Math.abs(String(sender._id).charCodeAt(String(sender._id).length - 1) || 0) % 3);
      if (usedCount < maxReplies) {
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
              mediaData: '',
              unlockedBy: [String(sender._id)],
              time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            });
            io.emit('dm:message', botMsg.toObject());
          } catch (_) {}
        }, 900);
      }
    }

    res.json({
      success: true,
      message: outMsg,
      coins: sender.coins,
      earnedCoins: sender.earnedCoins,
      coinsDeducted,
      becameFriend
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/dm/unlock-photo', async (req, res) => {
  try {
    const { messageId, userId } = req.body;
    const msg = await DirectMessage.findById(messageId);
    const user = await User.findById(userId);
    if (!msg || !user) return res.status(404).json({ error: 'मैसेज नहीं मिला' });

    const uidStr = String(user._id);
    const cfg = await getConfig();
    const isSender = String(msg.senderId) === uidStr;
    const alreadyUnlocked = isSender || (msg.unlockedBy || []).includes(uidStr);

    if (!alreadyUnlocked && !cfg.freeMode && user.gender === 'male' && msg.msgType === 'image') {
      if ((user.coins || 0) < 100) {
        return res.status(402).json({
          lowCoins: true,
          error: 'फ़ोटो देखने के लिए 100 Coins चाहिए।'
        });
      }
      user.coins -= 100;
      await user.save();
      await addSystemSavings(100);
    }

    if (!alreadyUnlocked) {
      msg.unlockedBy = [...(msg.unlockedBy || []), uidStr];
      await msg.save();
    }

    res.json({
      success: true,
      mediaData: msg.mediaData,
      coins: user.coins
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ================= ADMIN ROUTES =================

app.post('/api/admin/dashboard', async (req, res) => {
  try {
    const { pin } = req.body;
    if (String(pin || '').trim() !== String(ADMIN_PIN)) {
      return res.status(401).json({ error: 'गलत Admin PIN' });
    }
    const cfg = await getConfig();
    const recharges = await RechargeRequest.find({}).sort({ createdAt: -1 }).limit(50);
    const users = await User.find({}).select('-passwordHash').sort({ createdAt: -1 }).limit(100);
    const withdrawals = await Withdrawal.find({}).sort({ createdAt: -1 }).limit(50);
    res.json({ success: true, config: cfg, recharges, users, withdrawals });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/admin/recharge-action', async (req, res) => {
  try {
    const { pin, rechargeId, status } = req.body;
    if (String(pin || '').trim() !== String(ADMIN_PIN)) {
      return res.status(401).json({ error: 'गलत Admin PIN' });
    }
    const rDoc = await RechargeRequest.findById(rechargeId);
    if (!rDoc) return res.status(404).json({ error: 'Recharge request नहीं मिली' });

    if (rDoc.status === 'pending' && status === 'approved') {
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
    res.json({ success: true, recharge: rDoc });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/admin/settings', async (req, res) => {
  try {
    const {
      pin,
      freeMode,
      adminUpiId,
      adminPayeeName,
      paymentNote,
      whatsappNumber
    } = req.body;

    if (String(pin || '').trim() !== String(ADMIN_PIN)) {
      return res.status(401).json({ error: 'गलत Admin PIN' });
    }

    const updated = await AppConfig.findOneAndUpdate(
      { key: 'main' },
      {
        freeMode: Boolean(freeMode),
        adminUpiId: String(adminUpiId || '').trim(),
        adminPayeeName: String(adminPayeeName || 'Pankhi Official').trim(),
        paymentNote: String(paymentNote || 'Pankhi Coins Recharge').trim(),
        whatsappNumber: String(whatsappNumber || DEFAULT_WHATSAPP).trim()
      },
      { new: true, upsert: true }
    );

    io.emit('config:updated', updated);
    res.json({ success: true, config: updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/admin/device-action', async (req, res) => {
  try {
    const { pin, userId, action } = req.body;
    if (String(pin || '').trim() !== String(ADMIN_PIN)) {
      return res.status(401).json({ error: 'गलत Admin PIN' });
    }
    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    if (action === 'reset') {
      user.deviceId = '';
      user.deviceApproved = true;
    } else if (action === 'approve') {
      user.deviceApproved = true;
      user.isBanned = false;
    } else if (action === 'ban') {
      user.isBanned = !user.isBanned;
    } else if (action === 'toggle_rj') {
      user.isRj = !user.isRj;
    }
    await user.save();
    res.json({ success: true, user: safeUserPayload(user) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/admin/withdrawal-action', async (req, res) => {
  try {
    const { pin, withdrawalId, status, adminNote } = req.body;
    if (String(pin || '').trim() !== String(ADMIN_PIN)) {
      return res.status(401).json({ error: 'गलत Admin PIN' });
    }
    const wd = await Withdrawal.findById(withdrawalId);
    if (!wd) return res.status(404).json({ error: 'Withdrawal not found' });

    if (wd.status === 'pending' && status === 'rejected') {
      await User.findByIdAndUpdate(wd.userId, { $inc: { earnedCoins: wd.coinsAmount } });
    }

    wd.status = status;
    wd.adminNote = String(adminNote || '').trim();
    await wd.save();
    res.json({ success: true, withdrawal: wd });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/admin/reset-offline', async (req, res) => {
  try {
    const { pin } = req.body;
    if (String(pin || '').trim() !== String(ADMIN_PIN)) {
      return res.status(401).json({ error: 'गलत Admin PIN' });
    }
    await User.updateMany({}, { $set: { isOnline: false } });
    io.emit('presence:updated');
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/admin/delete-user', async (req, res) => {
  try {
    const { pin, userId } = req.body;
    if (String(pin || '').trim() !== String(ADMIN_PIN)) {
      return res.status(401).json({ error: 'गलत Admin PIN' });
    }
    removeUserFromAllRooms(userId);
    await User.findByIdAndDelete(userId);
    io.emit('presence:updated');
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ================= SOCKET.IO ROOMS, RJ ROOM & CALL RINGING =================

io.on('connection', (socket) => {
  socket.data.userId = null;
  socket.data.joinedRoom = null;

  socket.emit('rooms:list', getRoomsList());

  socket.on('user:online', async ({ userId }) => {
    if (!userId) return;
    socket.data.userId = String(userId);
    socket.join('user_' + String(userId));
    try {
      await User.findByIdAndUpdate(userId, { isOnline: true, lastSeen: new Date() });
      io.emit('presence:updated');
    } catch (_) {}
  });

  socket.on('call:invite', async ({ callerId, calleeId, callType }) => {
    if (!callerId || !calleeId) return;
    try {
      const caller = await User.findById(callerId);
      if (!caller) return;

      const botCallee = getBotProfileById(calleeId);
      if (botCallee) {
        const type = callType === 'video' ? 'video' : 'voice';
        const callKey = getPairKey(callerId, calleeId);
        setTimeout(() => {
          io.to('user_' + String(callerId)).emit('call:accepted', {
            callKey,
            callerId: String(callerId),
            calleeId: String(calleeId),
            callType: type
          });
        }, 1400);
        return;
      }

      const callee = await User.findById(calleeId);
      if (!callee) return;
      if (
        (caller.blockedUsers || []).includes(String(calleeId)) ||
        (callee.blockedUsers || []).includes(String(callerId))
      ) {
        return;
      }
      const type = callType === 'video' ? 'video' : 'voice';
      const callKey = getPairKey(callerId, calleeId);
      activeCallsMap.set(callKey, {
        callerId: String(callerId),
        calleeId: String(calleeId),
        callType: type,
        startedAt: Date.now()
      });

      io.to('user_' + String(calleeId)).emit('call:incoming', {
        callKey,
        callerId: String(callerId),
        callerName: caller.name,
        callerGender: caller.gender,
        callerAvatar: caller.avatar || '',
        calleeId: String(calleeId),
        callType: type
      });
    } catch (_) {}
  });

  socket.on('call:accept', ({ callKey, callerId, calleeId, callType }) => {
    io.to('user_' + String(callerId)).emit('call:accepted', {
      callKey,
      callerId: String(callerId),
      calleeId: String(calleeId),
      callType: callType === 'video' ? 'video' : 'voice'
    });
    io.to('user_' + String(calleeId)).emit('call:accepted', {
      callKey,
      callerId: String(callerId),
      calleeId: String(calleeId),
      callType: callType === 'video' ? 'video' : 'voice'
    });
  });

  socket.on('call:decline', ({ callKey, callerId, calleeId }) => {
    if (callKey) activeCallsMap.delete(callKey);
    io.to('user_' + String(callerId)).emit('call:declined', { callKey, byUserId: String(calleeId) });
    io.to('user_' + String(calleeId)).emit('call:declined', { callKey, byUserId: String(calleeId) });
  });

  socket.on('call:end', ({ callKey, peerUserId }) => {
    if (callKey) activeCallsMap.delete(callKey);
    if (peerUserId) {
      io.to('user_' + String(peerUserId)).emit('call:ended', { callKey });
    }
  });

  socket.on('room:join', ({ roomId, userId }) => {
    const targetId = roomsMap[roomId] ? roomId : 'pankhi-main-room';
    const uidStr = String(userId || socket.data.userId || '');
    const prevRoom = socket.data.joinedRoom;
    if (prevRoom && prevRoom !== targetId) {
      socket.leave(prevRoom);
      socket.leave('audio_' + prevRoom);
      socket.to('audio_' + prevRoom).emit('webrtc:peer_left', { socketId: socket.id });
    }
    if (uidStr) {
      removeUserFromAllRooms(uidStr, targetId);
    }
    socket.data.joinedRoom = targetId;
    socket.join(targetId);
    socket.emit('room:state', sanitizeRoomForClient(roomsMap[targetId]));
    socket.emit('rooms:list', getRoomsList());
  });

  socket.on('room:exit', ({ roomId, userId }) => {
    const r = roomsMap[roomId] || (socket.data.joinedRoom ? roomsMap[socket.data.joinedRoom] : null);
    const uidStr = String(userId || socket.data.userId || '');
    if (uidStr && r) {
      r.hostSeats = r.hostSeats.map((h) => (h && String(h.userId) === uidStr ? null : h));
      r.seats = r.seats.map((s) => (s && String(s.userId) === uidStr ? null : s));
      enforceHostPresenceInRoom(r);
      r.seatRequests = (r.seatRequests || []).filter((req) => String(req.userId) !== uidStr);
      io.to(r.roomId).emit('room:state', sanitizeRoomForClient(r));
    }
    if (r) {
      socket.leave(r.roomId);
      socket.leave('audio_' + r.roomId);
      socket.to('audio_' + r.roomId).emit('webrtc:peer_left', { socketId: socket.id });
    }
    if (socket.data.audioChannel) {
      socket.leave(socket.data.audioChannel);
      socket.to(socket.data.audioChannel).emit('webrtc:peer_left', { socketId: socket.id });
      socket.data.audioChannel = null;
    }
    if (socket.data.joinedRoom === r?.roomId) {
      socket.data.joinedRoom = null;
    }
    cleanupEmptyDynamicRooms();
    io.emit('rooms:list', getRoomsList());
  });

  // Only female users (or approved RJs) can create rooms; male users cannot create rooms
  socket.on('room:create', async ({ userId, name, title, roomType }) => {
    let u = null;
    try {
      if (userId) u = await User.findById(userId);
    } catch (_) {}

    const creatorGender = (u && u.gender) || 'male';
    const isApprovedRj = Boolean(u && u.isRj);
    if (creatorGender !== 'female' && !isApprovedRj) {
      socket.emit('room:error', { error: 'केवल Female Host ही रूम बना सकती हैं।' });
      return;
    }

    const type = roomType === 'rj' ? 'rj' : 'voice';
    if (type === 'rj' && !isApprovedRj) {
      socket.emit('room:error', { error: 'RJ Room केवल Approved RJ ही बना सकते हैं।' });
      return;
    }

    const creatorName = (u && u.name) || name || 'Host';
    const cleanTitle = String(title || '').trim().slice(0, 40) || `${creatorName} का रूम`;
    const newId = 'room_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 5);
    const newRoom = makeRoomObject(newId, cleanTitle, userId || null, creatorName, 'female', type);

    if (userId) {
      removeUserFromAllRooms(userId, newId, true);
    }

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

    const prevRoom = socket.data.joinedRoom;
    if (prevRoom) {
      socket.leave(prevRoom);
      socket.leave('audio_' + prevRoom);
      socket.to('audio_' + prevRoom).emit('webrtc:peer_left', { socketId: socket.id });
    }
    socket.data.joinedRoom = newId;
    socket.join(newId);

    io.emit('rooms:list', getRoomsList());
    socket.emit('room:switched', sanitizeRoomForClient(newRoom));
    io.to(newId).emit('room:state', sanitizeRoomForClient(newRoom));
  });

  socket.on('room:become_host', async ({ roomId, hostSeatIndex, userId, name, language }) => {
    const r = roomsMap[roomId] || roomsMap['pankhi-main-room'];
    if (!r || !userId) return;

    let u = null;
    try {
      u = await User.findById(userId);
    } catch (_) {}

    if (r.roomType === 'rj') {
      if (!(u && u.isRj)) {
        socket.emit('room:error', { error: 'RJ Room में होस्ट केवल RJ ही बन सकता है।' });
        return;
      }
    } else {
      if (u && u.gender !== 'female') {
        socket.emit('room:error', { error: 'Host Seat केवल Female Host के लिए है।' });
        return;
      }
    }

    const uidStr = String(userId);
    removeUserFromAllRooms(uidStr, r.roomId, true);

    const hostName = (u && u.name) || name || 'Host';
    const hostLang = (u && u.language) || language || 'Hindi';
    const hostAvatar = (u && u.avatar) || '';
    const idx = hostSeatIndex === 1 ? 1 : 0;

    r.hostSeats = r.hostSeats.map((h) => (h && String(h.userId) === uidStr ? null : h));
    r.seats = r.seats.map((s) => (s && String(s.userId) === uidStr ? null : s));

    r.hostSeats[idx] = {
      userId: uidStr,
      name: hostName,
      avatar: hostAvatar,
      language: hostLang,
      micOn: true,
      joinedAt: Date.now()
    };

    if (r.roomId === 'pankhi-main-room') {
      r.createdByName = `${hostName} का रूम`;
      r.title = `${hostName} का रूम`;
    }

    socket.join(r.roomId);
    cleanupEmptyDynamicRooms(r.roomId);
    io.emit('rooms:list', getRoomsList());
    io.to(r.roomId).emit('room:state', sanitizeRoomForClient(r));
  });

  socket.on('room:leave_host', ({ roomId, userId }) => {
    const r = roomsMap[roomId] || roomsMap['pankhi-main-room'];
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
      if (!u) return;
      if (u.gender === 'female') {
        socket.emit('room:error', { error: 'लड़कियाँ केवल Host Seat पर बैठ सकती हैं।' });
        return;
      }
      if (getFemaleHostsInRoom(r).length === 0) {
        socket.emit('room:error', { error: 'अभी रूम में कोई Host उपलब्ध नहीं है।' });
        return;
      }
      const uidStr = String(u._id);
      r.seatRequests = (r.seatRequests || []).filter((req) => String(req.userId) !== uidStr);
      r.seatRequests.push({
        userId: uidStr,
        name: u.name,
        gender: u.gender,
        avatar: u.avatar || '',
        requestedAt: Date.now()
      });
      io.to(r.roomId).emit('room:state', sanitizeRoomForClient(r));
    } catch (_) {}
  });

  socket.on('rj:assign_seat', async ({ roomId, rjUserId, targetUserId, seatIndex }) => {
    const r = roomsMap[roomId];
    if (!r || r.roomType !== 'rj') return;
    try {
      const rjDoc = rjUserId ? await User.findById(rjUserId) : null;
      const isHost = (r.hostSeats || []).some((h) => h && String(h.userId) === String(rjUserId));
      if (!isHost || !(rjDoc && rjDoc.isRj)) return;

      const targetDoc = await User.findById(targetUserId);
      if (!targetDoc) return;
      if (targetDoc.gender === 'female') {
        socket.emit('room:error', { error: 'लड़कियाँ केवल Host Seat पर बैठ सकती हैं।' });
        return;
      }

      const targetStr = String(targetDoc._id);
      removeUserFromAllRooms(targetStr, r.roomId, true);

      let slot = Number(seatIndex);
      if (Number.isNaN(slot) || slot < 0 || slot > 5) {
        slot = r.seats.findIndex((s) => !s);
      }
      if (slot < 0 || slot > 5) return;

      r.seats = r.seats.map((s) => (s && String(s.userId) === targetStr ? null : s));
      r.seats[slot] = {
        userId: targetStr,
        name: targetDoc.name,
        avatar: targetDoc.avatar || '',
        gender: targetDoc.gender,
        micOn: true,
        joinedAt: Date.now()
      };
      r.seatRequests = (r.seatRequests || []).filter((req) => String(req.userId) !== targetStr);

      io.emit('rooms:list', getRoomsList());
      io.to(r.roomId).emit('room:state', sanitizeRoomForClient(r));
    } catch (_) {}
  });

  socket.on('room:take_seat', async ({ roomId, seatIndex, user }) => {
    const r = roomsMap[roomId] || roomsMap['pankhi-main-room'];
    if (!r || seatIndex < 0 || seatIndex > 5 || !user || !user.userId) return;

    let uDoc = null;
    try {
      uDoc = await User.findById(user.userId);
    } catch (_) {}

    const effectiveGender = (uDoc && uDoc.gender) || user.gender || 'male';
    // Strict rule: females can only sit on Host Seats, never on Member Seats
    if (effectiveGender === 'female') {
      socket.emit('room:error', { error: 'लड़कियाँ केवल Host Seat पर बैठ सकती हैं।' });
      return;
    }

    // Male cannot sit in a room that has no active female/RJ host
    if (getFemaleHostsInRoom(r).length === 0) {
      socket.emit('room:error', { error: 'सभी रूम फुल हैं या अभी कोई रूम उपलब्ध नहीं है। नए रूम या किसी यूज़र के एग्ज़िट होने का इंतज़ार करें।' });
      return;
    }

    if (r.roomType === 'rj') {
      socket.emit('room:error', { error: 'RJ Room में सीट के लिए Request भेजें, RJ सीट देंगे।' });
      return;
    }

    const uidStr = String(user.userId);
    const kickUntil = r.kickedUsers?.[uidStr] || 0;
    if (Date.now() < kickUntil) {
      socket.emit('room:kicked_notice', { roomId: r.roomId, message: 'Host ने आपको इस सीट से हटाया है' });
      return;
    }

    removeUserFromAllRooms(uidStr, r.roomId, true);

    r.seats = r.seats.map((s) => (s && String(s.userId) === uidStr ? null : s));
    r.hostSeats = r.hostSeats.map((h) => (h && String(h.userId) === uidStr ? null : h));

    r.seats[seatIndex] = {
      userId: uidStr,
      name: (uDoc && uDoc.name) || user.name || 'User',
      avatar: (uDoc && uDoc.avatar) || user.avatar || '',
      gender: effectiveGender,
      micOn: true,
      joinedAt: Date.now()
    };

    socket.join(r.roomId);
    cleanupEmptyDynamicRooms(r.roomId);
    io.emit('rooms:list', getRoomsList());
    io.to(r.roomId).emit('room:state', sanitizeRoomForClient(r));
  });

  socket.on('room:leave_seat', ({ roomId, userId }) => {
    const r = roomsMap[roomId] || roomsMap['pankhi-main-room'];
    r.seats = r.seats.map((s) => (s && String(s.userId) === String(userId) ? null : s));
    cleanupEmptyDynamicRooms();
    io.emit('rooms:list', getRoomsList());
    io.to(r.roomId).emit('room:state', sanitizeRoomForClient(r));
  });

  socket.on('room:toggle_mic', async ({ roomId, actorUserId, targetUserId, micOn }) => {
    const r = roomsMap[roomId] || roomsMap['pankhi-main-room'];
    const targetId = String(targetUserId || actorUserId);
    const actorId = String(actorUserId || '');

    const isHost = (r.hostSeats || []).some((h) => h && String(h.userId) === actorId);
    let canControl = false;
    try {
      const actorDoc = actorId ? await User.findById(actorId) : null;
      canControl = Boolean(actorDoc && (actorDoc.gender === 'female' || actorDoc.isRj));
    } catch (_) {}

    if (actorId !== targetId && !isHost && !canControl) return;

    const nextMic = Boolean(micOn);
    r.hostSeats = r.hostSeats.map((h) =>
      h && String(h.userId) === targetId ? { ...h, micOn: nextMic } : h
    );
    r.seats = r.seats.map((s) =>
      s && String(s.userId) === targetId ? { ...s, micOn: nextMic } : s
    );

    io.to(r.roomId).emit('room:mic_forced', {
      roomId: r.roomId,
      targetUserId: targetId,
      micOn: nextMic,
      byHost: actorId !== targetId
    });
    io.to(r.roomId).emit('room:state', sanitizeRoomForClient(r));
  });

  socket.on('room:kick_member', async ({ roomId, hostUserId, targetUserId }) => {
    const r = roomsMap[roomId] || roomsMap['pankhi-main-room'];
    const isHost = (r.hostSeats || []).some((h) => h && String(h.userId) === String(hostUserId));
    let canKick = false;
    try {
      const hostDoc = hostUserId ? await User.findById(hostUserId) : null;
      canKick = Boolean(hostDoc && (hostDoc.gender === 'female' || hostDoc.isRj));
    } catch (_) {}

    if (!isHost && !canKick) return;

    const targetStr = String(targetUserId);
    r.seats = r.seats.map((s) => (s && String(s.userId) === targetStr ? null : s));
    if (!r.kickedUsers) r.kickedUsers = {};
    r.kickedUsers[targetStr] = Date.now() + 60000;

    cleanupEmptyDynamicRooms();
    io.emit('rooms:list', getRoomsList());
    io.to(r.roomId).emit('room:kicked_member', {
      roomId: r.roomId,
      targetUserId: targetStr
    });
    io.to(r.roomId).emit('room:state', sanitizeRoomForClient(r));
  });

  socket.on('room:reaction', ({ roomId, emoji, fromName }) => {
    const r = roomsMap[roomId] || roomsMap['pankhi-main-room'];
    io.to(r.roomId).emit('room:reaction', { roomId: r.roomId, emoji, fromName, at: Date.now() });
  });

  socket.on('room:chat', async ({ roomId, senderId, senderName, gender, text }) => {
    const r = roomsMap[roomId] || roomsMap['pankhi-main-room'];
    const clean = String(text || '').trim();
    if (!r || !clean) return;
    if (detectContactOrSocialLeak(clean)) return;

    if (senderId && !isUserSeatedInRoom(r, senderId)) {
      socket.emit('room:chat_blocked', { error: 'पहले सीट पर बैठें, तभी रूम चैट में लिख पाएंगे' });
      return;
    }

    if (senderId) {
      try {
        const u = await User.findById(senderId);
        if (u) {
          const now = Date.now();
          if (now - (u.lastRoomMsgAt || 0) < 1200) return;
          if (u.lastRoomMsgText === clean && now - (u.lastRoomMsgAt || 0) < 5000) return;
          u.lastRoomMsgAt = now;
          u.lastRoomMsgText = clean;
          await u.save();
        }
      } catch (_) {}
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

  socket.on('webrtc:join_audio', ({ channel, userId, name }) => {
    if (!channel) return;
    if (channel.startsWith('audio_')) {
      const rid = channel.replace(/^audio_/, '');
      const r = roomsMap[rid];
      if (!r || !isUserSeatedInRoom(r, userId)) {
        return;
      }
    }
    if (socket.data.audioChannel && socket.data.audioChannel !== channel) {
      socket.leave(socket.data.audioChannel);
      socket.to(socket.data.audioChannel).emit('webrtc:peer_left', { socketId: socket.id });
    }
    socket.data.audioChannel = channel;
    socket.join(channel);

    const roomSockets = io.sockets.adapter.rooms.get(channel);
    const existingPeers = [];
    if (roomSockets) {
      roomSockets.forEach((sid) => {
        if (sid !== socket.id) existingPeers.push(sid);
      });
    }
    socket.emit('webrtc:existing_peers', { peers: existingPeers });
    socket.to(channel).emit('webrtc:peer_joined', { socketId: socket.id, userId, name });
  });

  socket.on('webrtc:leave_audio', ({ channel }) => {
    const ch = channel || socket.data.audioChannel;
    if (ch) {
      socket.leave(ch);
      socket.to(ch).emit('webrtc:peer_left', { socketId: socket.id });
      if (socket.data.audioChannel === ch) socket.data.audioChannel = null;
    }
  });

  socket.on('webrtc:offer', ({ to, offer, fromName }) => {
    io.to(to).emit('webrtc:offer', { from: socket.id, offer, fromName });
  });

  socket.on('webrtc:answer', ({ to, answer }) => {
    io.to(to).emit('webrtc:answer', { from: socket.id, answer });
  });

  socket.on('webrtc:ice', ({ to, candidate }) => {
    io.to(to).emit('webrtc:ice', { from: socket.id, candidate });
  });

  socket.on('disconnect', async () => {
    const uid = socket.data.userId;
    if (socket.data.audioChannel) {
      socket.to(socket.data.audioChannel).emit('webrtc:peer_left', { socketId: socket.id });
    }
    if (uid) {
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

server.listen(PORT, () => {
  console.log(`🚀 Pankhi server running on port ${PORT} (v${APP_VERSION})`);
});
