const express = require('express');
const cookieParser = require('cookie-parser');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'super-secret-key-123456';

// Database setup
const DB_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DB_DIR, 'db.json');

// Ensure DB directory and file exist
if (!fs.existsSync(DB_DIR)) {
  fs.mkdirSync(DB_DIR, { recursive: true });
}

function initDB() {
  if (!fs.existsSync(DB_FILE)) {
    const defaultData = {
      users: [],
      invoices: []
    };
    fs.writeFileSync(DB_FILE, JSON.stringify(defaultData, null, 2), 'utf8');
  }
  
  // Seed admin user if no users exist
  const data = readDB();
  if (data.users.length === 0) {
    const adminPasswordHash = bcrypt.hashSync('adminpassword', 10);
    data.users.push({
      id: 'admin-uuid-1',
      username: 'admin',
      passwordHash: adminPasswordHash,
      role: 'admin',
      createdAt: new Date().toISOString()
    });
    writeDB(data);
    console.log('Seeded default admin user (username: admin, password: adminpassword)');
  }
}

function readDB() {
  try {
    const content = fs.readFileSync(DB_FILE, 'utf8');
    return JSON.parse(content);
  } catch (err) {
    console.error('Error reading database file:', err);
    return { users: [], invoices: [] };
  }
}

function writeDB(data) {
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf8');
  } catch (err) {
    console.error('Error writing to database file:', err);
  }
}

// Initialize database
initDB();

// Middleware
app.use(express.json());
app.use(cookieParser());

// Disable caching for SPA to ensure clients get the latest version
app.use((req, res, next) => {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  next();
});

app.use(express.static(path.join(__dirname, 'public')));

// Authentication Middleware
function authenticateToken(req, res, next) {
  const token = req.cookies.token;
  if (!token) {
    return res.status(401).json({ message: 'Akses ditolak. Silakan login terlebih dahulu.' });
  }

  jwt.verify(token, JWT_SECRET, (err, decoded) => {
    if (err) {
      res.clearCookie('token');
      return res.status(403).json({ message: 'Sesi kedaluwarsa atau tidak valid.' });
    }
    req.user = decoded;
    next();
  });
}

// Admin-Only Middleware
function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Akses khusus Admin.' });
  }
  next();
}

// API Routes

// Login
app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ message: 'Username dan Password harus diisi.' });
  }

  const db = readDB();
  const user = db.users.find(u => u.username.toLowerCase() === username.toLowerCase());

  if (!user || !bcrypt.compareSync(password, user.passwordHash)) {
    return res.status(400).json({ message: 'Username atau Password salah.' });
  }

  const token = jwt.sign(
    { userId: user.id, username: user.username, role: user.role },
    JWT_SECRET,
    { expiresIn: '24h' }
  );

  res.cookie('token', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 24 * 60 * 60 * 1000 // 24 jam
  });

  res.json({
    message: 'Login berhasil.',
    user: { username: user.username, role: user.role }
  });
});

// Logout
app.post('/api/auth/logout', (req, res) => {
  res.clearCookie('token');
  res.json({ message: 'Logout berhasil.' });
});

// Get Current User (check status)
app.get('/api/auth/me', (req, res) => {
  const token = req.cookies.token;
  if (!token) {
    return res.status(401).json({ loggedIn: false });
  }

  jwt.verify(token, JWT_SECRET, (err, decoded) => {
    if (err) {
      res.clearCookie('token');
      return res.status(401).json({ loggedIn: false });
    }
    res.json({
      loggedIn: true,
      user: { username: decoded.username, role: decoded.role }
    });
  });
});

// Get Invoices (History)
app.get('/api/invoices', authenticateToken, (req, res) => {
  const db = readDB();
  // Return invoices sorted by date/time (newest first)
  const sortedInvoices = [...db.invoices].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  res.json(sortedInvoices);
});

// Save Invoice
app.post('/api/invoices', authenticateToken, (req, res) => {
  const invoiceData = req.body;
  
  // Basic validation
  if (invoiceData.docType === 'tukar_faktur') {
    if (!invoiceData.outlet || !invoiceData.date) {
      return res.status(400).json({ message: 'Outlet dan Tanggal harus diisi.' });
    }
  } else if (invoiceData.docType === 'surat_jalan') {
    if (!invoiceData.noPembayaran || !invoiceData.date) {
      return res.status(400).json({ message: 'No. Pembayaran dan Tanggal harus diisi.' });
    }
  } else {
    if (!invoiceData.poNo || !invoiceData.date || !invoiceData.to) {
      return res.status(400).json({ message: 'Nomor PO, Tanggal, dan Penerima harus diisi.' });
    }
  }

  const db = readDB();
  
  const newInvoice = {
    id: 'inv_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
    ...invoiceData,
    createdBy: req.user.username,
    createdAt: new Date().toISOString()
  };

  db.invoices.push(newInvoice);
  writeDB(db);

  res.status(201).json({
    message: 'Invoice berhasil disimpan.',
    invoice: newInvoice
  });
});

