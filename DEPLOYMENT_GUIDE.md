# 🦷 Dental Chart Platform - Deployment Guide

This is a full-stack online platform with user authentication, PostgreSQL database, and modern security features.

---

## 📋 System Requirements

- Node.js 18+ 
- PostgreSQL 14+ (local or cloud)
- Git

---

## 🚀 Quick Start (Local Development)

### Step 1: Install Dependencies

```bash
# Backend dependencies
cd dental-chart-backend
npm install

# Frontend dependencies
cd ../dental-chart-app
npm install
```

### Step 2: Setup PostgreSQL Database

Option A: Local PostgreSQL
```bash
# Create database
psql -U postgres
CREATE DATABASE dental_chart_db;
\q
```

Option B: Free Cloud Database (Neon)
1. Go to https://neon.tech
2. Create a free database
3. Copy your connection string

### Step 3: Environment Configuration

Backend `.env`:
```env
# Database
database=postgresql://username:password@localhost:5432/dental_chart_db
# OR for Neon: postgresql://user:pass@host.amazonaws.com/dbname?sslmode=require

# JWT Secret (generate random string)
JWT_SECRET=your-super-secret-key-change-this-now

# Server
PORT=3001
NODE_ENV=development
FRONTEND_URL=http://localhost:5173
```

Frontend `.env`:
```env
VITE_API_URL=http://localhost:3001
```

### Step 4: Start Development

Terminal 1 (Backend):
```bash
cd dental-chart-backend
npm run dev
```

Terminal 2 (Frontend):
```bash
cd dental-chart-app
npm run dev
```

---

## 🌐 Database Setup (PostgreSQL)

### Option 1: Local PostgreSQL

**Windows:**
1. Download from https://postgresql.org/download/windows/
2. Use pgAdmin to create database `dental_chart_db`

**Mac:**
```bash
# Using Homebrew
brew install postgresql
brew services start postgresql

# Create database
createdb dental_chart_db
```

**Linux:**
```bash
sudo apt install postgresql postgresql-contrib
sudo service postgresql start

# Switch to postgres user
sudo -u postgres psql
CREATE DATABASE dental_chart_db;
\q
```

### Option 2: Neon (Recommended - Free Tier)

1. Sign up at https://neon.tech
2. Create a new project
3. Create database called `dental_chart_db`
4. Copy the connection string (Connection String widget)
5. Paste in your `.env` file

---

## 🚀 Deploy to Production

### Option A: Render (Recommended - Free Tier)

**Backend:**
1. Go to https://render.com
2. Click "New Web Service"
3. Connect your GitHub repo
4. Configure:
   - **Name:** dental-chart-backend
   - **Root Directory:** backend
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Environment Variables:**
     - `DATABASE_URL` (from Neon or Render Postgres)
     - `JWT_SECRET` (generate with `openssl rand -base64 32`)
     - `NODE_ENV` = `production`
     - `FRONTEND_URL` = `https://your-frontend.onrender.com`

5. Click "Create Web Service"

**Frontend:**
1. Click "New Static Site"
2. Connect same repo
3. Configure:
   - **Name:** dental-chart-app
   - **Root Directory:** dental-chart-app
   - **Build Command:** `npm install && npm run build`
   - **Publish Directory:** `dist`
   - **Environment Variables:**
     - `VITE_API_URL` = `https://your-backend-name.onrender.com`

### Option B: Railway

```bash
# Install Railway CLI
npm install -g @railway/cli

# Login
railway login

# Deploy backend
cd backend
railway init
railway add --postgres
railway up

# Set environment variables in Railway dashboard
railway variables set JWT_SECRET="your-secret"
railway variables set NODE_ENV="production"

# Deploy frontend (separate service)
cd ../dental-chart-app
railway init
railway up
```

### Option C: Vercel (Frontend Only)

```bash
# Install Vercel CLI
npm install -g vercel

# Deploy frontend
cd dental-chart-app
vercel

# Set environment variable
vercel env add VITE_API_URL
# Enter your backend URL
```

---

## 👤 Default Admin User

After deployment, login with:

- **Email:** `admin@dental.com`
- **Password:** `admin123`

**Important:** Change this password immediately after first login!

---

## 🔒 Security Features

✅ **JWT Authentication** - Secure token-based auth  
✅ **Password Hashing** - bcrypt with salt  
✅ **CORS Protection** - Domain-restricted API access  
✅ **Input Validation** - Express validator on all routes  
✅ **Row-level Security** - Users can only access their own data  
✅ **HTTPS Ready** - Production-optimized  

---

## 📊 Database Schema

```sql
-- Users table
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    name VARCHAR(255) NOT NULL,
    role VARCHAR(50) DEFAULT 'user',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    last_login TIMESTAMP
);

-- Visits (patient records)
CREATE TABLE visits (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    patient_code TEXT NOT NULL,
    patient_name TEXT,
    source_file_name TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Records (tooth services)
CREATE TABLE records (
    id SERIAL PRIMARY KEY,
    visit_id INTEGER NOT NULL REFERENCES visits(id) ON DELETE CASCADE,
    tooth_no INTEGER,
    service_name TEXT,
    service_date TEXT,
    raw_service_name TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Indexes
CREATE INDEX idx_visits_user ON visits(user_id);
CREATE INDEX idx_visits_patient_code ON visits(patient_code);
```

---

## 🐛 Troubleshooting

**"Cannot connect to database"**
- Check DATABASE_URL format
- Ensure database exists
- For cloud: check firewall rules

**"CORS error"**
- Verify FRONTEND_URL in backend .env
- Clear browser cache

**"JWT errors"**
- Ensure JWT_SECRET is set
- Check token hasn't expired

**"Login not working"**
- Check browser console for errors
- Verify API_URL is correct
- Ensure backend is running

---

## 📧 Need Help?

Open an issue at your repository or check:
- Express.js docs: https://expressjs.com
- React Router docs: https://reactrouter.com
- Render docs: https://render.com/docs

---

## ✨ Features Added

1. ✅ User Authentication (Login/Register)
2. ✅ JWT Token Security
3. ✅ PostgreSQL Database
4. ✅ Protected Routes
5. ✅ Role-based Access (Admin/User)
6. ✅ User-specific Data Isolation
7. ✅ Production-Ready Deployment
8. ✅ Environment Configuration
9. ✅ Mobile Device Support (via web browser)

---

**Your Dental Chart is now ready for online use! 🎉**
