const dns = require('node:dns');
dns.setServers(['8.8.8.8', '8.8.4.4']);
require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const app = express();
app.use(cors());
app.use(express.json());

// ---------- Models ----------
const User = mongoose.model('User', new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true },
  password: { type: String, required: true },
  role: { type: String, default: 'student' },
}));

const Event = mongoose.model('Event', new mongoose.Schema({
  title: { type: String, required: true },
  date: { type: Date, required: true },
  venue: { type: String, required: true },
  capacity: { type: Number, required: true, min: 1 },
  attendees: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
}));

// ---------- Middleware ----------
const auth = (req, res, next) => {
  try {
    const token = req.headers.authorization.split(' ')[1];
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ message: 'Please log in again' });
  }
};
const admin = (req, res, next) =>
  req.user.role === 'admin' ? next() : res.status(403).json({ message: 'Admins only' });

const session = (user) => ({
  token: jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '1d' }),
  user: { id: user._id, name: user.name, role: user.role },
});

// ---------- Auth ----------
app.post('/api/auth/register', async (req, res) => {
  const { name, password } = req.body;
  const email = String(req.body.email || '').toLowerCase();
  if (!name || !email || !password || password.length < 6)
    return res.status(400).json({ message: 'Fill all fields (password: 6+ characters)' });
  if (await User.findOne({ email }))
    return res.status(400).json({ message: 'Email already registered' });
  const user = await User.create({
    name, email,
    password: await bcrypt.hash(password, 10),
    role: email === process.env.ADMIN_EMAIL?.toLowerCase() ? 'admin' : 'student',
  });
  res.status(201).json(session(user));
});

app.post('/api/auth/login', async (req, res) => {
  const user = await User.findOne({ email: String(req.body.email || '').toLowerCase() });
  if (!user || !(await bcrypt.compare(String(req.body.password || ''), user.password)))
    return res.status(400).json({ message: 'Wrong email or password' });
  res.json(session(user));
});

// ---------- Events ----------
app.get('/api/events', async (req, res) => {
  res.json(await Event.find().sort('date'));
});

app.post('/api/events', auth, admin, async (req, res) => {
  const { title, date, venue, capacity } = req.body;
  res.status(201).json(await Event.create({ title, date, venue, capacity }));
});

app.delete('/api/events/:id', auth, admin, async (req, res) => {
  await Event.findByIdAndDelete(req.params.id);
  res.json({ message: 'Deleted' });
});

// ---------- Registration ----------
app.post('/api/events/:id/register', auth, async (req, res) => {
  // one atomic update: blocks duplicates and overbooking
  const result = await Event.updateOne(
    {
      _id: req.params.id,
      attendees: { $ne: req.user.id },
      $expr: { $lt: [{ $size: '$attendees' }, '$capacity'] },
    },
    { $push: { attendees: req.user.id } }
  );
  if (!result.modifiedCount)
    return res.status(400).json({ message: 'Event is full or you are already registered' });
  res.json({ message: 'Registered' });
});

app.delete('/api/events/:id/register', auth, async (req, res) => {
  await Event.updateOne({ _id: req.params.id }, { $pull: { attendees: req.user.id } });
  res.json({ message: 'Cancelled' });
});

app.use((err, req, res, next) => res.status(400).json({ message: err.message }));

mongoose.connect(process.env.MONGO_URI)
  .then(() => app.listen(5000, () => console.log('Server on 5000')))
  .catch(console.error);
