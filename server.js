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
const ADMIN_CONTACT = process.env.ADMIN_CONTACT || '';

if (!MONGO_URI) {
  console.error('❌ MONGO_URI missing in environment variables');
} else {
  mongoose.connect(MONGO_URI)
    .then(() => console.log('✅ Pankhi MongoDB Connected'))
    .catch((err) => console.error('❌ MongoDB Error:', err.message));
}

const userSchema = new mongoose.Schema({
  phone: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  gender: { type: String, enum: ['male', 'female'], required: true },
  language: { type: String, default: 'Hindi' },
  deviceId: { type: String, default: '' },
  deviceApproved: { type: Boolean, default: true },
  coins: { type: Number, default: 0 },
  earnings: { type: Number, default: 0 },
  upiId: { type: String, default: '' },
  following: [{ type: String }],
  isOnline: { type: Boolean, default: true },
  lastSeen: { type: Date, default: Date.now }
}, { timestamps: true });

const User = mongoose.model('User', userSchema);

const dmSchema = new mongoose.Schema({
  pairKey: { type: String, required: true, index: true },
  senderId: { type: String, required: true },
  senderName: { type: String, required: true },
  receiverId: { type: String, required: true },
  text: { type: String, required: true },
  time: { type: String, required: true }
}, { timestamps: true });

const DirectMessage = mongoose.model('DirectMessage', dmSchema);

const configSchema = new mongoose.Schema({
  key: { type: String, default: 'main', unique: true },
  freeMode: { type: Boolean, default: true },
  adminUpiId: { type: String, default: '' },
  adminPayeeName: { type: String, default: 'Pankhi' },
  paymentNote: { type: String, default: 'Coins Recharge' },
  adminContact: { type: String, default: '' },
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
      adminContact: ADMIN_CONTACT,
      pack100Rupees: 100,
      pack100Coins: 250,
      pack500Rupees: 500,
      pack500Coins: 750
    };
  }
  let cfg = await AppConfig.findOne({ key: 'main' });
  if (!cfg) {
    cfg = await AppConfig.create({ key: 'main', adminContact: ADMIN_CONTACT });
  }
  return cfg;
}

function makeRoomObject(roomId, title, creatorId, creatorName) {
  return {
    roomId,
    title,
    createdBy: creatorId || null,
    createdByName: creatorName || 'Pankhi',
    hostSeats: [null, null],
    seats: Array(6).fill(null),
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

function rupeesToCoinsToDeduct(rupees = 2) {
  return Math.max(1, Math.round(rupees * 2.5));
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
    adminContact: cfg.adminContact || ADMIN_CONTACT,
    packs: [
      { id: 'pack_100', rupees: cfg.pack100Rupees, coins: cfg.pack100Coins },
      { id: 'pack_500', rupees: cfg.pack500Rupees, coins: cfg.pack500Coins }
    ]
  });
});