// Delete Invoice
app.delete('/api/invoices/:id', authenticateToken, (req, res) => {
  const { id } = req.params;
  const db = readDB();
  
  const index = db.invoices.findIndex(inv => inv.id === id);
  if (index === -1) {
    return res.status(404).json({ message: 'Invoice tidak ditemukan.' });
  }

  // Optional: Restrict non-admin delete if required, but standard users can delete their own or all? Let's allow deletion
  db.invoices.splice(index, 1);
  writeDB(db);

  res.json({ message: 'Invoice berhasil dihapus.' });
});

// Users Management (Admin Only)

// List Users
app.get('/api/users', authenticateToken, requireAdmin, (req, res) => {
  const db = readDB();
  const userList = db.users.map(u => ({
    id: u.id,
    username: u.username,
    role: u.role,
    createdAt: u.createdAt
  }));
  res.json(userList);
});

// Create User
app.post('/api/users', authenticateToken, requireAdmin, (req, res) => {
  const { username, password, role } = req.body;

  if (!username || !password || !role) {
    return res.status(400).json({ message: 'Username, Password, dan Role harus diisi.' });
  }

  const db = readDB();
  const userExists = db.users.some(u => u.username.toLowerCase() === username.toLowerCase());

  if (userExists) {
    return res.status(400).json({ message: 'Username sudah digunakan.' });
  }

  const newUser = {
    id: 'user_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
    username,
    passwordHash: bcrypt.hashSync(password, 10),
    role,
    createdAt: new Date().toISOString()
  };

  db.users.push(newUser);
  writeDB(db);

  res.status(201).json({
    message: 'User berhasil dibuat.',
    user: { id: newUser.id, username: newUser.username, role: newUser.role }
  });
});

// Delete User
app.delete('/api/users/:id', authenticateToken, requireAdmin, (req, res) => {
  const { id } = req.params;
  
  if (id === 'admin-uuid-1') {
    return res.status(400).json({ message: 'User admin default tidak dapat dihapus.' });
  }

  const db = readDB();
  const index = db.users.findIndex(u => u.id === id);

  if (index === -1) {
    return res.status(404).json({ message: 'User tidak ditemukan.' });
  }

  db.users.splice(index, 1);
  writeDB(db);

  res.json({ message: 'User berhasil dihapus.' });
});

// Change Own Password (Any Authenticated User)
app.post('/api/auth/change-password', authenticateToken, (req, res) => {
  const { oldPassword, newPassword } = req.body;
  
  if (!oldPassword || !newPassword) {
    return res.status(400).json({ message: 'Kata sandi lama dan baru wajib diisi.' });
  }

  const db = readDB();
  const user = db.users.find(u => u.id === req.user.userId || u.username === req.user.username);

  if (!user) {
    return res.status(404).json({ message: 'User tidak ditemukan.' });
  }

  // Verifikasi kata sandi lama
  if (!bcrypt.compareSync(oldPassword, user.passwordHash)) {
    return res.status(400).json({ message: 'Kata sandi lama salah.' });
  }

  // Update hash kata sandi baru
  user.passwordHash = bcrypt.hashSync(newPassword, 10);
  writeDB(db);

  res.json({ message: 'Kata sandi Anda berhasil diubah.' });
});

// Change Other User's Password (Admin Only)
app.post('/api/users/:id/change-password', authenticateToken, requireAdmin, (req, res) => {
  const { id } = req.params;
  const { newPassword } = req.body;

  if (!newPassword) {
    return res.status(400).json({ message: 'Kata sandi baru wajib diisi.' });
  }

  const db = readDB();
  const user = db.users.find(u => u.id === id);

  if (!user) {
    return res.status(404).json({ message: 'User tidak ditemukan.' });
  }

  // Update hash kata sandi baru
  user.passwordHash = bcrypt.hashSync(newPassword, 10);
  writeDB(db);

  res.json({ message: `Kata sandi untuk user "${user.username}" berhasil diubah.` });
});

// Serve frontend SPA routing
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start Server
app.listen(PORT, () => {
  console.log(`Server berjalan di http://localhost:${PORT}`);
});
