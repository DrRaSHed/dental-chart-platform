require('dotenv').config();
const express = require('express');
const cors = require('cors');
const db = require('./db');
const auth = require('./auth');

const app = express();
const PORT = process.env.PORT || 3001;

// CORS configuration
const corsOptions = {
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
};

app.use(cors(corsOptions));
app.use(express.json({ limit: '10mb' }));

// Initialize database
db.init().catch(console.error);

// ==================== AUTH ROUTES ====================
app.post('/api/auth/register', auth.register);
app.post('/api/auth/login', auth.login);
app.get('/api/auth/me', auth.authenticate, auth.me);

// ==================== HEALTH ====================
app.get('/health', async (_req, res) => {
  res.json({ 
    ok: true, 
    service: 'dental-backend',
    environment: process.env.NODE_ENV || 'development'
  });
});

// ==================== PROTECTED ROUTES ====================
app.use(auth.authenticate); // Everything below requires authentication

// Save one processed patient chart as a visit plus the extracted tooth records.
app.post('/api/visits', async (req, res) => {
  try {
    const { patient_code, patient_name = '', source_file_name = '', records = [] } = req.body || {};
    const userId = req.user.userId;

    if (!patient_code) {
      return res.status(400).json({ error: 'patient_code is required' });
    }

    if (!Array.isArray(records)) {
      return res.status(400).json({ error: 'records must be an array' });
    }

    const client = await db.query('SELECT 1').then(() => db.query('BEGIN').then(() => db));
    
    try {
      // Insert visit with user_id
      const visitResult = await db.run(
        `INSERT INTO visits (user_id, patient_code, patient_name, source_file_name) 
         VALUES ($1, $2, $3, $4) RETURNING id`,
        [userId, patient_code, patient_name, source_file_name]
      );

      const visitId = visitResult.lastID;

      // Insert records
      for (const r of records) {
        await db.run(
          `INSERT INTO records (visit_id, tooth_no, service_name, service_date, raw_service_name)
           VALUES ($1, $2, $3, $4, $5)`,
          [
            visitId,
            r?.tooth_no ?? r?.tooth ?? null,
            String(r?.service_name ?? r?.service ?? ''),
            String(r?.service_date ?? r?.date ?? ''),
            String(r?.raw_service_name ?? r?.rawServiceName ?? r?.service ?? r?.service_name ?? ''),
          ]
        );
      }

      res.json({ ok: true, visit_id: visitId, saved_records: records.length });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Failed to save visit' });
    }
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to save visit' });
  }
});

// List all visits for the authenticated user
app.get('/api/visits', async (_req, res) => {
  try {
    const userId = req.user.userId;
    const rows = await db.all(
      `SELECT id, patient_code, patient_name, source_file_name, created_at
       FROM visits
       WHERE user_id = $1
       ORDER BY created_at DESC, id DESC`,
      [userId]
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load visits' });
  }
});

// Get one visit and its records (only if owned by user)
app.get('/api/visits/:id', async (req, res) => {
  try {
    const userId = req.user.userId;
    const visit = await db.get(
      `SELECT * FROM visits WHERE id = $1 AND user_id = $2`, 
      [req.params.id, userId]
    );
    
    if (!visit) return res.status(404).json({ error: 'Visit not found' });

    const records = await db.all(
      `SELECT * FROM records WHERE visit_id = $1 ORDER BY tooth_no ASC, id ASC`, 
      [req.params.id]
    );
    res.json({ visit, records });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load visit' });
  }
});

// Search history by patient code (only user's patients)
app.get('/api/patients/:patientCode/history', async (req, res) => {
  try {
    const userId = req.user.userId;
    const patientCode = String(req.params.patientCode);
    const visits = await db.all(
      `SELECT id, patient_code, patient_name, source_file_name, created_at
       FROM visits
       WHERE patient_code = $1 AND user_id = $2
       ORDER BY created_at DESC, id DESC`,
      [patientCode, userId]
    );
    res.json(visits);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load patient history' });
  }
});

// Delete a visit
app.delete('/api/visits/:id', async (req, res) => {
  try {
    const userId = req.user.userId;
    const result = await db.run(
      'DELETE FROM visits WHERE id = $1 AND user_id = $2',
      [req.params.id, userId]
    );
    
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Visit not found or access denied' });
    }
    
    res.json({ ok: true, deleted: req.params.id });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete visit' });
  }
});

// Admin: List all users (admin only)
app.get('/api/admin/users', auth.requireAdmin, async (_req, res) => {
  try {
    const users = await db.all(
      'SELECT id, email, name, role, created_at, last_login FROM users ORDER BY created_at DESC'
    );
    res.json(users);
  } catch (err) {
    res.status(500).json({ error: 'Failed to load users' });
  }
});

app.listen(PORT, () => {
  console.log(`Backend running on port ${PORT}`);
  console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
});
