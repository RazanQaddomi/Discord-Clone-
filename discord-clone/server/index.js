require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const mongoose = require('mongoose');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { User, Channel, Message } = require('./models');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST', 'PUT', 'DELETE'] }
});

const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'discord_clone_secret_key_2024';
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/discord_clone';

app.use(cors());
app.use(express.json());

// Auth middleware
const authMiddleware = async (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ message: 'No token provided' });
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = await User.findById(decoded.id).select('-password');
    if (!req.user) return res.status(401).json({ message: 'User not found' });
    next();
  } catch (err) {
    res.status(401).json({ message: 'Invalid token' });
  }
};

// ─── AUTH ROUTES ───────────────────────────────────────────────────────────
app.post('/api/auth/register', async (req, res) => {
  try {
    const { username, email, password } = req.body;
    if (!username || !email || !password)
      return res.status(400).json({ message: 'All fields required' });

    const exists = await User.findOne({ $or: [{ email }, { username }] });
    if (exists) return res.status(400).json({ message: 'Username or email already taken' });

    const hashed = await bcrypt.hash(password, 10);
    const user = await User.create({ username, email, password: hashed });

    // Auto-join all existing channels
    await Channel.updateMany({}, { $addToSet: { members: user._id } });

    const token = jwt.sign({ id: user._id }, JWT_SECRET, { expiresIn: '7d' });
    res.status(201).json({
      token,
      user: { _id: user._id, username: user.username, email: user.email, status: user.status }
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email });
    if (!user) return res.status(400).json({ message: 'Invalid credentials' });

    const match = await bcrypt.compare(password, user.password);
    if (!match) return res.status(400).json({ message: 'Invalid credentials' });

    await User.findByIdAndUpdate(user._id, { status: 'online' });
    const token = jwt.sign({ id: user._id }, JWT_SECRET, { expiresIn: '7d' });
    res.json({
      token,
      user: { _id: user._id, username: user.username, email: user.email, status: 'online' }
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

app.post('/api/auth/logout', authMiddleware, async (req, res) => {
  await User.findByIdAndUpdate(req.user._id, { status: 'offline' });
  res.json({ message: 'Logged out' });
});

app.get('/api/auth/me', authMiddleware, (req, res) => res.json(req.user));

// ─── CHANNEL ROUTES ────────────────────────────────────────────────────────
app.get('/api/channels', authMiddleware, async (req, res) => {
  try {
    const channels = await Channel.find().populate('createdBy', 'username');
    res.json(channels);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

app.post('/api/channels', authMiddleware, async (req, res) => {
  try {
    const { name, description, category } = req.body;
    if (!name) return res.status(400).json({ message: 'Channel name required' });

    const allUsers = await User.find().select('_id');
    const channel = await Channel.create({
      name: name.toLowerCase().replace(/\s+/g, '-'),
      description,
      category: category || 'TEXT CHANNELS',
      createdBy: req.user._id,
      members: allUsers.map(u => u._id)
    });
    const populated = await channel.populate('createdBy', 'username');
    io.emit('channel:new', populated);
    res.status(201).json(populated);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

app.delete('/api/channels/:id', authMiddleware, async (req, res) => {
  try {
    const channel = await Channel.findById(req.params.id);
    if (!channel) return res.status(404).json({ message: 'Channel not found' });
    await Message.deleteMany({ channel: req.params.id });
    await Channel.findByIdAndDelete(req.params.id);
    io.emit('channel:deleted', req.params.id);
    res.json({ message: 'Channel deleted' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ─── MESSAGE ROUTES ────────────────────────────────────────────────────────
app.get('/api/messages/:channelId', authMiddleware, async (req, res) => {
  try {
    const messages = await Message.find({ channel: req.params.channelId })
      .populate('author', 'username status')
      .sort({ createdAt: 1 })
      .limit(100);
    res.json(messages);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

app.delete('/api/messages/:id', authMiddleware, async (req, res) => {
  try {
    const msg = await Message.findById(req.params.id);
    if (!msg) return res.status(404).json({ message: 'Message not found' });
    if (msg.author.toString() !== req.user._id.toString())
      return res.status(403).json({ message: 'Not authorized' });
    await Message.findByIdAndDelete(req.params.id);
    io.to(msg.channel.toString()).emit('message:deleted', req.params.id);
    res.json({ message: 'Deleted' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ─── USERS ROUTE ───────────────────────────────────────────────────────────
app.get('/api/users', authMiddleware, async (req, res) => {
  try {
    const users = await User.find().select('-password').sort({ status: 1, username: 1 });
    res.json(users);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ─── SOCKET.IO ─────────────────────────────────────────────────────────────
const connectedUsers = new Map(); // socketId -> userId

io.use(async (socket, next) => {
  const token = socket.handshake.auth.token;
  if (!token) return next(new Error('Auth error'));
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    socket.userId = decoded.id;
    next();
  } catch {
    next(new Error('Auth error'));
  }
});

io.on('connection', async (socket) => {
  connectedUsers.set(socket.id, socket.userId);
  await User.findByIdAndUpdate(socket.userId, { status: 'online' });
  io.emit('user:status', { userId: socket.userId, status: 'online' });

  socket.on('channel:join', (channelId) => {
    socket.join(channelId);
  });

  socket.on('channel:leave', (channelId) => {
    socket.leave(channelId);
  });

  socket.on('message:send', async (data) => {
    try {
      const { content, channelId } = data;
      if (!content?.trim()) return;

      const message = await Message.create({
        content: content.trim(),
        author: socket.userId,
        channel: channelId
      });
      const populated = await message.populate('author', 'username status');
      io.to(channelId).emit('message:new', populated);
    } catch (err) {
      socket.emit('error', err.message);
    }
  });

  socket.on('typing:start', (channelId) => {
    socket.to(channelId).emit('typing:start', { userId: socket.userId });
  });

  socket.on('typing:stop', (channelId) => {
    socket.to(channelId).emit('typing:stop', { userId: socket.userId });
  });

  socket.on('disconnect', async () => {
    connectedUsers.delete(socket.id);
    const stillConnected = [...connectedUsers.values()].includes(socket.userId);
    if (!stillConnected) {
      await User.findByIdAndUpdate(socket.userId, { status: 'offline' });
      io.emit('user:status', { userId: socket.userId, status: 'offline' });
    }
  });
});

// ─── DB + SERVER START ─────────────────────────────────────────────────────
const seedDefaultChannels = async () => {
  const count = await Channel.countDocuments();
  if (count === 0) {
    await Channel.insertMany([
      { name: 'general', description: 'General discussion for everyone', category: 'TEXT CHANNELS' },
      { name: 'announcements', description: 'Important server announcements', category: 'TEXT CHANNELS' },
      { name: 'random', description: 'Random stuff and fun', category: 'TEXT CHANNELS' },
      { name: 'gaming', description: 'Talk about games', category: 'GAMING' },
      { name: 'music', description: 'Share and discuss music', category: 'GAMING' },
    ]);
    console.log('✅ Default channels seeded');
  }
};

mongoose.connect(MONGO_URI)
  .then(async () => {
    console.log('✅ MongoDB connected');
    await seedDefaultChannels();
    server.listen(PORT, () => console.log(`✅ Server running on port ${PORT}`));
  })
  .catch(err => {
    console.error('❌ MongoDB connection failed:', err.message);
    console.log('⚠️  Starting server without DB (demo mode)...');
    server.listen(PORT, () => console.log(`⚠️  Server running on port ${PORT} (no DB)`));
  });
