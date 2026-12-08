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
app.use(express.json({ limit: '8mb' }));
app.use(express.static(__dirname));

const PORT = process.env.PORT || 3000;
const MONGO_URI = process.env.MONGO_URI;
const ADMIN_PIN = process.env.ADMIN_PIN || '1234';
const DEFAULT_WHATSAPP = '919756790689';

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

// User Schema
const userSchema = new mongoose.Schema({
  phone: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  passwordHash: { type: String, default: '' },
  failedLoginAttempts: { type: Number, default: 0 },
  loginLockUntil: { type: Number, default: 0 },
  gender: { type: String, enum: ['male', 'female'], required: true },
  avatar: { type: String, default: '' },
  language: { type: String, default: 'Hindi' },
  deviceId: { type: String, default: '' },
  deviceApproved: { type: Boolean, default: true },
  femaleApproved: { type: Boolean, default: false },
  voiceVerified: { type: Boolean, default: false },
  voiceScore: { type: Number, default: 0 },
  voiceAudio: { type: String, default: '' }, // Recorded female voice sample for Admin review
  coins: { type: Number, default: 50 },
  earnedCoins: { type: Number, default: 0 },
  maleMsgCounter: { type: Number, default: 0 },
  femaleReplyCounter: { type: Number, default: 0 },
  lastReplyRewardAt: { type: Number, default: 0 },
  leakWarnings: { type: Number, default: 0 },
  isBanned: { type: Boolean, default: false },
  upiId: { type: String, default: '' },
  following: [{ type: String }],
  blockedUsers: [{ type: String }],
  isOnline: { type: Boolean, default: true },
  lastSeen: { type: Date, default: Date.now }
}, { timestamps: true });

const User = mongoose.model('User', userSchema);

// Direct Message Schema
const dmSchema = new mongoose.Schema({
  pairKey: { type: String, required: true, index: true },
  senderId: { type: String, required: true },
  senderName: { type: String, required: true },
  senderGender: { type: String, default: 'male' },
  receiverId: { type: String, required: true },
  text: { type: String, required: true },
  time: { type: String, required: true }
}, { timestamps: true });

const DirectMessage = mongoose.model('DirectMessage', dmSchema);

// Female Withdrawal Request Schema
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

