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

// Keep true for initial free launch; set to false later to activate ₹2/min deduction & ₹1/min earning
const FREE_MODE_ENABLED = true;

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
  coins: { type: Number, default: 0 },
  earnings: { type: Number, default: 0 },
  upiId: { type: String, default: '' },
  isOnline: { type: Boolean, default: true }
}, { timestamps: true });

const User = mongoose.model('User', userSchema);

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

app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    app: 'Pankhi',
    freeMode: FREE_MODE_ENABLED,
    dbConnected: mongoose.connection.readyState === 1
  });
});

app.post('/api/auth/enter', async (req, res) => {
  try {
    const { phone, name, gender, language } = req.body;
    if (!phone || !name || !['male', 'female'].includes(gender)) {
      return res.status(400).json({ error: 'नाम, नंबर और जेंडर सही से डालें' });
    }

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

    res.json({ success: true, user, freeMode: FREE_MODE_ENABLED });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/wallet/recharge', async (req, res) => {
  try {
    const { userId, packId, utrRef } = req.body;
    const packMap = {
      pack_100: { rupees: 100, coins: 250 },
      pack_500: { rupees: 500, coins: 750 }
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
      utrRef: utrRef || 'UPI_READY_FOR_LATER',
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
    const male = await User.findById(maleUserId);
    const female = await User.findById(femaleUserId);

    if (!male || !female) {
      return res.status(404).json({ error: 'Male or Female user not found' });
    }

    if (FREE_MODE_ENABLED) {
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

  // WebRTC Audio Signaling (Room + 1-on-1 Call)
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
  console.log(`🚀 Pankhi server running on port ${PORT} | FREE_MODE=${FREE_MODE_ENABLED}`);
});
