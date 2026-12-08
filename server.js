require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' }
});

app.use(cors());
app.use(express.json());
app.use(express.static(__dirname));

const PORT = process.env.PORT || 3000;
const MONGO_URI = process.env.MONGO_URI;
const ADMIN_PIN = process.env.ADMIN_PIN || '9889787526';
const DEFAULT_WHATSAPP = '919756790689';

if (!MONGO_URI) {
  console.error('❌ MONGO_URI missing in environment variables');
} else {
  mongoose.connect(MONGO_URI)
    .then(() => console.log('✅ Pankhi MongoDB Connected'))
    .catch((err) => console.error('❌ MongoDB Error:', err.message));
}

// User Schema
const userSchema = new mongoose.Schema({
  phone: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  gender: { type: String, enum: ['male', 'female'], required: true },
  language: { type: String, default: 'Hindi' },
  deviceId: { type: String, default: '' },
  deviceApproved: { type: Boolean, default: true },
  voiceVerified: { type: Boolean, default: false },
  voiceScore: { type: Number, default: 0 },
  coins: { type: Number, default: 50 }, // 50 free welcome coins on first signup
  earnedCoins: { type: Number, default: 0 }, // Female earned coins (2 coins = ₹1)
  maleMsgCounter: { type: Number, default: 0 }, // Every 4 messages = 2 coins deducted
  femaleReplyCounter: { type: Number, default: 0 }, // Every 4 replies = 1 coin earned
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
  freeMode: { type: Boolean, default: false }, // Default false so exact coin economy works immediately (toggleable in Admin)
  adminUpiId: { type: String, default: '' },
  adminPayeeName: { type: String, default: 'Pankhi Official' },
  paymentNote: { type: String, default: 'Pankhi Coins Recharge' },
  whatsappNumber: { type: String, default: DEFAULT_WHATSAPP },
  systemSavedCoins: { type: Number, default: 0 }, // Platform savings from seats & messages
  pack50Rupees: { type: Number, default: 50 },
  pack50Coins: { type: Number, default: 100 },
  pack100Rupees: { type: Number, default: 100 },
  pack100Coins: { type: Number, default: 200 },
  pack500Rupees: { type: Number, default: 500 },
  pack500Coins: { type: Number, default: 1000 }
}, { timestamps: true });

const AppConfig = mongoose.model('AppConfig', configSchema);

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

  // 1. Direct or disguised 8+ digit sequences (Indian mobile numbers etc.)
  const digitsOnly = text.replace(/\D/g, '');
  if (digitsOnly.length >= 8) {
    return 'मोबाइल नंबर शेयर करना सख़्त मना है।';
  }

  // 2. Number words tricks (e.g., nine eight seven six...)
  const wordDigits = text.match(/\b(zero|one|two|three|four|five|six|seven|eight|nine|ek|do|teen|char|paanch|chhe|saat|aath|nau)\b/g);
  if (wordDigits && wordDigits.length >= 5) {
    return 'शब्दों में मोबाइल नंबर लिखना मना है।';
  }

  // 3. Instagram / Social IDs / @handles / links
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
    hostSeats: [null, null], // 2 Host Seats for verified females
    seats: Array(6).fill(null), // 6 Speaker Seats
    messages: []
  };
}

let roomsMap = {
  'pankhi-main-room': makeRoomObject('pankhi-main-room', 'Pankhi Main Dosti Room', null, 'Pankhi')
};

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
    packs: [
      { id: 'pack_50', rupees: cfg.pack50Rupees || 50, coins: cfg.pack50Coins || 100 },
      { id: 'pack_100', rupees: cfg.pack100Rupees || 100, coins: cfg.pack100Coins || 200 },
      { id: 'pack_500', rupees: cfg.pack500Rupees || 500, coins: cfg.pack500Coins || 1000 }
    ]
  });
});

