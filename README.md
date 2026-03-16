# Smart Hall & Meal Management System

A futuristic, enterprise-grade Smart Hall & Meal Management System with QR-based meal tracking, multi-admin hierarchy, and modern dark glassmorphism UI.

## 🚀 Tech Stack

### Backend
- **Next.js 14+** - API Routes
- **Drizzle ORM** - Type-safe database
- **PostgreSQL** - Database
- **JWT** - Authentication
- **Zod** - Validation
- **Cloudinary** - Image uploads
- **Brevo** - Email notifications

### Frontend
- **React 18** + **Vite**
- **Tailwind CSS** - Styling
- **Framer Motion** - Animations
- **TanStack Query** - Data fetching
- **Zustand** - State management
- **React Hook Form** - Forms

## 📁 Project Structure

```
Halll_Management_System/
├── backend/             # Next.js API Backend
│   ├── src/
│   │   ├── app/api/     # API routes
│   │   ├── db/          # Schema & migrations
│   │   ├── lib/         # Utilities
│   │   └── middleware/  # Auth & RBAC
│   └── package.json
│
├── frontend/            # React Frontend
│   ├── src/
│   │   ├── components/  # UI components
│   │   ├── pages/       # Route pages
│   │   ├── store/       # Zustand stores
│   │   └── lib/         # Utilities
│   └── package.json
│
└── .env.example         # Environment template
```

## 🔐 Credentials

### Super Admin (Hardcoded)
- **Email:** superadmin@hall.com
- **Password:** Super@123

### User Roles
| Role | Limit | Permissions |
|------|-------|-------------|
| Super Admin | 1 (fixed) | Full access |
| Hall Admin | Unlimited | Manage halls & floors |
| Floor Admin | Unlimited | Manage assigned floor |
| Meal Admin | Max 1 | QR generation |
| Student | Unlimited | Basic access |

## ⚡ Quick Start

### 1. Setup Environment

```bash
cp .env.example .env
# Edit .env with your database URL and API keys
```

### 2. Install Dependencies

```bash
# Backend
cd backend && npm install

# Frontend
cd ../frontend && npm install
```

### 3. Setup Database

```bash
cd backend

# Push schema to database
npm run db:push

# Seed Super Admin
npm run db:seed
```

### 4. Run Development Servers

```bash
# Terminal 1 - Backend (port 3001)
cd backend && npm run dev

# Terminal 2 - Frontend (port 3000)
cd frontend && npm run dev
```

### 5. Access Application

- **Frontend:** http://localhost:3000
- **Backend API:** http://localhost:3001/api

## 🍽️ Key Features

### QR-Based Meal System
1. Meal Admin generates time-limited QR
2. Floor Admin scans QR + selects student
3. Meal marked + email confirmation sent
4. Duplicate scans blocked

### Complaint System
- Students file complaints
- Floor Admin handles/escalates
- Status tracking with email notifications

### Payment System
- Students submit payments
- Upload receipt via Cloudinary
- Admin verify/reject with email alerts

### Global Search (Ctrl+K)
- Search users, halls, floors, rooms
- Filter by type and status
- Admin-only feature

## 🎨 UI Features

- 🌙 Dark mode default
- 💎 Glassmorphism cards
- ✨ Neon cyan/purple accents
- 🎬 Framer Motion animations
- 📱 Fully responsive
- ⌨️ Command palette search

## 📧 Email Templates

Automatic emails for:
- Meal scan confirmations
- Payment approvals/rejections
- Complaint status updates

## 🔒 Security

- JWT authentication
- Role-based access control
- Password hashing (bcrypt)
- QR expiration validation
- Audit logging

---

Built with ❤️ for university hall management
