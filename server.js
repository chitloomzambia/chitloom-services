const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const DB_FILE = path.join('/data', 'db.json');
const UPLOAD_DIR = path.join('/data', 'uploads');

const ADMIN_EMAIL = process.env.ADMIN_EMAIL || '';
const BREVO_API_KEY = process.env.BREVO_API_KEY || '';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin123';

if (!fs.existsSync(UPLOAD_DIR)) { try { fs.mkdirSync(UPLOAD_DIR, { recursive: true }); } catch {} }

// ---------- BREVO EMAIL ----------
async function sendBrevoEmail(toEmail, subject, html) {
  if (!BREVO_API_KEY || !toEmail) {
    console.log('[Email skipped] missing BREVO_API_KEY or recipient email');
    return;
  }
  try {
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': BREVO_API_KEY,
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify({
        sender: { name: 'Chitloom Services', email: 'chitloomzambia@gmail.com' },
        to: [{ email: toEmail }],
        subject,
        htmlContent: html
      })
    });
    if (!res.ok) {
      console.error('Brevo email failed:', res.status, await res.text());
      return;
    }
    console.log('Email sent to', toEmail, '—', subject);
  } catch (err) {
    console.error('Failed to send email:', err.message);
  }
}

async function sendBookingEmail(request) {
  if (!ADMIN_EMAIL) return;
  const html = `
    <div style="font-family:Inter,Arial,sans-serif;max-width:600px;margin:0 auto;padding:20px;background:#F8FAF8;border-radius:12px;">
      <h2 style="color:#1F4A38;margin-bottom:4px;">New Booking on Chitloom Services</h2>
      <p style="color:#5A7066;font-size:14px;margin-bottom:16px;">A client just requested a service.</p>
      <table style="width:100%;border-collapse:collapse;background:#fff;border-radius:10px;font-size:14px;">
        <tr><td style="padding:8px;color:#5A7066;border-bottom:1px solid #eee;"><strong>Client</strong></td><td style="padding:8px;border-bottom:1px solid #eee;">${request.customerName} · ☎ ${request.customerPhone || '—'}</td></tr>
        <tr><td style="padding:8px;color:#5A7066;border-bottom:1px solid #eee;"><strong>Client location</strong></td><td style="padding:8px;border-bottom:1px solid #eee;">${request.customerLocation || '—'}</td></tr>
        <tr><td style="padding:8px;color:#5A7066;border-bottom:1px solid #eee;"><strong>Category</strong></td><td style="padding:8px;border-bottom:1px solid #eee;">${request.category}</td></tr>
        <tr><td style="padding:8px;color:#5A7066;border-bottom:1px solid #eee;"><strong>Area</strong></td><td style="padding:8px;border-bottom:1px solid #eee;">${request.area}</td></tr>
        <tr><td style="padding:8px;color:#5A7066;border-bottom:1px solid #eee;"><strong>Description</strong></td><td style="padding:8px;border-bottom:1px solid #eee;">${request.description}</td></tr>
        <tr><td style="padding:8px;color:#5A7066;border-bottom:1px solid #eee;"><strong>Budget</strong></td><td style="padding:8px;border-bottom:1px solid #eee;">ZMW ${request.budget || 0}</td></tr>
        <tr><td style="padding:8px;color:#5A7066;border-bottom:1px solid #eee;"><strong>Preferred date/time</strong></td><td style="padding:8px;border-bottom:1px solid #eee;">${request.preferredDate || 'Not set'}</td></tr>
        <tr><td style="padding:8px;color:#5A7066;border-bottom:1px solid #eee;"><strong>Direct booking?</strong></td><td style="padding:8px;border-bottom:1px solid #eee;">${request.directProviderName ? 'Yes — ' + request.directProviderName : 'No — Open request'}</td></tr>
      </table>
      <p style="margin-top:16px;font-size:13px;color:#5A7066;">Open your admin dashboard to view and follow up:</p>
      <p><a href="https://chitloom-services-production.up.railway.app/admin" style="color:#1F4A38;font-weight:700;">Open Admin Panel</a></p>
    </div>
  `;
  await sendBrevoEmail(ADMIN_EMAIL, `🚨 New booking: ${request.category} in ${request.area} — ${request.customerName}`, html);
}

async function sendProviderNewJobEmail(providerUser, request, isDirect) {
  if (!providerUser || !providerUser.email) return;
  const html = `
    <div style="font-family:Inter,Arial,sans-serif;max-width:600px;margin:0 auto;padding:20px;background:#F8FAF8;border-radius:12px;">
      <h2 style="color:#1F4A38;margin-bottom:4px;">${isDirect ? 'New Direct Booking for You' : 'New Job Available'}</h2>
      <p style="color:#5A7066;font-size:14px;margin-bottom:16px;">Hi ${providerUser.name}, a client needs a ${request.category}.</p>
      <table style="width:100%;border-collapse:collapse;background:#fff;border-radius:10px;font-size:14px;">
        <tr><td style="padding:8px;color:#5A7066;border-bottom:1px solid #eee;"><strong>Client</strong></td><td style="padding:8px;border-bottom:1px solid #eee;">${request.customerName}</td></tr>
        <tr><td style="padding:8px;color:#5A7066;border-bottom:1px solid #eee;"><strong>Area</strong></td><td style="padding:8px;border-bottom:1px solid #eee;">${request.area}</td></tr>
        <tr><td style="padding:8px;color:#5A7066;border-bottom:1px solid #eee;"><strong>Description</strong></td><td style="padding:8px;border-bottom:1px solid #eee;">${request.description}</td></tr>
        <tr><td style="padding:8px;color:#5A7066;border-bottom:1px solid #eee;"><strong>Budget</strong></td><td style="padding:8px;border-bottom:1px solid #eee;">ZMW ${request.budget || 0}</td></tr>
        <tr><td style="padding:8px;color:#5A7066;border-bottom:1px solid #eee;"><strong>Preferred date/time</strong></td><td style="padding:8px;border-bottom:1px solid #eee;">${request.preferredDate || 'Not set'}</td></tr>
      </table>
      <p style="margin-top:16px;font-size:13px;color:#5A7066;">Log in to accept or reject this job. The client's phone number will be revealed after you accept.</p>
      <p><a href="https://chitloom-services-production.up.railway.app/dashboard" style="color:#1F4A38;font-weight:700;">Open Provider Dashboard</a></p>
    </div>
  `;
  await sendBrevoEmail(providerUser.email, `📋 New ${request.category} job in ${request.area}`, html);
}

