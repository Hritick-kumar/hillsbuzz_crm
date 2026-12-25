# HillsBuzz Private Limited — Complete CRM & Business Management System

A full-stack, production-ready MERN + TypeScript CRM & Business Management System tailored for **HillsBuzz Private Limited** (Software Development & IT Services, Dehradun, Uttarakhand, India).

## Technology Stack

- **Frontend:** React 18, Vite, TypeScript, Tailwind CSS, shadcn/ui components, React Router, TanStack Query, React Hook Form, Zod, Recharts, Lucide Icons, Socket.IO Client
- **Backend:** Node.js, Express.js, TypeScript, MongoDB, Mongoose, JWT (Access + Refresh Token Rotation), bcryptjs, Zod, Socket.IO, Multer, Nodemailer, PDFKit, Pino, Swagger/OpenAPI
- **Testing:** Vitest, Supertest, React Testing Library, Playwright

## Folder Structure

```
/
├── client/          # React + Vite + TypeScript frontend
├── server/          # Node.js + Express + TypeScript backend
├── docs/            # Deployment & external integrations documentation
├── README.md
└── .gitignore
```

## Quick Start (Local Development)

### 1. Prerequisites
- Node.js 20+
- MongoDB 7+ running locally (`mongodb://127.0.0.1:27017`)

### 2. Environment Setup
```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```
Edit `server/.env` to set `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, and `INITIAL_ADMIN_PASSWORD`.

### 3. Install Dependencies
```bash
cd server && npm install
cd ../client && npm install
```

### 4. Initialize Admin & Seed Demo Data
```bash
cd server
npm run setup:admin   # Creates 11 RBAC roles, departments, company settings & Super Admin
npm run seed          # Optional: seeds realistic demo data (marked with Demo)
```

### 5. Run Backend & Frontend
```bash
# Terminal 1 (Backend on http://localhost:5000)
cd server && npm run dev

# Terminal 2 (Frontend on http://localhost:5173)
cd client && npm run dev
```

- **Frontend App:** http://localhost:5173
- **Swagger API Docs:** http://localhost:5000/api/docs
- **Health Check:** http://localhost:5000/health

## Testing Commands

```bash
# Backend unit & integration tests (uses isolated hillsbuzz_crm_test DB)
cd server && npm test

# Frontend component tests
cd client && npm test

# End-to-End Playwright tests
cd client && npm run test:e2e
```

## Documentation
- [External Integrations Guide](docs/INTEGRATIONS.md)
- [Production Deployment Guide](docs/DEPLOYMENT.md)