// Signup / Login with Strict 1-Device-1-ID, Gender Lock & Auto Female Voice Verification
app.post('/api/auth/enter', async (req, res) => {
  try {
    const { phone, name, gender, language, deviceId, voiceVerified, voiceScore } = req.body;
    if (!phone || !name || !['male', 'female'].includes(gender)) {
      return res.status(400).json({ error: 'नाम, मोबाइल नंबर और जेंडर सही से डालें' });
    }

    const cfg = await getConfig();
    const cleanPhone = String(phone).trim();
    const cleanDevice = String(deviceId || '').trim();
    const waNum = cfg.whatsappNumber || DEFAULT_WHATSAPP;

    let user = await User.findOne({ phone: cleanPhone });

    if (user) {
      if (user.isBanned) {
        return res.status(403).json({
          blockedByDevice: true,
          error: 'आपकी ID सुरक्षा कारणों से सस्पेंड है। WhatsApp सपोर्ट पर संपर्क करें।',
          whatsappNumber: waNum
        });
      }

      // Gender cannot be switched once account is created
      if (user.gender !== gender) {
        return res.status(403).json({
          blockedByDevice: true,
          error: `यह नंबर पहले से ${user.gender === 'female' ? 'Female' : 'Male'} ID से रजिस्टर्ड है। जेंडर बदला नहीं जा सकता।`,
          whatsappNumber: waNum
        });
      }

      // Device check on existing account
      if (cleanDevice && user.deviceId && user.deviceId !== cleanDevice && !user.deviceApproved) {
        return res.status(403).json({
          blockedByDevice: true,
          error: 'यह ID किसी दूसरे मोबाइल से लॉक है। डिवाइस रीसेट या अप्रूवल के लिए WhatsApp पर संपर्क करें।',
          whatsappNumber: waNum
        });
      }

      user.name = String(name).trim();
      user.language = language || user.language;
      if (cleanDevice) user.deviceId = cleanDevice;
      if (gender === 'female' && voiceVerified) {
        user.voiceVerified = true;
        user.voiceScore = Number(voiceScore) || user.voiceScore;
      }
      user.isOnline = true;
      user.lastSeen = new Date();
      await user.save();
    } else {
      // New Signup: Enforce 1 Device = 1 ID strictly
      if (cleanDevice) {
        const existingOnDevice = await User.findOne({ deviceId: cleanDevice });
        if (existingOnDevice && !existingOnDevice.deviceApproved) {
          return res.status(403).json({
            blockedByDevice: true,
            error: 'इस मोबाइल में पहले से एक ID बनी हुई है। दूसरी ID बनाने के लिए Admin से डिवाइस रीसेट या अप्रूव करवाएं।',
            whatsappNumber: waNum
          });
        }
      }

      // Female accounts must pass Auto Voice Verification during signup
      if (gender === 'female' && !voiceVerified) {
        return res.status(400).json({
          voiceRequired: true,
          error: 'लड़की की ID बनाने के लिए पहले Auto Voice Test पूरा करना ज़रूरी है।'
        });
      }

      user = await User.create({
        phone: cleanPhone,
        name: String(name).trim(),
        gender,
        language: language || 'Hindi',
        deviceId: cleanDevice,
        deviceApproved: true,
        voiceVerified: gender === 'female' ? Boolean(voiceVerified) : true,
        voiceScore: Number(voiceScore) || 0,
        coins: 50, // 50 free coins on first signup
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
      user,
      freeMode: cfg.freeMode,
      whatsappNumber: waNum
    });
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

// Male Deposit / Recharge (Starts at ₹50, ₹1 = 2 Coins)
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
    if (!pack) {
      return res.status(400).json({ error: 'अमान्य रिचार्ज पैक' });
    }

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
      user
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
    if (!user || user.gender !== 'female') {
      return res.status(403).json({ error: 'UPI सेटिंग केवल Female Host के लिए है' });
    }
    user.upiId = String(upiId || '').trim();
    await user.save();
    res.json({ success: true, user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Female Withdrawal Request (Strictly blocked for Male users)
app.post('/api/female/withdraw', async (req, res) => {
  try {
    const { userId, coinsToWithdraw } = req.body;
    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    if (user.gender !== 'female') {
      return res.status(403).json({ error: 'लड़कों के लिए Withdrawal उपलब्ध नहीं है' });
    }
    if (!user.voiceVerified) {
      return res.status(403).json({ error: 'पहले Voice Verification पूरा होना ज़रूरी है' });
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

    const rupeesAmount = Number((reqCoins / 2).toFixed(2)); // ₹1 = 2 Coins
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

    res.json({ success: true, withdrawal: wd, user });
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

// Per-Minute Billing:
// 1) Each seated Male user loses 4 Coins/min -> goes to System Savings
// 2) Active Female Host earns 2 Coins/min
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
      // Remove male from seat if balance < 4 coins
      const r = roomsMap[roomId];
      if (r) {
        r.seats = r.seats.map((s) => (s && s.userId === String(userId) ? null : s));
        io.emit('rooms:list', getRoomsList());
        io.emit('room:state', r);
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

app.post('/api/billing/host-minute', async (req, res) => {
  try {
    const { userId, roomId } = req.body;
    const cfg = await getConfig();
    const female = await User.findById(userId);
    if (!female || female.gender !== 'female') {
      return res.status(400).json({ error: 'Invalid host user' });
    }

    const r = roomsMap[roomId];
    const isActuallyHosting = r && (r.hostSeats || []).some((h) => h && h.userId === String(userId));
    if (!isActuallyHosting || !female.voiceVerified) {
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
      me.following = (me.following