async function sendClientAcceptedEmail(customerUser, request, providerName, providerPhone) {
  if (!customerUser || !customerUser.email) return;
  const waLink = providerPhone ? `https://wa.me/26${providerPhone.replace(/\D/g, '')}` : '';
  const html = `
    <div style="font-family:Inter,Arial,sans-serif;max-width:600px;margin:0 auto;padding:20px;background:#F8FAF8;border-radius:12px;">
      <h2 style="color:#1F4A38;margin-bottom:4px;">✅ Your booking was accepted!</h2>
      <p style="color:#5A7066;font-size:14px;margin-bottom:16px;">Hi ${customerUser.name}, good news — your ${request.category} request in ${request.area} has been accepted by <strong>${providerName}</strong>.</p>
      <p style="color:#5A7066;font-size:13px;">The provider will contact you on your registered phone number to coordinate the visit.</p>
      ${waLink ? `<p style="margin-top:16px;"><a href="${waLink}" style="display:inline-block;background:#25D366;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none;font-weight:700;">💬 Message ${providerName} on WhatsApp</a></p>` : ''}
      <p><a href="https://chitloom-services-production.up.railway.app/dashboard" style="color:#1F4A38;font-weight:700;">View My Bookings</a></p>
    </div>
  `;
  await sendBrevoEmail(customerUser.email, `✅ Booking accepted: ${request.category} in ${request.area}`, html);
}

async function sendClientDeclinedEmail(customerUser, request, providerName) {
  if (!customerUser || !customerUser.email) return;
  const html = `
    <div style="font-family:Inter,Arial,sans-serif;max-width:600px;margin:0 auto;padding:20px;background:#F8FAF8;border-radius:12px;">
      <h2 style="color:#1F4A38;margin-bottom:4px;">Booking declined</h2>
      <p style="color:#5A7066;font-size:14px;margin-bottom:16px;">Hi ${customerUser.name}, unfortunately <strong>${providerName}</strong> declined your ${request.category} request in ${request.area}.</p>
      <p style="color:#5A7066;font-size:14px;">You can post the request as an <strong>open request</strong> so other verified providers in your area can accept it, or book a different provider directly.</p>
      <p style="margin-top:16px;"><a href="https://chitloom-services-production.up.railway.app/dashboard" style="color:#1F4A38;font-weight:700;">Open Dashboard</a></p>
    </div>
  `;
  await sendBrevoEmail(customerUser.email, `❌ Booking declined: ${request.category} in ${request.area}`, html);
}

async function sendClientCompletedEmail(customerUser, request) {
  if (!customerUser || !customerUser.email) return;
  const html = `
    <div style="font-family:Inter,Arial,sans-serif;max-width:600px;margin:0 auto;padding:20px;background:#F8FAF8;border-radius:12px;">
      <h2 style="color:#1F4A38;margin-bottom:4px;">🎉 Job completed</h2>
      <p style="color:#5A7066;font-size:14px;margin-bottom:16px;">Hi ${customerUser.name}, your ${request.category} request in ${request.area} has been marked <strong>completed</strong>.</p>
      <p style="color:#5A7066;font-size:14px;">Please log in and <strong>leave a quick review</strong> for the provider.</p>
      <p style="margin-top:16px;"><a href="https://chitloom-services-production.up.railway.app/dashboard" style="color:#1F4A38;font-weight:700;">Leave a Review</a></p>
    </div>
  `;
  await sendBrevoEmail(customerUser.email, `✅ Job completed: ${request.category} in ${request.area} — leave a review`, html);
}

// ---------- UTILS ----------
function hashPassword(pw) { return crypto.createHash('sha256').update(pw).digest('hex'); }
function genToken() { return crypto.randomBytes(32).toString('hex'); }

function readDb() {
  if (!fs.existsSync('/data')) { try { fs.mkdirSync('/data', { recursive: true }); } catch {} }
  if (!fs.existsSync(DB_FILE)) {
    const db = {
      users: [{
        id: 1, name: 'Chitloom Admin', email: 'admin@chitloom.zm',
        passwordHash: hashPassword(ADMIN_PASSWORD), role: 'admin',
        phone: '', location: '', blocked: false,
        createdAt: new Date().toISOString()
      }],
      providers: [], requests: [], sessions: [], reviews: []
    };
    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
    return db;
  }
  const db = JSON.parse(fs.readFileSync(DB_FILE, 'utf-8'));
  if (!db.users) db.users = [];
  if (!db.providers) db.providers = [];
  if (!db.requests) db.requests = [];
  if (!db.sessions) db.sessions = {};
  if (!db.reviews) db.reviews = [];

  let admin = db.users.find(u => u.role === 'admin');
  if (!admin) {
    admin = {
      id: 1, name: 'Chitloom Admin', email: 'admin@chitloom.zm',
      passwordHash: hashPassword(ADMIN_PASSWORD), role: 'admin',
      phone: '', location: '', blocked: false,
      createdAt: new Date().toISOString()
    };
    db.users.push(admin);
    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
  } else if (process.env.ADMIN_PASSWORD) {
    if (admin.passwordHash !== hashPassword(ADMIN_PASSWORD)) {
      admin.passwordHash = hashPassword(ADMIN_PASSWORD);
      fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
    }
  }
  db.users.forEach(u => { if (u.blocked === undefined) u.blocked = false; });
  db.providers.forEach(p => {
    if (p.blocked === undefined) p.blocked = false;
    if (p.busy === undefined) p.busy = false;
    if (!p.rejectedRequestIds) p.rejectedRequestIds = [];
    if (!p.responseTimes) p.responseTimes = [];
  });
  db.requests.forEach(r => {
    if (!r.rejectedBy) r.rejectedBy = [];
    if (!r.preferredDate) r.preferredDate = '';
  });
  return db;
}
function writeDb(db) { fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2)); }
function getSessionUser(req, db) {
  const token = (req.headers['authorization'] || '').replace('Bearer ', '').trim();
  if (!token || !db.sessions[token]) return null;
  const u = db.users.find(x => x.id === db.sessions[token]);
  if (!u || u.blocked) return null;
  return u;
}
function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