app.post('/api/admin/dashboard', async (req, res) => {
  try {
    const { pin } = req.body;
    if (String(pin || '').trim() !== String(ADMIN_PIN)) {
      return res.status(401).json({ error: 'गलत Admin PIN' });
    }
    const cfg = await getConfig();
    const users = await User.find({}).sort({ createdAt: -1 }).limit(100);
    res.json({ success: true, config: cfg, users });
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

// Admin: Reset device lock or approve a user's device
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
      await user.save();
    } else if (action === 'approve') {
      user.deviceApproved = true;
      await user.save();
    }

    res.json({ success: true, user });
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
      adminContact,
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
        adminContact: String(adminContact || '').trim(),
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

// Strict One-Device-One-ID check (unless admin approved or reset)
app.post('/api/auth/enter', async (req, res) => {
  try {
    const { phone, name, gender, language, deviceId } = req.body;
    if (!phone || !name || !['male', 'female'].includes(gender)) {
      return res.status(400).json({ error: 'नाम, नंबर और जेंडर सही से डालें' });
    }

    const cfg = await getConfig();
    const cleanPhone = String(phone).trim();
    const cleanDevice = String(deviceId || '').trim();

    let user = await User.findOne({ phone: cleanPhone });

    if (user) {
      // Existing phone logging back in
      if (cleanDevice && user.deviceId && user.deviceId !== cleanDevice && !user.deviceApproved) {
        return res.status(403).json({
          blockedByDevice: true,
          error: 'यह ID किसी दूसरे डिवाइस से जुड़ी है। नई डिवाइस या बदलाव के लिए Admin से संपर्क करें।',
          adminContact: cfg.adminContact || ADMIN_CONTACT
        });
      }
      user.name = String(name).trim();
      user.gender = gender;
      user.language = language || user.language;
      if (cleanDevice) user.deviceId = cleanDevice;
      user.isOnline = true;
      user.lastSeen = new Date();
      await user.save();
    } else {
      // Trying to create a NEW ID: block if this device already owns another ID and isn't approved
      if (cleanDevice) {
        const existingOnDevice = await User.findOne({ deviceId: cleanDevice });
        if (existingOnDevice && !existingOnDevice.deviceApproved) {
          return res.status(403).json({
            blockedByDevice: true,
            error: 'इस मोबाइल में पहले से एक ID बनी है। दूसरी ID बनाने के लिए Admin से कांटेक्ट करें / Approval लें।',
            existingUserId: existingOnDevice._id,
            existingName: existingOnDevice.name,
            adminContact: cfg.adminContact || ADMIN_CONTACT
          });
        }
      }

      user = await User.create({
        phone: cleanPhone,
        name: String(name).trim(),
        gender,
        language: language || 'Hindi',
        deviceId: cleanDevice,
        deviceApproved: true,
        coins: gender === 'male' ? 25 : 0,
        earnings: 0,
        following: [],
        isOnline: true,
        lastSeen: new Date()
      });
    }

    io.emit('presence:updated');
    res.json({ success: true, user, freeMode: cfg.freeMode });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/presence/ping', async (req, res) => {
  try {
    const { userId } = req.body;
    if (!userId) return res.json({ success: false });
    await User.findByIdAndUpdate(userId, { isOnline: true, lastSeen: new Date() });
    res.json({ success: true });
  } catch (_) {
    res.json({ success: false });
  }
});

app.post('/api/follow/toggle', async (req, res) => {
  try {
    const { userId, targetUserId } = req.body;
    if (!userId || !targetUserId || String(userId) === String(targetUserId)) {
      return res.status(400).json({ error: 'Invalid follow target' });
    }
    const me = await User.findById(userId);
    const target = await User.findById(targetUserId);
    if (!me || !target) return res.status(404).json({ error: 'User not found' });

    const targetIdStr = String(targetUserId);
    const exists = (me.following || []).includes(targetIdStr);
    if (exists) {
      me.following = me.following.filter((id) => id !== targetIdStr);
    } else {
      me.following = [...(me.following || []), targetIdStr];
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

app.get('/api/social/people', async (req, res) => {
  try {
    await pruneStaleOnlineUsers();
    const { userId } = req.query;
    const me = userId ? await User.findById(userId) : null;
    const followingIds = me ? (me.following || []).map(String) : [];
    const activeCutoff = new Date(Date.now() - 35000);

    const onlinePeople = await User.find({
      isOnline: true,
      lastSeen: { $gte: activeCutoff },
      ...(userId ? { _id: { $ne: userId } } : {})
    }).select('name gender language isOnline earnings');

    const followedPeople = followingIds.length
      ? await User.find({ _id: { $in: followingIds } }).select('name gender language isOnline lastSeen earnings')
      : [];

    const normalizedFollowed = followedPeople.map((p) => ({
      _id: p._id,
      name: p.name,
      gender: p.gender,
      language: p.language,
      earnings: p.earnings,
      isOnline: Boolean(p.isOnline && p.lastSeen && new Date(p.lastSeen) >= activeCutoff)
    }));

    res.json({
      success: true,
      followingIds,
      onlinePeople,
      followedPeople: normalizedFollowed
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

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

app.post('/api/dm/send', async (req, res) => {
  try {
    const { senderId, senderName, receiverId, text } = req.body;
    if (!senderId || !receiverId || !text || !String(text).trim()) {
      return res.status(400).json({ error: 'Message required' });
    }
    const pairKey = getPairKey(senderId, receiverId);
    const msg = await DirectMessage.create({
      pairKey,
      senderId: String(senderId),
      senderName: String(senderName || 'User'),
      receiverId: String(receiverId),
      text: String(text).trim().slice(0, 300),
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    });
    io.emit('dm:message', msg);
    res.json({ success: true, message: msg });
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
  socket.data.userId = null;

  socket.emit('rooms:list', getRoomsList());
  socket.emit('room:state', roomsMap['pankhi-main-room']);

  socket.on('user:online', async ({ userId }) => {
    if (!userId) return;
    socket.data.userId = String(userId);
    try {
      await User.findByIdAndUpdate(userId, { isOnline: true, lastSeen: new Date() });
      io.emit('presence:updated');
    } catch (_) {}
  });

  socket.on('room:create', ({ userId, name, title }) => {
    const cleanTitle = String(title || '').trim().slice(0, 40) || `${name || 'Host'} का Room`;
    const newId = 'room_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 5);
    const newRoom = makeRoomObject(newId, cleanTitle, userId, name);
    if (userId) {
      newRoom.hostSeats[0] = {
        userId: String(userId),
        name: name || 'Host',
        language: 'Hindi',
        micOn: true
      };
    }
    roomsMap[newId] = newRoom;
    io.emit('rooms:list', getRoomsList());
    socket.emit('room:switched', newRoom);
    io.emit('room:state', newRoom);
  });

  socket.on('room:select', ({ roomId }) => {
    const target = roomsMap[roomId] || roomsMap['pankhi-main-room'];
    socket.emit('room:state', target);
  });

  socket.on('room:become_host', ({ roomId, hostSeatIndex, userId, name, language }) => {
    const r = roomsMap[roomId] || roomsMap['pankhi-main-room'];
    const idx = hostSeatIndex === 1 ? 1 : 0;
    r.hostSeats = r.hostSeats.map((h) => (h && h.userId === String(userId) ? null : h));
    r.hostSeats[idx] = {
      userId: String(userId),
      name,
      language: language || 'Hindi',
      micOn: true
    };
    io.emit('rooms:list', getRoomsList());
    io.emit('room:state', r);
  });

  socket.on('room:leave_host', ({ roomId, userId }) => {
    const r = roomsMap[roomId] || roomsMap['pankhi-main-room'];
    r.hostSeats = r.hostSeats.map((h) => (h && h.userId === String(userId) ? null : h));
    io.emit('rooms:list', getRoomsList());
    io.emit('room:state', r);
  });

  socket.on('room:take_seat', ({ roomId, seatIndex, user }) => {
    const r = roomsMap[roomId] || roomsMap['pankhi-main-room'];
    if (seatIndex < 0 || seatIndex > 5 || !user) return;
    r.seats = r.seats.map((s) => (s && s.userId === String(user.userId) ? null : s));
    r.seats[seatIndex] = {
      userId: String(user.userId),
      name: user.name,
      gender: user.gender,
      micOn: true
    };
    io.emit('rooms:list', getRoomsList());
    io.emit('room:state', r);
  });

  socket.on('room:leave_seat', ({ roomId, userId }) => {
    const r = roomsMap[roomId] || roomsMap['pankhi-main-room'];
    r.seats = r.seats.map((s) => (s && s.userId === String(userId) ? null : s));
    io.emit('rooms:list', getRoomsList());
    io.emit('room:state', r);
  });

  socket.on('room:toggle_mic', ({ roomId, userId, micOn }) => {
    const r = roomsMap[roomId] || roomsMap['pankhi-main-room'];
    r.hostSeats = r.hostSeats.map((h) =>
      h && h.userId === String(userId) ? { ...h, micOn: Boolean(micOn) } : h
    );
    r.seats = r.seats.map((s) =>
      s && s.userId === String(userId) ? { ...s, micOn: Boolean(micOn) } : s
    );
    io.emit('room:state', r);
  });

  socket.on('room:reaction', ({ roomId, emoji, fromName }) => {
    const r = roomsMap[roomId] || roomsMap['pankhi-main-room'];
    io.emit('room:reaction', { roomId: r.roomId, emoji, fromName, at: Date.now() });
  });

  socket.on('room:chat', ({ roomId, senderName, gender, text }) => {
    const r = roomsMap[roomId] || roomsMap['pankhi-main-room'];
    if (!text || !text.trim()) return;
    const msg = {
      id: Date.now().toString() + '_' + Math.random().toString(36).slice(2, 6),
      roomId: r.roomId,
      senderName,
      gender,
      text: text.trim().slice(0, 200),
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
    r.messages = [...(r.messages || []).slice(-39), msg];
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

  socket.on('disconnect', async () => {
    const uid = socket.data.userId;
    socket.broadcast.emit('webrtc:peer_left', { socketId: socket.id });
    if (uid) {
      try {
        await User.findByIdAndUpdate(uid, { isOnline: false, lastSeen: new Date() });
        Object.values(roomsMap).forEach((r) => {
          r.hostSeats = r.hostSeats.map((h) => (h && h.userId === uid ? null : h));
          r.seats = r.seats.map((s) => (s && s.userId === uid ? null : s));
        });
        io.emit('rooms:list', getRoomsList());
        io.emit('room:state', roomsMap['pankhi-main-room']);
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
