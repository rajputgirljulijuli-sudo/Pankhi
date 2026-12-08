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
const ADMIN_PIN = process.env.ADMIN_PIN || '1234';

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
  coins: { type: Number, default: 0 },
  earnings: { type: Number, default: 0 },
  upiId: { type: String, default: '' },
  isOnline: { type: Boolean, default: true }
}, { timestamps: true });

const User = mongoose.model('User', userSchema);

// App Config Schema (Admin Payment Details + Free Mode Switch)
const configSchema = new mongoose.Schema({
  key: { type: String, default: 'main', unique: true },
  freeMode: { type: Boolean, default: true },
  adminUpiId: { type: String, default: '' },
  adminPayeeName: { type: String, default: 'Pankhi' },
  paymentNote: { type: String, default: 'Coins Recharge' },
  pack100Rupees: { type: Number, default: 100 },
  pack100Coins: { type: Number, default: 250 },
  pack500Rupees: { type: Number, default: 500 },
  pack500Coins: { type: Number, default: 750 }
}, { timestamps: true });

const AppConfig = mongoose.model('AppConfig', configSchema);

async function getConfig() {
  if (mongoose.connection.readyState !== 1) {
    return {
      freeMode: true,
      adminUpiId: '',
      adminPayeeName: 'Pankhi',
      paymentNote: 'Coins Recharge',
      pack100Rupees: 100,
      pack100Coins: 250,
      pack500Rupees: 500,
      pack500Coins: 750
    };
  }
  let cfg = await AppConfig.findOne({ key: 'main' });
  if (!cfg) {
    cfg = await AppConfig.create({ key: 'main' });
  }
  return cfg;
}

let roomState = {
  roomId: 'pankhi-main-room',
  title: 'Pankhi Masti & Dosti Room',
  host: null,
  seats: Array(6).fill(null),
  messages: [],
  lastReaction: null
};

function rupeesToCoinsToDeduct(rupees = 2) {
  return Math.max(1, Math.round(rupees * 2.5));
}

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
    packs: [
      { id: 'pack_100', rupees: cfg.pack100Rupees, coins: cfg.pack100Coins },
      { id: 'pack_500', rupees: cfg.pack500Rupees, coins: cfg.pack500Coins }
    ]
  });
});