function providerStats(db, providerId) {
  const revs = db.reviews.filter(r => r.providerId === providerId);
  if (!revs.length) return { avgRating: 0, reviewCount: 0 };
  const sum = revs.reduce((s, r) => s + Number(r.rating || 0), 0);
  return { avgRating: Math.round((sum / revs.length) * 10) / 10, reviewCount: revs.length };
}

function providerResponseTime(p) {
  if (!p.responseTimes || !p.responseTimes.length) return null;
  return p.responseTimes.reduce((a, b) => a + b, 0) / p.responseTimes.length;
}

function publicProvider(db, p) {
  const stats = providerStats(db, p.id);
  return {
    id: p.id, name: p.name, category: p.category, area: p.area,
    startingPrice: p.startingPrice, bio: p.bio,
    profilePic: p.profilePic || '',
    workPhotos: Array.isArray(p.workPhotos) ? p.workPhotos : [],
    verified: !!p.verified, busy: !!p.busy,
    rating: stats.avgRating || p.rating || 5.0,
    reviewCount: stats.reviewCount,
    avgResponseSec: providerResponseTime(p)
  };
}

function scrubRequestForProvider(r, userId) {
  const isMine = r.acceptedBy === userId && r.status !== 'pending';
  return { ...r, customerPhone: isMine ? r.customerPhone : 'Hidden until you accept' };
}

