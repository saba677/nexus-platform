const express = require('express');
const cors = require('cors');
const http = require('http');
const socketIO = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = socketIO(server, { cors: { origin: "*" } });

app.use(cors());
app.use(express.json());

app.get('/', (req, res) => res.send('Server is working!'));

const users = [];
const meetings = [];

// Register
app.post('/api/auth/register', (req, res) => {
  const { name, email, password, role } = req.body;
  const exists = users.find(u => u.email === email);
  if (exists) return res.status(400).json({ error: 'Email exists' });
  const user = { id: users.length + 1, name, email, password, role };
  users.push(user);
  const token = 'token-' + Date.now();
  res.json({ success: true, token, user: { id: user.id, name, email, role } });
});

// Login
app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;
  const user = users.find(u => u.email === email && u.password === password);
  if (!user) return res.status(401).json({ error: 'Invalid credentials' });
  const token = 'token-' + Date.now();
  res.json({ success: true, token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
});

app.get('/api/auth/profile', (req, res) => res.json({ name: 'Test', email: 'test@test.com', role: 'entrepreneur' }));

app.get('/api/users', (req, res) => {
  const userId = parseInt(req.headers.userid);
  res.json(users.filter(u => u.id !== userId));
});

app.post('/api/meetings/schedule', (req, res) => {
  const { title, description, participant, startTime, endTime } = req.body;
  const meeting = { id: meetings.length + 1, title, description, organizer: 1, participant: parseInt(participant), startTime, endTime, status: 'pending', meetingLink: '/meeting/' + Date.now() };
  meetings.push(meeting);
  const participantUser = users.find(u => u.id === meeting.participant);
  meeting.participant = { id: meeting.participant, name: participantUser?.name || 'Unknown' };
  res.json(meeting);
});

app.get('/api/meetings/my-meetings', (req, res) => {
  const userId = parseInt(req.headers.userid);
  res.json(meetings.filter(m => m.organizer === userId || m.participant?.id === userId));
});

app.put('/api/meetings/:id/status', (req, res) => {
  const meeting = meetings.find(m => m.id == req.params.id);
  if (meeting) meeting.status = req.body.status;
  res.json(meeting);
});

// WebRTC Signaling
io.on('connection', (socket) => {
  console.log('User connected:', socket.id);
  socket.on('join-room', (roomId, userId) => {
    socket.join(roomId);
    socket.to(roomId).emit('user-connected', userId);
  });
  socket.on('offer', (roomId, offer) => socket.to(roomId).emit('offer', offer));
  socket.on('answer', (roomId, answer) => socket.to(roomId).emit('answer', answer));
  socket.on('ice-candidate', (roomId, candidate) => socket.to(roomId).emit('ice-candidate', candidate));
});

server.listen(5000, () => console.log('✅ Server on port 5000'));