// Admin Login & Dashboard Data
app.post('/api/admin/dashboard', async (req, res) => {
  try {
    const { pin } = req.body;
    if (String(pin || '').trim() !== String(ADMIN_PIN)) {
      return res.status(401).json({ error: 'गलत Admin PIN' });
    }
    const cfg = await getConfig();
    const users = await User.find({}).sort({ createdAt: -1 }).limit(50);
    res.json({
      success: true,
      config: cfg,
      users
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Admin Save Payment Details & Free/Charge Mode
app.post('/api/admin/settings', async (req, res) => {
  try {
    const {
      pin,
      freeMode,
      adminUpiId,
      adminPayeeName,
      paymentNote,
      pack100Rupees,
      pack100Coins,
      pack500Rupees,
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
        adminPayeeName: String(adminPayeeName || 'Pankhi').trim(),
        paymentNote: String(paymentNote || 'Coins Recharge').trim(),
        pack100Rupees: Number(pack100Rupees) || 100,
        pack100Coins: Number(pack100Coins) || 250,
        pack500Rupees: Number(pack500Rupees) || 500,
        pack500Coins: Number(pack500Coins) || 750
      },
      { new: true, upsert: true }
    );

    io.emit('config:updated', updated);
    res.json({ success: true, config: updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/auth/enter', async (req, res) => {
  try {
    const { phone, name, gender, language } = req.body;
    if (!phone || !name || !['male', 'female'].includes(gender)) {
      return res.status(400).json({ error: 'नाम, नंबर और जेंडर सही से डालें' });
    }

    const cfg = await getConfig();
    const cleanPhone = String(phone).trim();
    let user = await User.findOne({ phone: cleanPhone });

    if (!user) {
      user = await User.create({
        phone: cleanPhone,
        name: String(name).trim(),
        gender,
        language: language || 'Hindi',
        coins: gender === 'male' ? 25 : 0,
        earnings: 0,
        isOnline: true
      });
    } else {
      user.name = String(name).trim();
      user.gender = gender;
      user.language = language || user.language;
      user.isOnline = true;
      await user.save();
    }

    if (user.gender === 'female' && !roomState.host) {
      roomState.host = {
        userId: user._id.toString(),
        name: user.name,
        language: user.language,
        micOn: true
      };
      io.emit('room:state', roomState);
    }

    res.json({ success: true, user, freeMode: cfg.freeMode });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/wallet/recharge', async (req, res) => {
  try {
    const { userId, packId, utrRef } = req.body;
    const cfg = await getConfig();
    const packMap = {
      pack_100: { rupees: cfg.pack100Rupees, coins: cfg.pack100Coins },
      pack_500: { rupees: cfg.pack500Rupees, coins: cfg.pack500Coins }
    };
    const pack = packMap[packId];
    if (!pack) {
      return res.status(400).json({ error: 'Invalid pack selected' });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    if (user.gender !== 'male') {
      return res.json({ success: true, freeForFemale: true, user });
    }

    user.coins += pack.coins;
    await user.save();

    res.json({
      success: true,
      addedCoins: pack.coins,
      rupees: pack.rupees,
      utrRef: utrRef || 'ADMIN_UPI_FLOW',
      user
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/hosts', async (req, res) => {
  try {
    const hosts = await User.find({ gender: 'female', isOnline: true })
      .select('name language earnings isOnline');
    res.json({ success: true, hosts });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/host/upi', async (req, res) => {
  try {
    const { userId, upiId } = req.body;
    const user = await User.findByIdAndUpdate(
      userId,
      { upiId: String(upiId || '').trim() },
      { new: true }
    );
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json({ success: true, user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/billing/minute', async (req, res) => {
  try {
    const { maleUserId, femaleUserId, mode } = req.body;
    const cfg = await getConfig();
    const male = await User.findById(maleUserId);
    const female = await User.findById(femaleUserId);

    if (!male || !female) {
      return res.status(404).json({ error: 'Male or Female user not found' });
    }

    if (cfg.freeMode) {
      return res.json({
        success: true,
        freeMode: true,
        mode: mode || 'room',
        deductedCoins: 0,
        maleCoins: male.coins,
        femaleEarnedRupees: 0,
        femaleTotalEarnings: female.earnings
      });
    }

    if (male.gender !== 'male' || female.gender !== 'female') {
      return res.status(400).json({ error: 'Invalid role billing' });
    }

    const coinCost = rupeesToCoinsToDeduct(2);
    if (male.coins < coinCost) {
      return res.json({
        success: false,
        reason: 'LOW_COINS',
        coins: male.coins,
        requiredCoins: coinCost
      });
    }

    male.coins -= coinCost;
    female.earnings = Number((female.earnings + 1).toFixed(2));

    await male.save();
    await female.save();

    res.json({
      success: true,
      freeMode: false,
      mode: mode || 'room',
      deductedCoins: coinCost,
      maleCoins: male.coins,
      femaleEarnedRupees: 1,
      femaleTotalEarnings: female.earnings
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

io.on('connection', (socket) => {
  socket.emit('room:state', roomState);

  socket.on('room:become_host', ({ userId, name, language, title }) => {
    roomState.host = {
      userId,
      name,
      language: language || 'Hindi',
      micOn: true
    };
    if (title && title.trim()) {
      roomState.title = title.trim().slice(0, 45);
    }
    io.emit('room:state', roomState);
  });

  socket.on('room:take_seat', ({ seatIndex, user }) => {
    if (seatIndex < 0 || seatIndex > 5 || !user) return;
    roomState.seats = roomState.seats.map((s) =>
      s && s.userId === user.userId ? null : s
    );
    roomState.seats[seatIndex] = {
      userId: user.userId,
      name: user.name,
      gender: user.gender,
      micOn: true
    };
    io.emit('room:state', roomState);
  });

  socket.on('room:leave_seat', ({ userId }) => {
    roomState.seats = roomState.seats.map((s) =>
      s && s.userId === userId ? null : s
    );
    io.emit('room:state', roomState);
  });

  socket.on('room:toggle_mic', ({ userId, micOn }) => {
    if (roomState.host && roomState.host.userId === userId) {
      roomState.host.micOn = Boolean(micOn);
    }
    roomState.seats = roomState.seats.map((s) =>
      s && s.userId === userId ? { ...s, micOn: Boolean(micOn) } : s
    );
    io.emit('room:state', roomState);
  });

  socket.on('room:reaction', ({ emoji, fromName }) => {
    roomState.lastReaction = { emoji, fromName, at: Date.now() };
    io.emit('room:reaction', roomState.lastReaction);
  });

  socket.on('room:chat', ({ senderName, gender, text }) => {
    if (!text || !text.trim()) return;
    const msg = {
      id: Date.now().toString() + '_' + Math.random().toString(36).slice(2, 6),
      senderName,
      gender,
      text: text.trim().slice(0, 200),
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
    roomState.messages = [...roomState.messages.slice(-39), msg];
    io.emit('room:chat', msg);
  });

  socket.on('webrtc:join_audio', ({ channel, userId, name }) => {
    socket.join(channel);
    socket.to(channel).emit('webrtc:peer_joined', { socketId: socket.id, userId, name });
  });

  socket.on('webrtc:leave_audio', ({ channel }) => {
    socket.leave(channel);
    socket.to(channel).emit('webrtc:peer_left', { socketId: socket.id });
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

  socket.on('disconnect', () => {
    socket.broadcast.emit('webrtc:peer_left', { socketId: socket.id });
  });
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

server.listen(PORT, () => {
  console.log(`🚀 Pankhi server running on port ${PORT}`);
});
