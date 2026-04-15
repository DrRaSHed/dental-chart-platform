const { Pool } = require('pg');

// PostgreSQL connection pool
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
});

// Helper for running queries
const db = {
  query: (text, params) => pool.query(text, params),
  
  // For SELECT returning single row
  get: async (text, params) => {
    const result = await pool.query(text, params);
    return result.rows[0] || null;
  },
  
  // For SELECT returning multiple rows
  all: async (text, params) => {
    const result = await pool.query(text, params);
    return result.rows;
  },
  
  // For INSERT/UPDATE/DELETE - returns { lastID, changes }
  run: async (text, params) => {
    const result = await pool.query(text, params);
    return {
      lastID: result.rows[0]?.id || null,
      changes: result.rowCount
    };
  },
  
  // Initialize database tables
  init: async () => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      
      // Users table
      await client.query(`
        CREATE TABLE IF NOT EXISTS users (
          id SERIAL PRIMARY KEY,
          email VARCHAR(255) UNIQUE NOT NULL,
          password_hash VARCHAR(255) NOT NULL,
          name VARCHAR(255) NOT NULL,
          role VARCHAR(50) DEFAULT 'user',
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          last_login TIMESTAMP
        )
      `);
      
      // Visits table (recreated for PostgreSQL)
      await client.query(`
        CREATE TABLE IF NOT EXISTS visits (
          id SERIAL PRIMARY KEY,
          user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
          patient_code TEXT NOT NULL,
          patient_name TEXT,
          source_file_name TEXT,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);
      
      // Records table
      await client.query(`
        CREATE TABLE IF NOT EXISTS records (
          id SERIAL PRIMARY KEY,
          visit_id INTEGER NOT NULL REFERENCES visits(id) ON DELETE CASCADE,
          tooth_no INTEGER,
          service_name TEXT,
          service_date TEXT,
          raw_service_name TEXT,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);
      
      // Indexes
      await client.query('CREATE INDEX IF NOT EXISTS idx_visits_user ON visits(user_id)');
      await client.query('CREATE INDEX IF NOT EXISTS idx_visits_patient_code ON visits(patient_code)');
      await client.query('CREATE INDEX IF NOT EXISTS idx_records_visit_id ON records(visit_id)');
      await client.query('CREATE INDEX IF NOT EXISTS idx_records_tooth_no ON records(tooth_no)');
      
      // Create default admin user if none exists
      const adminExists = await client.query('SELECT id FROM users WHERE role = $1', ['admin']);
      if (adminExists.rows.length === 0) {
        const bcrypt = require('bcryptjs');
        const adminHash = await bcrypt.hash('admin123', 10);
        await client.query(
          'INSERT INTO users (email, password_hash, name, role) VALUES ($1, $2, $3, $4)',
          ['admin@dental.com', adminHash, 'Administrator', 'admin']
        );
      }
      
      await client.query('COMMIT');
      console.log('Database initialized successfully');
    } catch (err) {
      await client.query('ROLLBACK');
      console.error('Database init error:', err);
      throw err;
    } finally {
      client.release();
    }
  }
};

module.exports = db;
