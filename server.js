/* =====================================================
   Busly (باصلي) — Backend Server
   Express + SQLite (better-sqlite3) + JWT httpOnly cookies
   -----------------------------------------------------
   Run:  npm start   (or:  node server.js)
   Then open:  http://localhost:3000
   ===================================================== */
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cookieParser = require('cookie-parser');
const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'busly-change-this-secret';
const COOKIE = 'busly_token';
const COOKIE_MAX_AGE = 7 * 24 * 60 * 60 * 1000;

const db = new Database(path.join(__dirname, 'busly.db'));
db.pragma('journal_mode = WAL');

app.use(express.json());
app.use(cookieParser());

/* ================= Schema ================= */
db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  phone TEXT UNIQUE NOT NULL,
  password TEXT NOT NULL,
  university TEXT NOT NULL,
  station TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'student',
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS bookings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  guest_phone TEXT,
  ticket_no TEXT UNIQUE NOT NULL,
  from_station TEXT NOT NULL,
  to_station TEXT NOT NULL,
  type TEXT NOT NULL,
  arrive TEXT NOT NULL DEFAULT '',
  back TEXT NOT NULL DEFAULT '',
  bus TEXT NOT NULL,
  price REAL NOT NULL,
  date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'confirmed',
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS subscriptions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  plan TEXT NOT NULL,
  price REAL NOT NULL,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS schedule (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  data TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS admins (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  username TEXT UNIQUE NOT NULL,
  password TEXT NOT NULL,
  role TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS owners (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  username TEXT UNIQUE NOT NULL,
  password TEXT NOT NULL,
  buses TEXT NOT NULL
);
`);

/* ================= Seed ================= */
const hash = (pw) => bcrypt.hashSync(pw, 10);

function randomPassword(len) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  let out = '';
  for (let i = 0; i < len; i++) out += chars.charAt(Math.floor(Math.random() * chars.length));
  return out;
}

(function seed() {
  const credFile = path.join(__dirname, 'admin-credentials.txt');

  const adminCount = db.prepare('SELECT COUNT(*) AS c FROM admins').get().c;
  if (adminCount === 0) {
    const ins = db.prepare('INSERT INTO admins (id, name, username, password, role) VALUES (?,?,?,?,?)');
    const roles = ['مدير الحجوزات', 'مدير المواعيد', 'مدير النظام'];
    const envPass = process.env.BUSLY_ADMIN_PASSWORD;
    const lines = [];
    for (let i = 1; i <= 3; i++) {
      const pass = envPass || randomPassword(8);
      ins.run(i, 'أدمن ' + i, 'admin' + i, hash(pass), roles[i - 1]);
      lines.push('admin' + i + '  /  ' + pass);
    }
    try {
      fs.writeFileSync(credFile, 'كلمات مرور حسابات الأدمن — احفظها في مكان آمن\n' + lines.join('\n') + '\n');
    } catch (e) { /* ignore */ }
    console.log('[seed] admin accounts created. Credentials saved to: admin-credentials.txt');
  }
  if (fs.existsSync(credFile)) {
    console.log('===== Admin credentials (keep safe) =====');
    console.log(fs.readFileSync(credFile, 'utf8').trim());
    console.log('===========================================');
  }

  const ownerCount = db.prepare('SELECT COUNT(*) AS c FROM owners').get().c;
  if (ownerCount === 0) {
    const ins = db.prepare('INSERT INTO owners (id, name, username, password, buses) VALUES (?,?,?,?,?)');
    ins.run(1, 'المالك 1', 'owner1', '', JSON.stringify(['Bus 01', 'Bus 02', 'Bus 03']));
    ins.run(2, 'المالك 2', 'owner2', '', JSON.stringify(['Bus 04', 'Bus 05', 'Bus 06']));
    ins.run(3, 'المالك 3', 'owner3', '', JSON.stringify(['Bus 07', 'Bus 08', 'Bus 09']));
  }

  const sch = db.prepare('SELECT COUNT(*) AS c FROM schedule').get().c;
  if (sch === 0) {
    db.prepare('INSERT INTO schedule (id, data) VALUES (1, ?)').run(JSON.stringify({
      arrive: ['9:00 ص', '11:00 ص', '1:00 م', '3:00 م', '5:00 م'],
      back: ['1:00 م', '3:00 م', '5:00 م']
    }));
  }
})();

/* ================= Helpers ================= */
function publicUser(u) {
  return { id: u.id, name: u.name, phone: u.phone, university: u.university, station: u.station, role: u.role };
}

function sign(payload) { return jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' }); }

function setCookie(res, payload) {
  const token = sign(payload);
  res.cookie(COOKIE, token, { httpOnly: true, sameSite: 'lax', maxAge: COOKIE_MAX_AGE, path: '/' });
}

function clearCookie(res) {
  res.clearCookie(COOKIE, { httpOnly: true, sameSite: 'lax', path: '/' });
}

function currentUser(req) {
  const token = req.cookies[COOKIE];
  if (!token) return null;
  try { return jwt.verify(token, JWT_SECRET); } catch (e) { return null; }
}

function requireRole(...roles) {
  return (req, res, next) => {
    const u = currentUser(req);
    if (!u || roles.indexOf(u.role) === -1) {
      return res.status(401).json({ error: 'غير مصرح لك بالدخول.' });
    }
    req.auth = u;
    next();
  };
}

function getSchedule() {
  const row = db.prepare('SELECT data FROM schedule WHERE id = 1').get();
  try { return JSON.parse(row.data); } catch (e) { return { arrive: [], back: [] }; }
}

function saveSchedule(s) {
  db.prepare('UPDATE schedule SET data = ? WHERE id = 1').run(JSON.stringify(s));
}

function ticketNo() {
  return 'BUS-' + String(Date.now()).slice(-6) + String(Math.floor(100 + Math.random() * 900));
}

function isoDay(offsetDays) {
  const d = new Date();
  d.setDate(d.getDate() + (offsetDays || 0));
  return d.toISOString().slice(0, 10);
}

/* ================= Auth ================= */
app.post('/api/auth/register', (req, res) => {
  const { name, phone, pass, university, station } = req.body || {};
  if (!name || !phone || !pass || !university || !station) {
    return res.status(400).json({ error: 'من فضلك املأ كل الحقول.' });
  }
  if (!/^01\d{9}$/.test(phone)) {
    return res.status(400).json({ error: 'رقم الهاتف لازم يبقى 11 رقم يبدأ بـ 01.' });
  }
  if (String(pass).length < 4) {
    return res.status(400).json({ error: 'كلمة المرور لازم تبقى 4 أحرف على الأقل.' });
  }
  const exists = db.prepare('SELECT id FROM users WHERE phone = ?').get(phone);
  if (exists) {
    return res.status(400).json({ error: 'رقم الهاتف ده مسجل قبل كده — سجل دخول بدل ما تعمل حساب جديد.' });
  }
  const info = db.prepare('INSERT INTO users (name, phone, password, university, station, role, created_at) VALUES (?,?,?,?,?,?,?)')
    .run(name, phone, hash(pass), university, station, 'student', Date.now());
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid);
  setCookie(res, { id: user.id, role: 'student' });
  res.json({ user: publicUser(user) });
});

app.post('/api/auth/login', (req, res) => {
  const { phone, pass } = req.body || {};
  if (!phone || !pass) return res.status(400).json({ error: 'ادخل رقم الهاتف وكلمة المرور.' });
  const user = db.prepare('SELECT * FROM users WHERE phone = ?').get(phone);
  if (!user || !bcrypt.compareSync(pass, user.password)) {
    return res.status(401).json({ error: 'رقم الهاتف أو كلمة المرور غير صحيحة.' });
  }
  setCookie(res, { id: user.id, role: 'student' });
  res.json({ user: publicUser(user) });
});

app.post('/api/auth/admin-login', (req, res) => {
  const { username, pass } = req.body || {};
  const admin = db.prepare('SELECT * FROM admins WHERE username = ?').get(username);
  if (!admin || !bcrypt.compareSync(pass, admin.password)) {
    return res.status(401).json({ error: 'كلمة المرور غير صحيحة.' });
  }
  setCookie(res, { id: admin.id, role: 'admin' });
  res.json({ user: { id: admin.id, name: admin.name, role: admin.role, username: admin.username } });
});

app.post('/api/auth/logout', (req, res) => {
  clearCookie(res);
  res.json({ ok: true });
});

app.get('/api/auth/me', (req, res) => {
  const u = currentUser(req);
  if (!u) return res.json({ user: null });
  if (u.role === 'admin') {
    const a = db.prepare('SELECT * FROM admins WHERE id = ?').get(u.id);
    return res.json(a ? { user: { id: a.id, name: a.name, role: a.role, username: a.username } } : { user: null });
  }
  const s = db.prepare('SELECT * FROM users WHERE id = ?').get(u.id);
  res.json(s ? { user: publicUser(s) } : { user: null });
});

/* ================= Schedule ================= */
app.get('/api/schedule', (req, res) => {
  res.json(getSchedule());
});

app.put('/api/schedule', requireRole('admin'), (req, res) => {
  const { arrive, back } = req.body || {};
  if (!Array.isArray(arrive) || !Array.isArray(back)) {
    return res.status(400).json({ error: 'بيانات المواعيد غير صحيحة.' });
  }
  const clean = (arr) => arr.filter((t) => typeof t === 'string' && t.trim().length > 0);
  saveSchedule({ arrive: clean(arrive), back: clean(back) });
  res.json(getSchedule());
});

/* ================= Bookings ================= */
app.post('/api/bookings', (req, res) => {
  const u = currentUser(req);
  const b = req.body || {};
  const { from, to, type, arrive, back, bus, date } = b;
  if (!from || !to || !type || !bus || !date) {
    return res.status(400).json({ error: 'بيانات الحجز غير مكتملة.' });
  }
  let price = 50;
  if (type === 'ذهاب وعودة') {
    price = (from === 'طما' || from === 'النخيلة') ? 90 : 75;
  }
  let userId = null;
  let guestPhone = null;
  if (u && u.role === 'student') {
    userId = u.id;
  } else {
    guestPhone = (b.guestPhone || '').trim();
    if (!/^01\d{9}$/.test(guestPhone)) {
      return res.status(400).json({ error: 'اكتب رقم هاتف صحيح (11 رقم يبدأ بـ 01) عشان الحجز يتسجل.' });
    }
  }
  const info = db.prepare(
    'INSERT INTO bookings (user_id, guest_phone, ticket_no, from_station, to_station, type, arrive, back, bus, price, date, status, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)'
  ).run(userId, guestPhone, ticketNo(), from, to, type, arrive || '', back || '', bus, price, date, 'confirmed', Date.now());

  const booking = db.prepare('SELECT * FROM bookings WHERE id = ?').get(info.lastInsertRowid);
  booking.user = userId ? db.prepare('SELECT name, phone FROM users WHERE id = ?').get(userId) : (guestPhone ? { phone: guestPhone } : null);
  res.json({ booking });
});

app.get('/api/my/bookings', requireRole('student'), (req, res) => {
  const rows = db.prepare('SELECT * FROM bookings WHERE user_id = ? ORDER BY created_at DESC').all(req.auth.id);
  res.json({ bookings: rows });
});

app.delete('/api/my/bookings/:id', requireRole('student'), (req, res) => {
  const info = db.prepare('DELETE FROM bookings WHERE id = ? AND user_id = ?').run(Number(req.params.id), req.auth.id);
  if (info.changes === 0) return res.status(404).json({ error: 'الحجز مش موجود.' });
  res.json({ ok: true });
});

/* ================= Subscriptions ================= */
app.post('/api/subscriptions', requireRole('student'), (req, res) => {
  const { plan, price } = req.body || {};
  const PLANS = {
    'شهري': { price: 850, months: 1 },
    'ترم': { price: 2300, months: 4 },
    'سنوي': { price: 7500, months: 12 }
  };
  const cfg = PLANS[plan];
  if (!cfg || Number(price) !== cfg.price) {
    return res.status(400).json({ error: 'باقة الاشتراك غير صحيحة.' });
  }
  db.prepare("UPDATE subscriptions SET status = 'expired' WHERE user_id = ? AND status = 'active'").run(req.auth.id);
  const start = new Date();
  const end = new Date(start);
  end.setMonth(end.getMonth() + cfg.months);
  const info = db.prepare(
    "INSERT INTO subscriptions (user_id, plan, price, start_date, end_date, status, created_at) VALUES (?,?,?,?,?,?,?)"
  ).run(req.auth.id, plan, cfg.price, isoDay(0), isoDayFrom(end), 'active', Date.now());
  const sub = db.prepare('SELECT * FROM subscriptions WHERE id = ?').get(info.lastInsertRowid);
  res.json({ subscription: sub });
});

function isoDayFrom(d) {
  return d.toISOString().slice(0, 10);
}

app.get('/api/my/subscription', requireRole('student'), (req, res) => {
  const sub = db.prepare("SELECT * FROM subscriptions WHERE user_id = ? AND status = 'active' ORDER BY id DESC LIMIT 1").get(req.auth.id);
  res.json({ subscription: sub || null });
});

/* ================= Contact ================= */
app.post('/api/contact', (req, res) => {
  const { name, phone, message } = req.body || {};
  if (!name || !phone || !message) {
    return res.status(400).json({ error: 'من فضلك املأ كل الحقول.' });
  }
  db.prepare('INSERT INTO messages (name, phone, message, created_at) VALUES (?,?,?,?)')
    .run(name, phone, message, Date.now());
  res.json({ ok: true });
});

/* ================= Admin dashboard ================= */
app.get('/api/admin/dashboard', requireRole('admin'), (req, res) => {
  const totalBookings = db.prepare('SELECT COUNT(*) AS c FROM bookings').get().c;
  const revenue = db.prepare('SELECT COALESCE(SUM(price),0) AS s FROM bookings').get().s;
  const students = db.prepare("SELECT COUNT(*) AS c FROM users WHERE role = 'student'").get().c;
  const activeSubs = db.prepare("SELECT COUNT(*) AS c FROM subscriptions WHERE status = 'active'").get().c;

  const bookings = db.prepare('SELECT * FROM bookings ORDER BY created_at DESC LIMIT 200').all();
  const owners = db.prepare('SELECT * FROM owners').all().map((o) => {
    const buses = JSON.parse(o.buses);
    const busIds = buses.map((b) => "'" + b + "'").join(',');
    const count = db.prepare('SELECT COUNT(*) AS c FROM bookings WHERE bus IN (' + busIds + ')').get().c;
    return { id: o.id, name: o.name, buses, count, revenue: db.prepare('SELECT COALESCE(SUM(price),0) AS s FROM bookings WHERE bus IN (' + busIds + ')').get().s };
  });

  // last 7 days
  const daily = [];
  for (let i = 6; i >= 0; i--) {
    const day = isoDay(-i);
    const count = db.prepare('SELECT COUNT(*) AS c FROM bookings WHERE date(created_at / 1000, \'unixepoch\') = ?').get(day).c;
    daily.push({ day, count });
  }

  const recent = db.prepare('SELECT * FROM bookings ORDER BY created_at DESC LIMIT 10').all().map((b) => {
    let studentName = null;
    if (b.user_id) {
      const u = db.prepare('SELECT name FROM users WHERE id = ?').get(b.user_id);
      studentName = u ? u.name : 'طالب';
    } else {
      studentName = 'زائر — ' + (b.guest_phone || '');
    }
    return { id: b.id, ticket_no: b.ticket_no, from: b.from_station, to: b.to_station, bus: b.bus, arrive: b.arrive, back: b.back, price: b.price, date: b.date, status: b.status, studentName, created_at: b.created_at };
  });

  const messages = db.prepare('SELECT * FROM messages ORDER BY created_at DESC LIMIT 10').all();
  const subs = db.prepare("SELECT * FROM subscriptions WHERE status = 'active' ORDER BY created_at DESC").all().map((s) => {
    const u = db.prepare('SELECT name, phone FROM users WHERE id = ?').get(s.user_id);
    return { plan: s.plan, price: s.price, start_date: s.start_date, end_date: s.end_date, studentName: u ? u.name : '—' };
  });

  const studentList = db.prepare("SELECT * FROM users WHERE role = 'student' ORDER BY created_at DESC").all().map((u) => {
    const bc = db.prepare('SELECT COUNT(*) AS c FROM bookings WHERE user_id = ?').get(u.id).c;
    const sub = db.prepare("SELECT plan, end_date FROM subscriptions WHERE user_id = ? AND status = 'active' ORDER BY id DESC LIMIT 1").get(u.id);
    return {
      id: u.id, name: u.name, phone: u.phone, university: u.university, station: u.station, created_at: u.created_at,
      bookingsCount: bc, subscription: sub ? sub.plan : null, subEnd: sub ? sub.end_date : null
    };
  });

  const allBookings = db.prepare('SELECT * FROM bookings ORDER BY created_at DESC LIMIT 500').all().map((b) => {
    let studentName = 'زائر — ' + (b.guest_phone || '');
    if (b.user_id) {
      const u = db.prepare('SELECT name FROM users WHERE id = ?').get(b.user_id);
      studentName = u ? u.name : 'طالب';
    }
    return { id: b.id, ticket_no: b.ticket_no, from: b.from_station, to: b.to_station, bus: b.bus, type: b.type, arrive: b.arrive, back: b.back, price: b.price, date: b.date, status: b.status, studentName, created_at: b.created_at };
  });

  res.json({ totalBookings, revenue, students, activeSubs, daily, recent, owners, messages, subs, schedule: getSchedule(), studentList, allBookings });
});

/* ================= Stations (admin, all buses) ================= */
app.get('/api/admin/stations', requireRole('admin'), (req, res) => {
  const bookings = db.prepare('SELECT * FROM bookings ORDER BY created_at DESC LIMIT 500').all();
  const counts = {};
  const busesWith = {};
  let revenue = 0;
  bookings.forEach((b) => {
    counts[b.from_station] = (counts[b.from_station] || 0) + 1;
    busesWith[b.bus] = true;
    revenue += b.price;
  });
  res.json({ bookings, stations: counts, busesWith: Object.keys(busesWith), revenue });
});

/* ================= Serve static files ================= */
app.use(express.static(__dirname));

/* ================= Start ================= */
app.listen(PORT, () => {
  console.log('==============================================');
  console.log('  Busly (باصلي) is running!');
  console.log('  Open:  http://localhost:' + PORT);
  console.log('  Admin login: http://localhost:' + PORT + '/login.html  (admin1/2/3)');
  console.log('  Admin credentials: admin-credentials.txt');
  console.log('==============================================');
});