function saveDataUrlImage(dataUrl, prefix) {
  try {
    const match = /^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/i.exec(dataUrl);
    if (!match) return null;
    const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
    const buf = Buffer.from(match[2], 'base64');
    const fname = `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const fpath = path.join(UPLOAD_DIR, fname);
    fs.writeFileSync(fpath, buf);
    return `/uploads/${fname}`;
  } catch (err) {
    console.error('Image save error:', err.message);
    return null;
  }
}

const MIME_TYPES = {
  '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.webp': 'image/webp'
};

const server = http.createServer((req, res) => {
  const urlPath = req.url.split('?')[0];
  const urlObj = new URL(req.url, 'http://localhost');
  const query = urlObj.searchParams;

  if (urlPath.startsWith('/uploads/')) {
    const fname = path.basename(urlPath.slice('/uploads/'.length));
    const fpath = path.join(UPLOAD_DIR, fname);
    if (fs.existsSync(fpath) && fs.statSync(fpath).isFile()) {
      const ext = path.extname(fpath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream', 'Cache-Control': 'public, max-age=86400' });
      return fs.createReadStream(fpath).pipe(res);
    }
    res.writeHead(404); return res.end('Image not found');
  }

  // ============ AUTH ============
  if (urlPath === '/api/signup' && req.method === 'POST') {
    let body = '';
    req.on('data', c => body += c);
    req.on('end', () => {
      try {
        const { name, email, password, role, phone, location } = JSON.parse(body);
        if (!name || !email || !password) return sendJson(res, 400, { error: 'Name, email and password are required' });
        const finalRole = role === 'provider' ? 'provider' : 'customer';
        if (finalRole === 'customer' && (!phone || !location)) return sendJson(res, 400, { error: 'Phone number and physical location are required for clients' });
        const db = readDb();
        if (db.users.find(u => u.email.toLowerCase() === email.toLowerCase())) return sendJson(res, 400, { error: 'Email already registered' });
        const user = {
          id: Date.now(), name: name.trim(), email: email.trim().toLowerCase(),
          phone: (phone || '').trim(), location: (location || '').trim(),
          passwordHash: hashPassword(password), role: finalRole, blocked: false,
          createdAt: new Date().toISOString()
        };
        db.users.push(user);
        const token = genToken();
        db.sessions[token] = user.id;
        writeDb(db);
        sendJson(res, 201, { token, user: { id: user.id, name: user.name, email: user.email, phone: user.phone, location: user.location, role: user.role } });
      } catch { sendJson(res, 400, { error: 'Invalid request' }); }
    });
    return;
  }

  if (urlPath === '/api/login' && req.method === 'POST') {
    let body = '';
    req.on('data', c => body += c);
    req.on('end', () => {
      try {
        const { email, password } = JSON.parse(body);
        const db = readDb();
        const user = db.users.find(u => u.email.toLowerCase() === email.toLowerCase());
        if (!user || user.passwordHash !== hashPassword(password)) return sendJson(res, 401, { error: 'Invalid email or password' });
        if (user.blocked) return sendJson(res, 403, { error: 'Your account has been blocked by Chitloom admin. Contact support.' });
        if (user.role === 'provider') {
          const prof = db.providers.find(p => p.userId === user.id);
          if (prof && prof.blocked) return sendJson(res, 403, { error: 'Your provider profile has been blocked by Chitloom admin.' });
        }
        const token = genToken();
        db.sessions[token] = user.id;
        writeDb(db);
        sendJson(res, 200, { token, user: { id: user.id, name: user.name, email: user.email, phone: user.phone || '', location: user.location || '', role: user.role } });
      } catch { sendJson(res, 400, { error: 'Invalid request' }); }
    });
    return;
  }

  if (urlPath === '/api/logout' && req.method === 'POST') {
    const token = (req.headers['authorization'] || '').replace('Bearer ', '').trim();
    const db = readDb();
    delete db.sessions[token];
    writeDb(db);
    sendJson(res, 200, { success: true });
    return;
  }

  if (urlPath === '/api/me' && req.method === 'GET') {
    const db = readDb();
    const user = getSessionUser(req, db);
    if (!user) return sendJson(res, 401, { error: 'Not logged in or blocked' });
    sendJson(res, 200, { id: user.id, name: user.name, email: user.email, phone: user.phone || '', location: user.location || '', role: user.role });
    return;
  }

  if (urlPath === '/api/me' && req.method === 'PUT') {
    const db = readDb();
    const user = getSessionUser(req, db);
    if (!user) return sendJson(res, 401, { error: 'Not logged in or blocked' });
    let body = '';
    req.on('data', c => body += c);
    req.on('end', () => {
      try {
        const { name, phone, location } = JSON.parse(body);
        const dbNow = readDb();
        const u = dbNow.users.find(x => x.id === user.id);
        if (!u) return sendJson(res, 404, { error: 'User not found' });
        if (name !== undefined && name.trim()) u.name = name.trim();
        if (phone !== undefined) u.phone = phone.trim();
        if (location !== undefined) u.location = location.trim();
        writeDb(dbNow);
        sendJson(res, 200, { id: u.id, name: u.name, email: u.email, phone: u.phone || '', location: u.location || '', role: u.role });
      } catch { sendJson(res, 400, { error: 'Invalid data' }); }
    });
    return;
  }

  if (urlPath === '/api/change-password' && req.method === 'POST') {
    const db = readDb();
    const user = getSessionUser(req, db);
    if (!user) return sendJson(res, 401, { error: 'Not logged in' });
    let body = '';
    req.on('data', c => body += c);
    req.on('end', () => {
      try {
        const { currentPassword, newPassword } = JSON.parse(body);
        if (!currentPassword || !newPassword) return sendJson(res, 400, { error: 'Current and new password are required' });
        if (newPassword.length < 6) return sendJson(res, 400, { error: 'New password must be at least 6 characters' });
        const dbNow = readDb();
        const u = dbNow.users.find(x => x.id === user.id);
        if (!u || u.passwordHash !== hashPassword(currentPassword)) return sendJson(res, 400, { error: 'Current password is incorrect' });
        u.passwordHash = hashPassword(newPassword);
        writeDb(dbNow);
        sendJson(res, 200, { success: true });
      } catch { sendJson(res, 400, { error: 'Invalid data' }); }
    });
    return;
  }

  // ============ REVIEWS ============
  if (urlPath === '/api/reviews' && req.method === 'POST') {
    const db = readDb();
    const user = getSessionUser(req, db);
    if (!user || user.role !== 'customer') return sendJson(res, 403, { error: 'Customer account required' });
    let body = '';
    req.on('data', c => body += c);
    req.on('end', () => {
      try {
        const { requestId, rating, comment } = JSON.parse(body);
        const dbNow = readDb();
        const reqObj = dbNow.requests.find(r => r.id === Number(requestId));
        if (!reqObj) return sendJson(res, 404, { error: 'Request not found' });
        if (reqObj.customerId !== user.id) return sendJson(res, 403, { error: 'Not your request' });
        if (reqObj.status !== 'completed') return sendJson(res, 400, { error: 'Only completed jobs can be reviewed' });
        if (!reqObj.acceptedBy) return sendJson(res, 400, { error: 'No provider to review' });
        const provider = dbNow.providers.find(p => p.userId === reqObj.acceptedBy);
        if (!provider) return sendJson(res, 404, { error: 'Provider not found' });
        if (dbNow.reviews.find(r => r.requestId === reqObj.id)) return sendJson(res, 400, { error: 'You already reviewed this job' });

        const r = Math.max(1, Math.min(5, Number(rating) || 5));
        const review = {
          id: Date.now(), requestId: reqObj.id,
          providerId: provider.id, providerName: provider.name,
          customerId: user.id, customerName: user.name,
          rating: r, comment: (comment || '').trim(),
          createdAt: new Date().toISOString()
        };
        dbNow.reviews.unshift(review);
        const stats = providerStats(dbNow, provider.id);
        provider.rating = stats.avgRating || 5.0;
        writeDb(dbNow);
        sendJson(res, 201, review);
      } catch { sendJson(res, 400, { error: 'Invalid data' }); }
    });
    return;
  }

  if (urlPath.startsWith('/api/reviews/provider/') && req.method === 'GET') {
    const id = Number(urlPath.split('/')[4]);
    const db = readDb();
    sendJson(res, 200, db.reviews.filter(r => r.providerId === id));
    return;
  }

  // ============ PROVIDERS ============
  if (urlPath === '/api/providers' && req.method === 'GET') {
    const db = readDb();
    const user = getSessionUser(req, db);
    const isAdmin = user && user.role === 'admin';
    let list = db.providers.filter(p => !p.blocked && (p.verified || isAdmin));
    const category = (query.get('category') || '').trim();
    const area = (query.get('area') || '').trim().toLowerCase();
    if (category) list = list.filter(p => p.category === category);
    if (area) list = list.filter(p => (p.area || '').toLowerCase().includes(area));
    sendJson(res, 200, list.map(p => publicProvider(db, p)));
    return;
  }

  if (urlPath.startsWith('/api/providers/') && req.method === 'GET' && !urlPath.endsWith('/me')) {
    const id = Number(urlPath.split('/')[3]);
    const db = readDb();
    const p = db.providers.find(x => x.id === id);
    if (!p || !p.verified || p.blocked) return sendJson(res, 404, { error: 'Provider not found or unavailable' });
    sendJson(res, 200, publicProvider(db, p));
    return;
  }

  if (urlPath === '/api/providers/me' && req.method === 'GET') {
    const db = readDb();
    const user = getSessionUser(req, db);
    if (!user || user.role !== 'provider') return sendJson(res, 403, { error: 'Provider account required' });
    sendJson(res, 200, db.providers.find(p => p.userId === user.id) || null);
    return;
  }

  if (urlPath === '/api/providers' && req.method === 'POST') {
    const db = readDb();
    const user = getSessionUser(req, db);
    if (!user || user.role !== 'provider') return sendJson(res, 403, { error: 'Provider account required' });
    let body = '';
    req.on('data', c => body += c);
    req.on('end', () => {
      try {
        const data = JSON.parse(body);
        const { category, area, startingPrice, phone, bio, busy } = data;
        if (!category || !area) return sendJson(res, 400, { error: 'Category and area required' });
        const dbNow = readDb();
        let profile = dbNow.providers.find(p => p.userId === user.id);
        const toFile = (v, prefix) => {
          if (!v) return '';
          if (v.startsWith('/uploads/')) return v;
          if (v.startsWith('data:image')) return saveDataUrlImage(v, prefix) || '';
          return v;
        };
        const newPic = data.profilePic !== undefined ? toFile(data.profilePic, 'profile') : (profile ? profile.profilePic : '');
        const newPhotos = Array.isArray(data.workPhotos)
          ? data.workPhotos.slice(0, 5).map((v, i) => toFile(v, `work${i}`)).filter(Boolean)
          : (profile ? profile.workPhotos : []);
        if (profile) {
          if (profile.blocked) return sendJson(res, 403, { error: 'Profile is blocked' });
          Object.assign(profile, { category, area, startingPrice: Number(startingPrice) || 0, phone: phone || '', bio: bio || '', profilePic: newPic, workPhotos: newPhotos });
          if (busy !== undefined) profile.busy = !!busy;
        } else {
          profile = {
            id: Date.now(), userId: user.id, name: user.name,
            category, area, startingPrice: Number(startingPrice) || 0,
            phone: phone || '', bio: bio || '',
            profilePic: newPic, workPhotos: newPhotos,
            nrcDoc: '', certDoc: '', verified: false, blocked: false,
            busy: !!busy, rejectedRequestIds: [], responseTimes: [], rating: 5.0,
            createdAt: new Date().toISOString()
          };
          dbNow.providers.push(profile);
        }
        writeDb(dbNow);
        sendJson(res, 200, profile);
      } catch (err) { console.error(err); sendJson(res, 400, { error: 'Invalid data' }); }
    });
    return;
  }

  if (urlPath === '/api/providers/status' && req.method === 'POST') {
    const db = readDb();
    const user = getSessionUser(req, db);
    if (!user || user.role !== 'provider') return sendJson(res, 403, { error: 'Provider account required' });
    let body = '';
    req.on('data', c => body += c);
    req.on('end', () => {
      try {
        const { busy } = JSON.parse(body);
        const dbNow = readDb();
        const p = dbNow.providers.find(x => x.userId === user.id);
        if (!p) return sendJson(res, 404, { error: 'Complete your profile first' });
        p.busy = !!busy;
        writeDb(dbNow);
        sendJson(res, 200, { busy: p.busy });
      } catch { sendJson(res, 400, { error: 'Invalid data' }); }
    });
    return;
  }

  // ============ REQUESTS ============
  if (urlPath === '/api/requests' && req.method === 'GET') {
    const db = readDb();
    const user = getSessionUser(req, db);
    if (!user) return sendJson(res, 401, { error: 'Not logged in' });
    if (user.role === 'admin') return sendJson(res, 200, db.requests);
    if (user.role === 'customer') return sendJson(res, 200, db.requests.filter(r => r.customerId === user.id));
    if (user.role === 'provider') {
      const profile = db.providers.find(p => p.userId === user.id);
      if (!profile || !profile.verified || profile.blocked) return sendJson(res, 200, []);
      const visible = db.requests.filter(r => {
        if (r.acceptedBy === user.id) return true;
        if (r.status !== 'pending') return false;
        if (r.directProviderId === profile.id) return !(r.rejectedBy && r.rejectedBy.includes(profile.id));
        if (!r.directProviderId && r.category === profile.category) return !(r.rejectedBy && r.rejectedBy.includes(profile.id));
        return false;
      });
      return sendJson(res, 200, visible.map(r => scrubRequestForProvider(r, user.id)));
    }
    sendJson(res, 200, []);
    return;
  }

  if (urlPath === '/api/requests' && req.method === 'POST') {
    const db = readDb();
    const user = getSessionUser(req, db);
    if (!user || user.role !== 'customer') return sendJson(res, 403, { error: 'Customer account required' });
    let body = '';
    req.on('data', c => body += c);
    req.on('end', async () => {
      try {
        const { category, area, description, budget, preferredDate, directProviderId, directProviderName } = JSON.parse(body);
        if (!category || !area || !description) return sendJson(res, 400, { error: 'Category, area, and description required' });
        if (!preferredDate) return sendJson(res, 400, { error: 'Please choose a preferred date and time for the service' });
        const dbNow = readDb();
        if (directProviderId) {
          const p = dbNow.providers.find(x => x.id === Number(directProviderId));
          if (!p || !p.verified || p.blocked) return sendJson(res, 400, { error: 'This provider is not available for direct booking' });
        }
        const request = {
          id: Date.now(), customerId: user.id, customerName: user.name,
          customerPhone: user.phone || '', customerLocation: user.location || '',
          category, area, description, budget: Number(budget) || 0,
          preferredDate,
          directProviderId: directProviderId ? Number(directProviderId) : null,
          directProviderName: directProviderId ? (directProviderName || '') : null,
          status: 'pending', acceptedBy: null, acceptedProviderName: null,
          rejectedBy: [], createdAt: new Date().toISOString()
        };
        dbNow.requests.unshift(request);
        writeDb(dbNow);
        sendBookingEmail(request);

        if (directProviderId) {
          const p = dbNow.providers.find(x => x.id === Number(directProviderId));
          if (p) {
            const providerUser = dbNow.users.find(u => u.id === p.userId);
            sendProviderNewJobEmail(providerUser, request, true);
          }
        } else {
          dbNow.providers.filter(p => p.verified && !p.blocked && p.category === category).forEach(p => {
            const providerUser = dbNow.users.find(u => u.id === p.userId);
            sendProviderNewJobEmail(providerUser, request, false);
          });
        }

        sendJson(res, 201, request);
      } catch { sendJson(res, 400, { error: 'Invalid data' }); }
    });
    return;
  }

  if (urlPath.startsWith('/api/requests/') && urlPath.endsWith('/reject') && req.method === 'POST') {
    const id = Number(urlPath.split('/')[3]);
    const db = readDb();
    const user = getSessionUser(req, db);
    if (!user || user.role !== 'provider') return sendJson(res, 403, { error: 'Provider account required' });
    const profile = db.providers.find(p => p.userId === user.id);
    if (!profile) return sendJson(res, 400, { error: 'Complete your profile first' });
    const reqObj = db.requests.find(r => r.id === id);
    if (!reqObj) return sendJson(res, 404, { error: 'Request not found' });
    if (!reqObj.rejectedBy) reqObj.rejectedBy = [];
    if (!reqObj.rejectedBy.includes(profile.id)) reqObj.rejectedBy.push(profile.id);

    if (reqObj.createdAt) {
      const sec = Math.max(0, Math.round((Date.now() - new Date(reqObj.createdAt).getTime()) / 1000));
      if (!profile.responseTimes) profile.responseTimes = [];
      profile.responseTimes.push(sec);
      if (profile.responseTimes.length > 50) profile.responseTimes.shift();
    }

    if (reqObj.directProviderId === profile.id && reqObj.status === 'pending') {
      reqObj.status = 'declined';
      reqObj.declinedBy = profile.name;
      const customerUser = db.users.find(u => u.id === reqObj.customerId);
      sendClientDeclinedEmail(customerUser, reqObj, profile.name);
    }
    writeDb(db);
    sendJson(res, 200, { success: true });
    return;
  }

  if (urlPath.startsWith('/api/requests/') && urlPath.endsWith('/accept') && req.method === 'POST') {
    const id = Number(urlPath.split('/')[3]);
    const db = readDb();
    const user = getSessionUser(req, db);
    if (!user || user.role !== 'provider') return sendJson(res, 403, { error: 'Provider account required' });
    const profile = db.providers.find(p => p.userId === user.id);
    if (!profile) return sendJson(res, 400, { error: 'Complete your provider profile first' });
    if (profile.blocked) return sendJson(res, 403, { error: 'Profile is blocked' });
    if (!profile.verified) return sendJson(res, 403, { error: 'Your account must be verified by admin before you can accept jobs' });
    const reqObj = db.requests.find(r => r.id === id);
    if (!reqObj) return sendJson(res, 404, { error: 'Request not found' });
    if (reqObj.status !== 'pending') return sendJson(res, 400, { error: 'Request already taken or declined' });
    if (reqObj.directProviderId && reqObj.directProviderId !== profile.id) return sendJson(res, 403, { error: 'This job was booked directly for another provider' });

    reqObj.status = 'accepted';
    reqObj.acceptedBy = user.id;
    reqObj.acceptedProviderName = profile.name;
    reqObj.acceptedProviderPhone = profile.phone || '';

    if (reqObj.createdAt) {
      const sec = Math.max(0, Math.round((Date.now() - new Date(reqObj.createdAt).getTime()) / 1000));
      if (!profile.responseTimes) profile.responseTimes = [];
      profile.responseTimes.push(sec);
      if (profile.responseTimes.length > 50) profile.responseTimes.shift();
    }

    writeDb(db);
    const customerUser = db.users.find(u => u.id === reqObj.customerId);
    sendClientAcceptedEmail(customerUser, reqObj, profile.name, profile.phone);
    sendJson(res, 200, reqObj);
    return;
  }

  if (urlPath.startsWith('/api/requests/') && urlPath.endsWith('/complete') && req.method === 'POST') {
    const id = Number(urlPath.split('/')[3]);
    const db = readDb();
    const user = getSessionUser(req, db);
    if (!user) return sendJson(res, 401, { error: 'Not logged in' });
    const reqObj = db.requests.find(r => r.id === id);
    if (!reqObj) return sendJson(res, 404, { error: 'Request not found' });
    if (user.role !== 'admin' && reqObj.customerId !== user.id && reqObj.acceptedBy !== user.id) return sendJson(res, 403, { error: 'Not allowed' });
    reqObj.status = 'completed';
    writeDb(db);
    const customerUser = db.users.find(u => u.id === reqObj.customerId);
    sendClientCompletedEmail(customerUser, reqObj);
    sendJson(res, 200, reqObj);
    return;
  }

  // ============ ADMIN ============
  if (urlPath === '/api/admin/overview' && req.method === 'GET') {
    const db = readDb();
    const user = getSessionUser(req, db);
    if (!user || user.role !== 'admin') return sendJson(res, 403, { error: 'Admin access required' });
    const users = db.users.filter(u => u.role !== 'admin').map(u => ({
      id: u.id, name: u.name, email: u.email, phone: u.phone || '',
      location: u.location || '', role: u.role, blocked: !!u.blocked, createdAt: u.createdAt
    }));
    const blockedList = [];
    db.users.filter(u => u.role !== 'admin' && u.blocked).forEach(u => {
      blockedList.push({ type: 'client', id: u.id, name: u.name, email: u.email, phone: u.phone || '', location: u.location || '', createdAt: u.createdAt });
    });
    db.providers.filter(p => p.blocked).forEach(p => {
      blockedList.push({ type: 'provider', id: p.id, userId: p.userId, name: p.name, category: p.category, area: p.area, phone: p.phone || '', createdAt: p.createdAt });
    });
    sendJson(res, 200, {
      totalUsers: users.length,
      totalProviders: db.providers.length,
      totalRequests: db.requests.length,
      users, providers: db.providers, requests: db.requests, blockedList
    });
    return;
  }

  // ADMIN: unassign / reopen
  if (urlPath.startsWith('/api/admin/requests/') && urlPath.endsWith('/unassign') && req.method === 'POST') {
    const id = Number(urlPath.split('/')[4]);
    const db = readDb();
    const user = getSessionUser(req, db);
    if (!user || user.role !== 'admin') return sendJson(res, 403, { error: 'Admin access required' });
    const reqObj = db.requests.find(r => r.id === id);
    if (!reqObj) return sendJson(res, 404, { error: 'Request not found' });

    reqObj.status = 'pending';
    reqObj.acceptedBy = null;
    reqObj.acceptedProviderName = null;
    reqObj.acceptedProviderPhone = null;
    reqObj.directProviderId = null;
    reqObj.directProviderName = null;
    reqObj.rejectedBy = [];
    writeDb(db);
    sendJson(res, 200, reqObj);
    return;
  }

  // ADMIN: assign provider
  if (urlPath.startsWith('/api/admin/requests/') && urlPath.endsWith('/assign') && req.method === 'POST') {
    const id = Number(urlPath.split('/')[4]);
    const db = readDb();
    const user = getSessionUser(req, db);
    if (!user || user.role !== 'admin') return sendJson(res, 403, { error: 'Admin access required' });
    let body = '';
    req.on('data', c => body += c);
    req.on('end', () => {
      try {
        const { providerId } = JSON.parse(body);
        const dbNow = readDb();
        const reqObj = dbNow.requests.find(r => r.id === id);
        if (!reqObj) return sendJson(res, 404, { error: 'Request not found' });
        const p = dbNow.providers.find(x => x.id === Number(providerId));
        if (!p) return sendJson(res, 404, { error: 'Provider not found' });
        if (!p.verified || p.blocked) return sendJson(res, 400, { error: 'Provider must be verified and active' });

        reqObj.status = 'accepted';
        reqObj.acceptedBy = p.userId;
        reqObj.acceptedProviderName = p.name;
        reqObj.acceptedProviderPhone = p.phone || '';
        reqObj.directProviderId = null;
        reqObj.directProviderName = null;
        reqObj.rejectedBy = [];
        writeDb(dbNow);

        const customerUser = dbNow.users.find(u => u.id === reqObj.customerId);
        sendClientAcceptedEmail(customerUser, reqObj, p.name, p.phone);
        sendJson(res, 200, reqObj);
      } catch { sendJson(res, 400, { error: 'Invalid data' }); }
    });
    return;
  }

  // ADMIN: delete request permanently
  if (urlPath.startsWith('/api/admin/requests/') && req.method === 'DELETE') {
    const id = Number(urlPath.split('/')[4]);
    const db = readDb();
    const user = getSessionUser(req, db);
    if (!user || user.role !== 'admin') return sendJson(res, 403, { error: 'Admin access required' });
    const before = db.requests.length;
    db.requests = db.requests.filter(r => r.id !== id);
    db.reviews = db.reviews.filter(rv => rv.requestId !== id);
    writeDb(db);
    if (db.requests.length === before) return sendJson(res, 404, { error: 'Request not found' });
    sendJson(res, 200, { success: true });
    return;
  }

  // ADMIN: edit provider
  if (urlPath.startsWith('/api/admin/providers/') && !urlPath.endsWith('/verify') && !urlPath.endsWith('/block') && req.method === 'PUT') {
    const id = Number(urlPath.split('/')[4]);
    const db = readDb();
    const user = getSessionUser(req, db);
    if (!user || user.role !== 'admin') return sendJson(res, 403, { error: 'Admin access required' });
    let body = '';
    req.on('data', c => body += c);
    req.on('end', () => {
      try {
        const data = JSON.parse(body);
        const dbNow = readDb();
        const p = dbNow.providers.find(x => x.id === id);
        if (!p) return sendJson(res, 404, { error: 'Provider not found' });
        if (data.name !== undefined) p.name = data.name;
        if (data.category !== undefined) p.category = data.category;
        if (data.area !== undefined) p.area = data.area;
        if (data.startingPrice !== undefined) p.startingPrice = Number(data.startingPrice) || 0;
        if (data.phone !== undefined) p.phone = data.phone;
        if (data.bio !== undefined) p.bio = data.bio;

        const toFile = (v, prefix) => {
          if (!v) return '';
          if (v.startsWith('/uploads/')) return v;
          if (v.startsWith('data:image')) return saveDataUrlImage(v, prefix) || '';
          return v;
        };
        if (data.profilePic !== undefined) p.profilePic = toFile(data.profilePic, 'profile');
        if (data.workPhotos !== undefined) p.workPhotos = data.workPhotos.slice(0, 5).map((v, i) => toFile(v, `work${i}`)).filter(Boolean);
        if (data.nrcDoc !== undefined) p.nrcDoc = toFile(data.nrcDoc, 'nrc');
        if (data.certDoc !== undefined) p.certDoc = toFile(data.certDoc, 'cert');
        if (data.verified !== undefined) p.verified = !!data.verified;

        writeDb(dbNow);
        sendJson(res, 200, p);
      } catch { sendJson(res, 400, { error: 'Invalid data' }); }
    });
    return;
  }

  if (urlPath.startsWith('/api/admin/providers/') && urlPath.endsWith('/verify') && req.method === 'POST') {
    const id = Number(urlPath.split('/')[4]);
    const db = readDb();
    const user = getSessionUser(req, db);
    if (!user || user.role !== 'admin') return sendJson(res, 403, { error: 'Admin access required' });
    const p = db.providers.find(x => x.id === id);
    if (!p) return sendJson(res, 404, { error: 'Provider not found' });
    p.verified = !p.verified;
    writeDb(db);
    sendJson(res, 200, p);
    return;
  }

  if (urlPath.startsWith('/api/admin/providers/') && urlPath.endsWith('/block') && req.method === 'POST') {
    const id = Number(urlPath.split('/')[4]);
    const db = readDb();
    const user = getSessionUser(req, db);
    if (!user || user.role !== 'admin') return sendJson(res, 403, { error: 'Admin access required' });
    const p = db.providers.find(x => x.id === id);
    if (!p) return sendJson(res, 404, { error: 'Provider not found' });
    p.blocked = !p.blocked;
    writeDb(db);
    sendJson(res, 200, p);
    return;
  }

  if (urlPath.startsWith('/api/admin/providers/') && req.method === 'DELETE') {
    const id = Number(urlPath.split('/')[4]);
    const db = readDb();
    const user = getSessionUser(req, db);
    if (!user || user.role !== 'admin') return sendJson(res, 403, { error: 'Admin access required' });
    const p = db.providers.find(x => x.id === id);
    if (!p) return sendJson(res, 404, { error: 'Provider not found' });
    const uid = p.userId;
    db.providers = db.providers.filter(x => x.id !== id);
    db.reviews = db.reviews.filter(r => r.providerId !== id);
    db.users = db.users.filter(u => u.id !== uid);
    db.requests = db.requests.filter(r => r.acceptedBy !== uid && r.customerId !== uid);
    Object.keys(db.sessions).forEach(t => { if (db.sessions[t] === uid) delete db.sessions[t]; });
    writeDb(db);
    sendJson(res, 200, { success: true });
    return;
  }

  if (urlPath.startsWith('/api/admin/users/') && !urlPath.endsWith('/block') && req.method === 'PUT') {
    const id = Number(urlPath.split('/')[4]);
    const db = readDb();
    const user = getSessionUser(req, db);
    if (!user || user.role !== 'admin') return sendJson(res, 403, { error: 'Admin access required' });
    let body = '';
    req.on('data', c => body += c);
    req.on('end', () => {
      try {
        const data = JSON.parse(body);
        const dbNow = readDb();
        const u = dbNow.users.find(x => x.id === id && x.role !== 'admin');
        if (!u) return sendJson(res, 404, { error: 'Client not found' });
        if (data.name !== undefined) u.name = data.name.trim();
        if (data.email !== undefined) u.email = data.email.trim().toLowerCase();
        if (data.phone !== undefined) u.phone = data.phone.trim();
        if (data.location !== undefined) u.location = data.location.trim();
        const prov = dbNow.providers.find(p => p.userId === u.id);
        if (prov && data.name !== undefined) prov.name = u.name;
        dbNow.requests.forEach(r => {
          if (r.customerId === u.id) {
            if (data.name !== undefined) r.customerName = u.name;
            if (data.phone !== undefined) r.customerPhone = u.phone;
            if (data.location !== undefined) r.customerLocation = u.location;
          }
        });
        writeDb(dbNow);
        sendJson(res, 200, { id: u.id, name: u.name, email: u.email, phone: u.phone || '', location: u.location || '', role: u.role });
      } catch { sendJson(res, 400, { error: 'Invalid data' }); }
    });
    return;
  }

  if (urlPath.startsWith('/api/admin/users/') && urlPath.endsWith('/block') && req.method === 'POST') {
    const id = Number(urlPath.split('/')[4]);
    const db = readDb();
    const user = getSessionUser(req, db);
    if (!user || user.role !== 'admin') return sendJson(res, 403, { error: 'Admin access required' });
    const u = db.users.find(x => x.id === id && x.role !== 'admin');
    if (!u) return sendJson(res, 404, { error: 'Client not found' });
    u.blocked = !u.blocked;
    if (u.blocked) Object.keys(db.sessions).forEach(t => { if (db.sessions[t] === u.id) delete db.sessions[t]; });
    writeDb(db);
    sendJson(res, 200, u);
    return;
  }

  if (urlPath.startsWith('/api/admin/users/') && req.method === 'DELETE') {
    const id = Number(urlPath.split('/')[4]);
    const db = readDb();
    const user = getSessionUser(req, db);
    if (!user || user.role !== 'admin') return sendJson(res, 403, { error: 'Admin access required' });
    const u = db.users.find(x => x.id === id && x.role !== 'admin');
    if (!u) return sendJson(res, 404, { error: 'Client not found' });
    db.users = db.users.filter(x => x.id !== id);
    db.reviews = db.reviews.filter(r => r.customerId !== id);
    db.requests = db.requests.filter(r => r.customerId !== id);
    Object.keys(db.sessions).forEach(t => { if (db.sessions[t] === id) delete db.sessions[t]; });
    writeDb(db);
    sendJson(res, 200, { success: true });
    return;
  }

  // ============ PAGES ============
  if (urlPath === '/admin') {
    const adminFile = path.join(__dirname, 'admin.html');
    if (fs.existsSync(adminFile)) {
      res.writeHead(200, { 'Content-Type': 'text/html', 'Cache-Control': 'no-store' });
      return fs.createReadStream(adminFile).pipe(res);
    }
  }
  if (urlPath === '/dashboard') {
    const dashFile = path.join(__dirname, 'dashboard.html');
    if (fs.existsSync(dashFile)) {
      res.writeHead(200, { 'Content-Type': 'text/html', 'Cache-Control': 'no-store' });
      return fs.createReadStream(dashFile).pipe(res);
    }
  }
  if (urlPath === '/terms') {
    const termsFile = path.join(__dirname, 'terms.html');
    if (fs.existsSync(termsFile)) {
      res.writeHead(200, { 'Content-Type': 'text/html', 'Cache-Control': 'no-store' });
      return fs.createReadStream(termsFile).pipe(res);
    }
  }
  if (urlPath === '/privacy') {
    const privacyFile = path.join(__dirname, 'privacy.html');
    if (fs.existsSync(privacyFile)) {
      res.writeHead(200, { 'Content-Type': 'text/html', 'Cache-Control': 'no-store' });
      return fs.createReadStream(privacyFile).pipe(res);
    }
  }

  let filePath = urlPath === '/' ? '/index.html' : urlPath;
  filePath = path.join(__dirname, filePath);
  if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
    const ext = path.extname(filePath);
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
  } else {
    res.writeHead(404);
    res.end('Not Found');
  }
});

server.listen(PORT, () => {
  console.log(`Chitloom Services running at http://localhost:${PORT}`);
  if (BREVO_API_KEY && ADMIN_EMAIL) console.log(`Brevo email notifications enabled → ${ADMIN_EMAIL}`);
  else console.log('Email notifications OFF (set BREVO_API_KEY and ADMIN_EMAIL)');
  if (process.env.ADMIN_PASSWORD) console.log('Admin password locked from ADMIN_PASSWORD env');
});