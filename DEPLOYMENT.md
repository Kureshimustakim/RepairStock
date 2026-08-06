# RepairStock Deployment Guide

## Prerequisites
- Python 3.8+
- Node.js 18+ (npm or Yarn)
- MongoDB running (local or Atlas)

---

## 1️⃣ Backend Setup

### Install Dependencies
```bash
cd backend
python -m venv .venv
.venv\Scripts\activate  # Windows
source .venv/bin/activate  # macOS/Linux

pip install -r requirements.txt
```

### Configure Environment
```bash
# PowerShell
Copy-Item .env.example .env
# macOS/Linux
# cp .env.example .env
```
Edit `.env` with your MongoDB URL, `SECRET_KEY`, `CORS_ORIGINS`, etc.

### Run Backend
**Development (with auto-reload):**
```bash
python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

**Production (NO reload):**
```bash
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 4
```

Backend available at: `http://localhost:8000`
API Docs at: `http://localhost:8000/docs`

---

## 2️⃣ Frontend Setup

### Install Dependencies
```bash
cd frontend
npm install
# or: yarn install
```

### Configure Environment
```bash
# PowerShell
Copy-Item .env.example .env
# macOS/Linux
# cp .env.example .env
```
Leave `REACT_APP_BACKEND_URL` empty for auto-detection (recommended), or set it explicitly.

### Development Mode
```bash
npm start
# or: yarn start
```
Frontend available at: `http://localhost:3000`

### Production Build
```bash
npm run build
# or: yarn build
```
Creates optimized build in `frontend/build/` folder.

**Serve the build locally:**
```bash
cd frontend/build
npx serve -s . -l 3000
```

---

## 🌐 Access Points

| Component | URL | Notes |
|-----------|-----|-------|
| Frontend | `http://localhost:3000` | React app |
| Backend API | `http://localhost:8000` | FastAPI |
| API Docs | `http://localhost:8000/docs` | Swagger UI |
| Health Check | `http://localhost:8000/health` | Server status |

---

## 📱 Mobile/LAN Testing

### From Another Device
1. Find your machine IP: `ipconfig` (Windows) or `ifconfig` (Linux/Mac)
2. Open in mobile browser: `http://<YOUR_IP>:3000`
   - Example: `http://192.168.1.100:3000`
3. Mobile will auto-detect backend at `http://<YOUR_IP>:8000`
4. Or use query parameter: `http://192.168.1.100:3000?api=http://192.168.1.100:8000`

### Install as PWA (Mobile)
1. Open app in mobile browser
2. Tap "Install" or "Add to Home Screen"
3. App appears as native app icon

---

## 🐳 Docker Deployment (Optional)

No Docker Compose file is committed in this repository at the moment.
If you need Docker deployment, add `Dockerfile`/`docker-compose.yml` artifacts first.

---

## 📊 Database

### MongoDB Connection
- Local: `mongodb://localhost:27017`
- Atlas: `mongodb+srv://user:password@cluster.mongodb.net/database`

### Initialize Database
An admin user is **not** created automatically by default. Set these in `backend/.env` to bootstrap one on first startup (only runs if no `admin` user exists yet):
```
ALLOW_DEFAULT_ADMIN_BOOTSTRAP=true
BOOTSTRAP_ADMIN_USERNAME=admin
BOOTSTRAP_ADMIN_PASSWORD=choose-a-strong-password
```
Leave `ALLOW_DEFAULT_ADMIN_BOOTSTRAP` unset (or `false`) once you've created your real admin account, and never leave it `true` with a weak/default password on anything internet-reachable.

---

## 🔒 Security Checklist Before Production

- [ ] Change `SECRET_KEY` in `.env`
- [ ] Change default admin password
- [ ] Use HTTPS (SSL certificates)
- [ ] Restrict `CORS_ORIGINS` to your frontend domain
- [ ] Use a strong, unique `SECRET_KEY`
- [ ] Remove `--reload` flag from backend
- [ ] Use environment-specific `.env` files
- [ ] Setup proper logging and monitoring
- [ ] Configure firewall rules
- [ ] Enable HTTPS for all endpoints

---

## 🚀 Production Deployment Options

### Option 1: VPS (DigitalOcean, Linode, AWS EC2)
1. Deploy backend to VPS with PM2 or Supervisor
2. Deploy frontend to Netlify/Vercel or same VPS with Nginx
3. Setup MongoDB on VPS or use Atlas

### Option 2: Cloud Platforms
- **Backend:** Heroku, Railway, Render, AWS Lambda
- **Frontend:** Netlify, Vercel, GitHub Pages, AWS S3 + CloudFront

### Option 3: Docker + Kubernetes
1. Containerize both services
2. Deploy to GKE, EKS, or DigitalOcean Kubernetes

---

## 🆘 Troubleshooting

### Backend won't start
- Check MongoDB is running: `mongosh`
- Verify `.env` file exists
- Check port 8000 is not in use

### Frontend can't reach backend
- Ensure both are running on same network
- Check `CORS_ORIGINS` in `.env` includes frontend URL
- Use `?api=http://YOUR_IP:8000` to override backend URL

### Database connection fails
- Verify MongoDB connection string in `.env`
- Check MongoDB is running and accessible
- For Atlas: ensure IP is whitelisted

---

## 📝 Environment Variables Reference

### Backend (`.env`)
```
MONGO_URL=mongodb://localhost:27017
DB_NAME=repair_stock
SECRET_KEY=your-secret-key
CORS_ORIGINS=http://localhost:3000
FRONTEND_URL=http://localhost:3000
```

### Frontend (`.env`)
```
REACT_APP_BACKEND_URL=http://localhost:8000  # Leave empty for auto-detect
```

---

## 📞 Support
For issues or questions, check the API docs at `/docs` or review logs in backend terminal.