// App Config & Platform Savings Schema
const configSchema = new mongoose.Schema({
  key: { type: String, default: 'main', unique: true },
  freeMode: { type: Boolean, default: false },
  adminUpiId: { type: String, default: '' },
  adminPayeeName: { type: String, default: 'Pankhi Official' },
  paymentNote: { type: String, default: 'Pankhi Coins Recharge' },
  whatsappNumber: { type: String, default: DEFAULT_WHATSAPP },
  systemSavedCoins: { type: Number, default: 0 },
  pack50Rupees: { type: Number, default: 50 },
  pack50Coins: { type: Number, default: 100 },
  pack100Rupees: { type: Number, default: 100 },
  pack100Coins: { type: Number, default: 200 },
  pack500Rupees: { type: Number, default: 500 },
  pack500Coins: { type: Number, default: 1000 }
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
  delete obj.voiceAudio;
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
      systemSavedCoins: 0,
      pack50Rupees: 50,
      pack50Coins: 100,
      pack100Rupees: 100,
      pack100Coins: 200,
      pack500Rupees: 500,
      pack500Coins: 1000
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

// Anti-Leak Filter: Blocks phone numbers, disguised digits, Instagram handles, links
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

function makeRoomObject(roomId, title, creatorId, creatorName) {
  return {
    roomId,
    title,
    createdBy: creatorId || null,
    createdByName: creatorName || 'Pankhi',
    hostSeats: [null, null],
    seats: Array(6).fill(null),
    kickedUsers: {},
    messages: []
  };
}

let roomsMap = {
  'pankhi-main-room': makeRoomObject('pankhi-main-room', 'Pankhi Main Dosti Room', null, 'Pankhi')
};

function sanitizeRoomForClient(r) {
  return {
    roomId: r.roomId,
    title: r.title,
    createdBy: r.createdBy,
    createdByName: r.createdByName,
    hostSeats: r.hostSeats,
    seats: r.seats,
    messages: r.messages || []
  };
}

function getRoomsList() {
  return Object.values(roomsMap).map((r) => ({
    roomId: r.roomId,
    title: r.title,
    createdBy: r.createdBy,
    createdByName: r.createdByName,
    hostsCount: r.hostSeats.filter(Boolean).length,
    seatsCount: r.seats.filter(Boolean).length
  }));
}

function getPairKey(id1, id2) {
  return [String(id1), String(id2)].sort().join('__');
}

async function pruneStaleOnlineUsers() {
  if (mongoose.connection.readyState !== 1) return;
  const cutoff = new Date(Date.now() - 35000);
  try {
    const res = await User.updateMany(
      { isOnline: true, lastSeen: { $lt: cutoff } },
      { $set: { isOnline: false } }
    );
    if (res.modifiedCount > 0) {
      io.emit('presence:updated');
    }
  } catch (_) {}
}

setInterval(pruneStaleOnlineUsers, 15000);

// Health & Public Config
app.get('/api/health', async (req, res) => {
  const cfg = await getConfig();
  res.json({
    ok: true,
    app: 'Pankhi',
    freeMode: cfg.freeMode,
    dbConnected: mongoose.connection.readyState === 1
  });
});

app.get('/api/config', async (req, res) => {
  const cfg = await getConfig();
  res.json({
    success: true,
    freeMode: cfg.freeMode,
    adminUpiId: cfg.adminUpiId,
    adminPayeeName: cfg.adminPayeeName,
    paymentNote: cfg.paymentNote,
    whatsappNumber: cfg.whatsappNumber || DEFAULT_WHATSAPP,
    gifts: Object.values(GIFT_CATALOG),
    packs: [
      { id: 'pack_50', rupees: cfg.pack50Rupees || 50, coins: cfg.pack50Coins || 100 },
      { id: 'pack_100', rupees: cfg.pack100Rupees || 100, coins: cfg.pack100Coins || 200 },
      { id: 'pack_500', rupees: cfg.pack500Rupees || 500, coins: cfg.pack500Coins || 1000 }
    ]
  });
});

// Signup / Login with Password, Voice Audio Sample, 1-Device-1-ID & Female Approval
app.post('/api/auth/enter', async (req, res) => {
  try {
    const { phone, name, password, gender, avatar, language, deviceId, voiceVerified, voiceScore, voiceAudio } = req.body;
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
          error: 'आपकी ID सस्पेंड है। सहायता के लिए एडमिन को WhatsApp मैसेज करें।',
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

      if (cleanDevice && user.deviceId && user.deviceId !== cleanDevice && !user.deviceApproved) {
        return res.status(403).json({
          blockedByDevice: true,
          error: 'यह ID किसी दूसरे मोबाइल से लॉक है। डिवाइस रीसेट के लिए एडमिन को मैसेज करें।',
          whatsappNumber: waNum
        });
      }

      if (user.gender === 'female' && !user.femaleApproved) {
        if (name) user.name = String(name).trim();
        if (avatar) user.avatar = avatar;
        if (voiceVerified) {
          user.voiceVerified = true;
          user.voiceScore = Number(voiceScore) || user.voiceScore;
        }
        if (voiceAudio) user.voiceAudio = voiceAudio;
        await user.save();
        return res.status(403).json({
          pendingFemaleApproval: true,
          error: 'आपकी Female ID अभी Admin मंज़ूरी के लिए Pending है। आपकी वॉइस Admin को भेज दी गई है—बिना Admin मंजूरी के ID एक्टिव नहीं होगी।',
          whatsappNumber: waNum
        });
      }

      if (name && String(name).trim()) user.name = String(name).trim();
      if (avatar) user.avatar = avatar;
      if (language) user.language = language;
      if (cleanDevice) user.deviceId = cleanDevice;
      user.isOnline = true;
      user.lastSeen = new Date();
      await user.save();
    } else {
      if (!name || !String(name).trim() || !['male', 'female'].includes(gender)) {
        return res.status(400).json({ error: 'नया अकाउंट बनाने के लिए नाम, पासवर्ड और जेंडर चुनें' });
      }

      if (cleanDevice) {
        const existingOnDevice = await User.findOne({ deviceId: cleanDevice });
        if (existingOnDevice && !existingOnDevice.deviceApproved) {
          return res.status(403).json({
            blockedByDevice: true,
            error: 'इस मोबाइल में पहले से एक ID बनी हुई है। दूसरी ID बनाने के लिए Admin को मैसेज करें।',
            whatsappNumber: waNum
          });
        }
      }

      if (gender === 'female') {
        if (!voiceVerified) {
          return res.status(400).json({
            voiceRequired: true,
            error: 'लड़की की ID के लिए पहले Voice Check पूरा करें और Admin से मंजूरी लें।'
          });
        }

        user = await User.create({
          phone: cleanPhone,
          name: String(name).trim(),
          passwordHash: incomingHash,
          gender: 'female',
          avatar: avatar || '',
          language: language || 'Hindi',
          deviceId: cleanDevice,
          deviceApproved: true,
          femaleApproved: false,
          voiceVerified: true,
          voiceScore: Number(voiceScore) || 0,
          voiceAudio: voiceAudio || '',
          coins: 50,
          earnedCoins: 0,
          isOnline: false,
          lastSeen: new Date()
        });

        return res.status(403).json({
          pendingFemaleApproval: true,
          error: 'आपकी Female ID और वॉइस Admin पैनल पर भेज दी गई है। बिना Admin की मंजूरी के ID एक्टिव नहीं होगी—कृपया Admin को मैसेज करके Approve करवाएं।',
          whatsappNumber: waNum
        });
      }

      user = await User.create({
        phone: cleanPhone,
        name: String(name).trim(),
        passwordHash: incomingHash,
        gender: 'male',
        avatar: avatar || '',
        language: language || 'Hindi',
        deviceId: cleanDevice,
        deviceApproved: true,
        femaleApproved: true,
        voiceVerified: true,
        voiceScore: 0,
        voiceAudio: '',
        coins: 50,
        earnedCoins: 0,
        following: [],
        blockedUsers: [],
        isOnline: true,
        lastSeen: new Date()
      });
    }

    io.emit('presence:updated');
    res.json({
      success: true,
      user: safeUserPayload(user),
      freeMode: cfg.freeMode,
      whatsappNumber: waNum
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Explicit Logout endpoint
app.post('/api/auth/logout', async (req, res) => {
  try {
    const { userId } = req.body;
    if (userId) {
      await User.findByIdAndUpdate(userId, { isOnline: false, lastSeen: new Date() });
      io.emit('presence:updated');
    }
    res.json({ success: true });
  } catch (_) {
    res.json({ success: true });
  }
});

// Update DP / Profile Photo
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

// Heartbeat Ping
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
      coins: u?.coins ?? 0,
      earnedCoins: u?.earnedCoins ?? 0,
      isBanned: Boolean(u?.isBanned)
    });
  } catch (_) {
    res.json({ success: false });
  }
});

// Send Gift to Host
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

// Male Deposit / Recharge
app.post('/api/wallet/recharge', async (req, res) => {
  try {
    const { userId, packId, utrRef } = req.body;
    const cfg = await getConfig();
    const packMap = {
      pack_50: { rupees: cfg.pack50Rupees || 50, coins: cfg.pack50Coins || 100 },
      pack_100: { rupees: cfg.pack100Rupees || 100, coins: cfg.pack100Coins || 200 },
      pack_500: { rupees: cfg.pack500Rupees || 500, coins: cfg.pack500Coins || 1000 }
    };
    const pack = packMap[packId];
    if (!pack) return res.status(400).json({ error: 'अमान्य रिचार्ज पैक' });

    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ error: 'User not found' });
    if (user.gender !== 'male') {
      return res.status(400).json({ error: 'रिचार्ज केवल Male यूज़र के लिए है' });
    }

    user.coins += pack.coins;
    await user.save();

    res.json({
      success: true,
      addedCoins: pack.coins,
      rupees: pack.rupees,
      utrRef: utrRef || 'UPI_DEPOSIT',
      user: safeUserPayload(user)
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Female Save UPI ID
app.post('/api/host/upi', async (req, res) => {
  try {
    const { userId, upiId } = req.body;
    const user = await User.findById(userId);
    if (!user || user.gender !== 'female' || !user.femaleApproved) {
      return res.status(403).json({ error: 'UPI सेटिंग केवल Approved Female Host के लिए है' });
    }
    user.upiId = String(upiId || '').trim();
    await user.save();
    res.json({ success: true, user: safeUserPayload(user) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Female Withdrawal Request
app.post('/api/female/withdraw', async (req, res) => {
  try {
    const { userId, coinsToWithdraw } = req.body;
    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ error: 'User not found' });
    if (user.gender !== 'female') {
      return res.status(403).json({ error: 'लड़कों के लिए Withdrawal उपलब्ध नहीं है' });
    }
    if (!user.femaleApproved) {
      return res.status(403).json({ error: 'आपकी Female ID अभी Admin से Approved नहीं है' });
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

// Female Withdrawal History
app.get('/api/female/withdrawals', async (req, res) => {
  try {
    const { userId } = req.query;
    const list = await Withdrawal.find({ userId: String(userId) }).sort({ createdAt: -1 }).limit(20);
    res.json({ success: true, withdrawals: list });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Per-Minute Seat Billing
app.post('/api/billing/seat-minute', async (req, res) => {
  try {
    const { userId, roomId } = req.body;
    const cfg = await getConfig();
    const male = await User.findById(userId);
    if (!male) return res.status(404).json({ error: 'User not found' });

    if (cfg.freeMode || male.gender !== 'male') {
      return res.json({ success: true, freeMode: true, coins: male.coins });
    }

    if (male.coins < 4) {
      const r = roomsMap[roomId];
      if (r) {
        r.seats = r.seats.map((s) => (s && s.userId === String(userId) ? null : s));
        io.emit('rooms:list', getRoomsList());
        io.to(r.roomId).emit('room:state', sanitizeRoomForClient(r));
      }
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

// Per-Minute Host Earning
app.post('/api/billing/host-minute', async (req, res) => {
  try {
    const { userId, roomId } = req.body;
    const cfg = await getConfig();
    const female = await User.findById(userId);
    if (!female || female.gender !== 'female' || !female.femaleApproved) {
      return res.status(400).json({ error: 'Invalid host user' });
    }

    const r = roomsMap[roomId];
    const isActuallyHosting = r && (r.hostSeats || []).some((h) => h && h.userId === String(userId));
    if (!isActuallyHosting) {
      return res.json({ success: false, reason: 'NOT_HOSTING' });
    }

    if (cfg.freeMode) {
      return res.json({ success: true, freeMode: true, earnedCoins: female.earnedCoins });
    }

    female.earnedCoins = (female.earnedCoins || 0) + 2;
    await female.save();

    res.json({
      success: true,
      earnedAdded: 2,
      earnedCoins: female.earnedCoins
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Follow / Unfollow
app.post('/api/follow/toggle', async (req, res) => {
  try {
    const { userId, targetUserId } = req.body;
    if (!userId || !targetUserId || String(userId) === String(targetUserId)) {
      return res.status(400).json({ error: 'Invalid target' });
    }
    const me = await User.findById(userId);
    const target = await User.findById(targetUserId);
    if (!me || !target) return res.status(404).json({ error: 'User not found' });

    const targetStr = String(targetUserId);
    if ((me.blockedUsers || []).includes(targetStr) || (target.blockedUsers || []).includes(String(userId))) {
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

// Block / Unblock User
app.post('/api/block/toggle', async (req, res) => {
  try {
    const { userId, targetUserId } = req.body;
    if (!userId || !targetUserId || String(userId) === String(targetUserId)) {
      return res.status(400).json({ error: 'Invalid target' });
    }
    const me = await User.findById(userId);
    const target = await User.findById(targetUserId);
    if (!me || !target) return res.status(404).json({ error: 'User not found' });

    const targetStr = String(targetUserId);
    const isBlocked = (me.blockedUsers || []).includes(targetStr);

    if (isBlocked) {
      me.blockedUsers = me.blockedUsers.filter((id) => id !== targetStr);
    } else {
      me.blockedUsers = [...(me.blockedUsers || []), targetStr];
      me.following = (me.following || []).filter((id) => id !== targetStr);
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

// Social People List
app.get('/api/social/people', async (req, res) => {
  try {
    await pruneStaleOnlineUsers();
    const { userId } = req.query;
    const me = userId ? await User.findById(userId) : null;
    const followingIds = me ? (me.following || []).map(String) : [];
    const blockedIds = me ? (me.blockedUsers || []).map(String) : [];
    const activeCutoff = new Date(Date.now() - 35000);

    const blockers = userId
      ? await User.find({ blockedUsers: String(userId) }).select('_id')
      : [];
    const blockedByIds = blockers.map((b) => String(b._id));
    const excludeIds = [...new Set([...blockedIds, ...blockedByIds, ...(userId ? [String(userId)] : [])])];

    const onlinePeople = await User.find({
      isOnline: true,
      isBanned: { $ne: true },
      lastSeen: { $gte: activeCutoff },
      _id: { $nin: excludeIds }
    }).select('name gender avatar language isOnline femaleApproved');

    const visibleFollowingIds = followingIds.filter((id) => !blockedIds.includes(id) && !blockedByIds.includes(id));
    const followedDocs = visibleFollowingIds.length
      ? await User.find({ _id: { $in: visibleFollowingIds } }).select('name gender avatar language isOnline lastSeen femaleApproved')
      : [];

    const followedPeople = followedDocs.map((p) => ({
      _id: p._id,
      name: p.name,
      gender: p.gender,
      avatar: p.avatar || '',
      language: p.language,
      femaleApproved: p.femaleApproved,
      isOnline: Boolean(p.isOnline && p.lastSeen && new Date(p.lastSeen) >= activeCutoff)
    }));

    const blockedPeople = blockedIds.length
      ? await User.find({ _id: { $in: blockedIds } }).select('name gender avatar language')
      : [];

    res.json({
      success: true,
      followingIds: visibleFollowingIds,
      blockedIds,
      onlinePeople,
      followedPeople,
      blockedPeople
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Personal Chat History
app.get('/api/dm/history', async (req, res) => {
  try {
    const { userA, userB } = req.query;
    if (!userA || !userB) return res.json({ success: true, messages: [] });
    const pairKey = getPairKey(userA, userB);
    const messages = await DirectMessage.find({ pairKey }).sort({ createdAt: 1 }).limit(60);
    res.json({ success: true, messages });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Send Personal Chat Message
app.post('/api/dm/send', async (req, res) => {
  try {
    const { senderId, receiverId, text } = req.body;
    if (!senderId || !receiverId || !text || !String(text).trim()) {
      return res.status(400).json({ error: 'मैसेज खाली है' });
    }

    const cfg = await getConfig();
    const sender = await User.findById(senderId);
    const receiver = await User.findById(receiverId);
    if (!sender || !receiver) return res.status(404).json({ error: 'User not found' });

    if (
      (sender.blockedUsers || []).includes(String(receiverId)) ||
      (receiver.blockedUsers || []).includes(String(senderId))
    ) {
      return res.status(403).json({ error: 'ब्लॉक होने के कारण मैसेज नहीं भेजा जा सकता' });
    }

    const leakError = detectContactOrSocialLeak(text);
    if (leakError) {
      sender.leakWarnings = (sender.leakWarnings || 0) + 1;
      await sender.save();
      return res.status(400).json({
        leakBlocked: true,
        error: `⚠️ ${leakError} (चेतावनी ${sender.leakWarnings})`
      });
    }

    let coinsDeducted = 0;
    let earnedAdded = 0;

    if (!cfg.freeMode) {
      if (sender.gender === 'male') {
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
      } else if (sender.gender === 'female' && sender.femaleApproved) {
        const pairKeyCheck = getPairKey(senderId, receiverId);
        const lastIncoming = await DirectMessage.findOne({
          pairKey: pairKeyCheck,
          senderId: String(receiverId)
        }).sort({ createdAt: -1 });

        const now = Date.now();
        if (lastIncoming && now - (sender.lastReplyRewardAt || 0) >= 2500) {
          const nextReply = (sender.femaleReplyCounter || 0) + 1;
          if (nextReply % 4 === 0) {
            sender.earnedCoins = (sender.earnedCoins || 0) + 1;
            earnedAdded = 1;
          }
          sender.femaleReplyCounter = nextReply;
          sender.lastReplyRewardAt = now;
        }
      }
      await sender.save();
    }

    const pairKey = getPairKey(senderId, receiverId);
    const msg = await DirectMessage.create({
      pairKey,
      senderId: String(sender._id),
      senderName: sender.name,
      senderGender: sender.gender,
      receiverId: String(receiver._id),
      text: String(text).trim().slice(0, 300),
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    });

    io.emit('dm:message', msg);
    res.json({
      success: true,
      message: msg,
      coins: sender.coins,
      earnedCoins: sender.earnedCoins,
      coinsDeducted,
      earnedAdded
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
    const pendingFemales = await User.find({ gender: 'female', femaleApproved: false })
      .select('name phone voiceScore voiceAudio createdAt')
      .sort({ createdAt: -1 });
    const users = await User.find({}).select('-passwordHash -voiceAudio').sort({ createdAt: -1 }).limit(100);
    const withdrawals = await Withdrawal.find({}).sort({ createdAt: -1 }).limit(50);
    res.json({ success: true, config: cfg, pendingFemales, users, withdrawals });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/admin/female-approval', async (req, res) => {
  try {
    const { pin, userId, approved } = req.body;
    if (String(pin || '').trim() !== String(ADMIN_PIN)) {
      return res.status(401).json({ error: 'गलत Admin PIN' });
    }
    const u = await User.findById(userId);
    if (!u || u.gender !== 'female') {
      return res.status(404).json({ error: 'Female ID नहीं मिली' });
    }

    if (approved) {
      u.femaleApproved = true;
      u.voiceVerified = true;
      u.isBanned = false;
      await u.save();
    } else {
      await User.findByIdAndDelete(userId);
    }

    res.json({ success: true });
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
      whatsappNumber,
      pack50Coins,
      pack100Coins,
      pack500Coins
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
        whatsappNumber: String(whatsappNumber || DEFAULT_WHATSAPP).trim(),
        pack50Rupees: 50,
        pack50Coins: Number(pack50Coins) || 100,
        pack100Rupees: 100,
        pack100Coins: Number(pack100Coins) || 200,
        pack500Rupees: 500,
        pack500Coins: Number(pack500Coins) || 1000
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
      if (user.gender === 'female') user.femaleApproved = true;
      user.isBanned = false;
    } else if (action === 'ban') {
      user.isBanned = !user.isBanned;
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
    await User.findByIdAndDelete(userId);
    io.emit('presence:updated');
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ================= SOCKET.IO ROOMS =================

io.on('connection', (socket) => {
  socket.data.userId = null;
  socket.data.joinedRoom = 'pankhi-main-room';

  socket.join('pankhi-main-room');
  socket.emit('rooms:list', getRoomsList());
  socket.emit('room:state', sanitizeRoomForClient(roomsMap['pankhi-main-room']));

  socket.on('user:online', async ({ userId }) => {
    if (!userId) return;
    socket.data.userId = String(userId);
    try {
      await User.findByIdAndUpdate(userId, { isOnline: true, lastSeen: new Date() });
      io.emit('presence:updated');
    } catch (_) {}
  });

  socket.on('room:join', ({ roomId }) => {
    const targetId = roomsMap[roomId] ? roomId : 'pankhi-main-room';
    const prevRoom = socket.data.joinedRoom;
    if (prevRoom && prevRoom !== targetId) {
      socket.leave(prevRoom);
      socket.leave('audio_' + prevRoom);
    }
    socket.data.joinedRoom = targetId;
    socket.join(targetId);
    socket.emit('room:state', sanitizeRoomForClient(roomsMap[targetId]));
  });

  socket.on('room:exit', ({ roomId, userId }) => {
    const r = roomsMap[roomId] || roomsMap[socket.data.joinedRoom] || roomsMap['pankhi-main-room'];
    const uidStr = String(userId || socket.data.userId || '');
    if (uidStr && r) {
      r.hostSeats = r.hostSeats.map((h) => (h && h.userId === uidStr ? null : h));
      r.seats = r.seats.map((s) => (s && s.userId === uidStr ? null : s));
      io.emit('rooms:list', getRoomsList());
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
  });

  socket.on('room:create', async ({ userId, name, title }) => {
    const u = userId ? await User.findById(userId) : null;
    if (!u || u.gender !== 'female' || !u.femaleApproved) return;

    const cleanTitle = String(title || '').trim().slice(0, 40) || `${name || 'Host'} का Room`;
    const newId = 'room_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 5);
    const newRoom = makeRoomObject(newId, cleanTitle, userId, name);
    newRoom.hostSeats[0] = {
      userId: String(userId),
      name: name || 'Host',
      avatar: u.avatar || '',
      language: u.language || 'Hindi',
      micOn: true
    };
    roomsMap[newId] = newRoom;

    const prevRoom = socket.data.joinedRoom;
    if (prevRoom) {
      socket.leave(prevRoom);
      socket.leave('audio_' + prevRoom);
    }
    socket.data.joinedRoom = newId;
    socket.join(newId);

    io.emit('rooms:list', getRoomsList());
    socket.emit('room:switched', sanitizeRoomForClient(newRoom));
    io.to(newId).emit('room:state', sanitizeRoomForClient(newRoom));
  });

  socket.on('room:become_host', async ({ roomId, hostSeatIndex, userId, name, language }) => {
    const u = userId ? await User.findById(userId) : null;
    if (!u || u.gender !== 'female' || !u.femaleApproved) return;

    const r = roomsMap[roomId] || roomsMap['pankhi-main-room'];
    const idx = hostSeatIndex === 1 ? 1 : 0;
    r.hostSeats = r.hostSeats.map((h) => (h && h.userId === String(userId) ? null : h));
    r.hostSeats[idx] = {
      userId: String(userId),
      name,
      avatar: u.avatar || '',
      language: language || 'Hindi',
      micOn: true
    };
    io.emit('rooms:list', getRoomsList());
    io.to(r.roomId).emit('room:state', sanitizeRoomForClient(r));
  });

  socket.on('room:leave_host', ({ roomId, userId }) => {
    const r = roomsMap[roomId] || roomsMap['pankhi-main-room'];
    r.hostSeats = r.hostSeats.map((h) => (h && h.userId === String(userId) ? null : h));
    io.emit('rooms:list', getRoomsList());
    io.to(r.roomId).emit('room:state', sanitizeRoomForClient(r));
  });

  socket.on('room:take_seat', ({ roomId, seatIndex, user }) => {
    const r = roomsMap[roomId] || roomsMap['pankhi-main-room'];
    if (seatIndex < 0 || seatIndex > 5 || !user) return;
    const uidStr = String(user.userId);

    const kickUntil = r.kickedUsers?.[uidStr] || 0;
    if (Date.now() < kickUntil) {
      socket.emit('room:kicked_notice', { roomId: r.roomId, message: 'Host ने आपको इस सीट से हटाया है' });
      return;
    }

    r.seats = r.seats.map((s) => (s && s.userId === uidStr ? null : s));
    r.seats[seatIndex] = {
      userId: uidStr,
      name: user.name,
      avatar: user.avatar || '',
      gender: user.gender,
      micOn: true
    };
    io.emit('rooms:list', getRoomsList());
    io.to(r.roomId).emit('room:state', sanitizeRoomForClient(r));
  });

  socket.on('room:leave_seat', ({ roomId, userId }) => {
    const r = roomsMap[roomId] || roomsMap['pankhi-main-room'];
    r.seats = r.seats.map((s) => (s && s.userId === String(userId) ? null : s));
    io.emit('rooms:list', getRoomsList());
    io.to(r.roomId).emit('room:state', sanitizeRoomForClient(r));
  });

  socket.on('room:toggle_mic', async ({ roomId, actorUserId, targetUserId, micOn }) => {
    const r = roomsMap[roomId] || roomsMap['pankhi-main-room'];
    const targetId = String(targetUserId || actorUserId);
    const actorId = String(actorUserId || '');

    const isHost = (r.hostSeats || []).some((h) => h && h.userId === actorId);
    const actorDoc = actorId ? await User.findById(actorId) : null;
    const isAdminFemale = actorDoc && actorDoc.gender === 'female' && actorDoc.femaleApproved;

    if (actorId !== targetId && !isHost && !isAdminFemale) return;

    const nextMic = Boolean(micOn);
    r.hostSeats = r.hostSeats.map((h) =>
      h && h.userId === targetId ? { ...h, micOn: nextMic } : h
    );
    r.seats = r.seats.map((s) =>
      s && s.userId === targetId ? { ...s, micOn: nextMic } : s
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
    const hostDoc = hostUserId ? await User.findById(hostUserId) : null;
    const isHost = (r.hostSeats || []).some((h) => h && h.userId === String(hostUserId));
    if (!isHost && !(hostDoc && hostDoc.gender === 'female' && hostDoc.femaleApproved)) return;

    const targetStr = String(targetUserId);
    r.seats = r.seats.map((s) => (s && s.userId === targetStr ? null : s));
    if (!r.kickedUsers) r.kickedUsers = {};
    r.kickedUsers[targetStr] = Date.now() + 60000;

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

  socket.on('room:chat', ({ roomId, senderName, gender, text }) => {
    const r = roomsMap[roomId] || roomsMap['pankhi-main-room'];
    if (!text || !text.trim()) return;
    if (detectContactOrSocialLeak(text)) return;

    const msg = {
      id: Date.now().toString() + '_' + Math.random().toString(36).slice(2, 6),
      roomId: r.roomId,
      senderName,
      gender,
      text: text.trim().slice(0, 200),
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
    r.messages = [...(r.messages || []).slice(-39), msg];
    io.to(r.roomId).emit('room:chat', msg);
  });

  socket.on('webrtc:join_audio', ({ channel, userId, name }) => {
    if (!channel) return;
    if (socket.data.audioChannel && socket.data.audioChannel !== channel) {
      socket.leave(socket.data.audioChannel);
      socket.to(socket.data.audioChannel).emit('webrtc:peer_left', { socketId: socket.id });
    }
    socket.data.audioChannel = channel;
    socket.join(channel);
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
        await User.findByIdAndUpdate(uid, { isOnline: false, lastSeen: new Date() });
        Object.values(roomsMap).forEach((r) => {
          r.hostSeats = r.hostSeats.map((h) => (h && h.userId === uid ? null : h));
          r.seats = r.seats.map((s) => (s && s.userId === uid ? null : s));
        });
        io.emit('rooms:list', getRoomsList());
        io.emit('presence:updated');
      } catch (_) {}
    }
  });
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

server.listen(PORT, () => {
  console.log(`🚀 Pankhi server running on port ${PORT}`);
});
