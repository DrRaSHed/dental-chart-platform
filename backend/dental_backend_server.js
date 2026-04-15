require('dotenv').config();
const express = require('express');
const cors = require('cors');
const sqlite3 = require('sqlite3').verbose();

const app = express();
const PORT = process.env.PORT || 3001;
const DB_PATH = process.env.DB_PATH || './dental.db';

app.use(cors());
app.use(express.json({ limit: '10mb' }));

const db = new sqlite3.Database(DB_PATH, (err) => {
  if (err) {
    console.error('Failed to open database:', err.message);
    process.exit(1);
  }
  console.log(`Connected to SQLite database at ${DB_PATH}`);
});

function run(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) return reject(err);
      resolve(this);
    });
  });
}

function all(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) return reject(err);
      resolve(rows);
    });
  });
}

function get(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) return reject(err);
      resolve(row);
    });
  });
}

async function initDb() {
  await run(`
    CREATE TABLE IF NOT EXISTS visits (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      patient_code TEXT NOT NULL,
      patient_name TEXT,
      source_file_name TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      visit_id INTEGER NOT NULL,
      tooth_no INTEGER,
      service_name TEXT,
      service_date TEXT,
      raw_service_name TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (visit_id) REFERENCES visits(id) ON DELETE CASCADE
    )
  `);

  await run(`CREATE INDEX IF NOT EXISTS idx_visits_patient_code ON visits(patient_code)`);
  await run(`CREATE INDEX IF NOT EXISTS idx_records_visit_id ON records(visit_id)`);
  await run(`CREATE INDEX IF NOT EXISTS idx_records_tooth_no ON records(tooth_no)`);
}

app.get('/health', async (_req, res) => {
  res.json({ ok: true, service: 'dental-backend', db: DB_PATH });
});

// Save one processed patient chart as a visit plus the extracted tooth records.
app.post('/api/visits', async (req, res) => {
  try {
    const { patient_code, patient_name = '', source_file_name = '', records = [] } = req.body || {};

    if (!patient_code) {
      return res.status(400).json({ error: 'patient_code is required' });
    }

    if (!Array.isArray(records)) {
      return res.status(400).json({ error: 'records must be an array' });
    }

    await run('BEGIN TRANSACTION');
    const visitResult = await run(
      `INSERT INTO visits (patient_code, patient_name, source_file_name) VALUES (?, ?, ?)`,
      [String(patient_code), String(patient_name), String(source_file_name)]
    );

    const visitId = visitResult.lastID;

    for (const r of records) {
      await run(
        `INSERT INTO records (visit_id, tooth_no, service_name, service_date, raw_service_name)
         VALUES (?, ?, ?, ?, ?)`,
        [
          visitId,
          r?.tooth_no ?? r?.tooth ?? null,
          String(r?.service_name ?? r?.service ?? ''),
          String(r?.service_date ?? r?.date ?? ''),
          String(r?.raw_service_name ?? r?.rawServiceName ?? r?.service ?? r?.service_name ?? ''),
        ]
      );
    }

    await run('COMMIT');

    res.json({ ok: true, visit_id: visitId, saved_records: records.length });
  } catch (err) {
    try {
      await run('ROLLBACK');
    } catch (_) {}
    console.error(err);
    res.status(500).json({ error: 'Failed to save visit' });
  }
});

// List all visits for lookup later.
app.get('/api/visits', async (_req, res) => {
  try {
    const rows = await all(
      `SELECT id, patient_code, patient_name, source_file_name, created_at
       FROM visits
       ORDER BY datetime(created_at) DESC, id DESC`
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load visits' });
  }
});

// Get one visit and its records.
app.get('/api/visits/:id', async (req, res) => {
  try {
    const visit = await get(`SELECT * FROM visits WHERE id = ?`, [req.params.id]);
    if (!visit) return res.status(404).json({ error: 'Visit not found' });

    const records = await all(`SELECT * FROM records WHERE visit_id = ? ORDER BY tooth_no ASC, id ASC`, [req.params.id]);
    res.json({ visit, records });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load visit' });
  }
});

// Search history by patient code.
app.get('/api/patients/:patientCode/history', async (req, res) => {
  try {
    const patientCode = String(req.params.patientCode);
    const visits = await all(
      `SELECT id, patient_code, patient_name, source_file_name, created_at
       FROM visits
       WHERE patient_code = ?
       ORDER BY datetime(created_at) DESC, id DESC`,
      [patientCode]
    );
    res.json(visits);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load patient history' });
  }
});

initDb()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Backend running at http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Database init failed:', err);
    process.exit(1);
  });
