# RepairStock - Inventory & Repair Management System

A full-stack web application for managing repair shop operations, inventory, customers, and sales.

## 🎯 Features

- **Admin Dashboard** - Real-time stats, inventory alerts, sales tracking
- **Product Management** - Add, update, delete products with images
- **Customer Management** - Track customers and repair histories
- **Sales & Purchases** - Record transactions with detailed tracking
- **Repair Tracking** - Monitor repair orders with status updates
- **Financial Management** - Payments, ledger, profit/loss reports
- **Retailer Portal** - Order management, credit balance tracking
- **Mobile PWA** - Install as app on mobile devices
- **Multi-Role Access** - Admin, Staff, Retailers with role-based permissions

---

## 🛠️ Tech Stack

**Backend:**
- FastAPI (Python)
- MongoDB (NoSQL database)
- Motor (async MongoDB driver)
- JWT Authentication
- Pydantic for data validation

**Frontend:**
- React 18
- Tailwind CSS
- Radix UI Components
- React Hook Form
- Axios for API calls
- React Router for navigation
- TanStack React Query for data fetching

---

## 📦 Project Structure

```
RepairStock/
├── backend/
│   ├── app/
│   │   ├── main.py           # FastAPI app entry point
│   │   ├── api/              # API routes (v1)
│   │   ├── core/             # Config, security, auth
│   │   ├── db/               # MongoDB connection
│   │   ├── models/           # Data models
│   │   ├── services/         # Business logic (email, SMS)
│   │   └── uploads/          # User file uploads
│   ├── requirements.txt       # Python dependencies
│   └── .env.example           # Environment template
│
├── frontend/
│   ├── src/
│   │   ├── components/       # Reusable UI components
│   │   ├── features/         # Feature modules (auth, products, etc.)
│   │   ├── pages/            # Page components
│   │   ├── hooks/            # Custom React hooks
│   │   ├── utils/            # Utility functions
│   │   ├── App.js            # Main app component
│   │   └── index.js          # Entry point
│   ├── public/                # Static assets, manifest, service worker
│   ├── android/                # Capacitor-generated native Android project (installable APK)
│   ├── capacitor.config.json  # Capacitor config (app id, web dir, Android WebView scheme)
│   ├── resources/              # Source icon/splash art for the Android build
│   ├── package.json          # Node dependencies (installed via Yarn — see note below)
│   ├── build/                # Production build (generated)
│   └── .env.example          # Environment template
│
└── DEPLOYMENT.md             # Detailed deployment guide
```

**Use Yarn, not npm, in `frontend/`** — the repo pins `packageManager: yarn@1.22.22`, and a known `ajv`/`ajv-keywords` version conflict in `react-scripts`' toolchain can make a plain `npm install` deadlock. `yarn install` / `yarn start` / `yarn build` work correctly.

---

## 🚀 Quick Start

### 1. Setup Backend
```bash
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt

# Copy and configure environment (PowerShell)
Copy-Item .env.example .env
# Edit .env with your MongoDB URL and settings

# Run backend
python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### 2. Setup Frontend
```bash
cd frontend
npm install
# or: yarn install

# Copy environment config
Copy-Item .env.example .env

# Start development server
npm start
# or: yarn start
```

### 3. Access the App
- **Frontend:** `http://localhost:3000`
- **Backend API:** `http://localhost:8000`
- **API Documentation:** `http://localhost:8000/docs`

---

## 📚 Documentation

- **[DEPLOYMENT.md](./DEPLOYMENT.md)** - Complete deployment guide for production
- **[APP_SUMMARY.md](./APP_SUMMARY.md)** - Detailed application overview
- **Backend API Docs:** `http://localhost:8000/docs` (Swagger UI)

---

## 👤 Default Admin Account

**Not created automatically by default.** Bootstrap is off unless you explicitly enable it in `backend/.env`:
```
ALLOW_DEFAULT_ADMIN_BOOTSTRAP=true
BOOTSTRAP_ADMIN_USERNAME=admin
BOOTSTRAP_ADMIN_PASSWORD=choose-a-real-password
```
With that set, the given username/password is created on first startup **only if no `admin` user already exists**. Leave `ALLOW_DEFAULT_ADMIN_BOOTSTRAP` unset/`false` on any deployment reachable from outside your own machine, and always set a real `BOOTSTRAP_ADMIN_PASSWORD` — don't ship `admin123`.

---

## 🔐 Security Notes

- Change `SECRET_KEY` in `.env` for production
- Update `CORS_ORIGINS` to your domain
- Enable HTTPS on production servers
- Use strong database credentials
- Never commit `.env` files to git
- Restrict file upload sizes and types

---

## 📱 Mobile Installation

The app is a Progressive Web App (PWA):

1. Open app in mobile browser
2. Tap "Install" or "Add to Home Screen"
3. App installs as native-like application with offline support

---

## 🧪 Testing

### API Testing
Use the built-in Swagger UI at `http://localhost:8000/docs`

### Local Network Testing
Access from another device using your machine's IP:
```
http://<YOUR_IP>:3000
```
Replace `<YOUR_IP>` with your machine's local IP address.

---

## 🐳 Docker

This repository does **not** include `docker-compose.yml` right now.  
If you want containerized deployment, add Docker artifacts first (or deploy backend/frontend separately).

---

## 📝 Environment Variables

### Required Backend (.env)
- `MONGO_URL` - MongoDB connection string
- `SECRET_KEY` - JWT secret key (change in production)
- `DB_NAME` - Database name

### Optional Backend
- `SMTP_HOST` - Email server (for password reset)
- `TWILIO_*` - SMS integration credentials

### Frontend (.env)
- `REACT_APP_BACKEND_URL` - Backend API URL (leave empty for auto-detect)

See `.env.example` files for all options.

---

## 🤝 Contributing

1. Create a feature branch
2. Make your changes
3. Test thoroughly
4. Submit a pull request

---

## 📄 License

This project is proprietary software. Unauthorized use is prohibited.

---

## 🆘 Support

For issues or questions:
1. Check the [DEPLOYMENT.md](./DEPLOYMENT.md) guide
2. Review API docs at `/docs` endpoint
3. Check browser console for frontend errors
4. Check terminal logs for backend errors

---

**Version:** 2.0.0  
**Last Updated:** August 2026
