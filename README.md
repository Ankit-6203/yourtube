# YourTube – Watch, Share & Create

YourTube is a full-stack video-sharing platform built with React, Node.js, Express and MySQL. It includes video browsing and streaming, subscription plans, payments, comments, watch history and administrative tools.

## Features

### User Features
- User registration and login with JWT authentication.
- Browse videos and view video details.
- Protected video streaming.
- Free, Bronze, Silver and Gold subscription plans.
- Razorpay payment integration.
- Payment history and subscription notifications.
- Watch history and playback progress.
- Video downloads and download history.
- Comments, reactions, reporting and multilingual comment support.
- User profile and settings.

### Admin Features
- Admin dashboard and analytics.
- User management.
- Video management and uploads.
- Comment moderation and reports.
- Payment management and payment history.
- Audit logs and activity history.

### Security
- JWT-based authentication.
- Role-based admin authorization.
- Helmet security headers.
- CORS configuration.
- Cloudflare Turnstile integration.
- Protected video streaming tokens.
- Comment rate limiting and moderation.

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React 19, Vite 8 |
| Styling | Tailwind CSS 4 |
| Routing | React Router 7 |
| HTTP Client | Axios |
| Backend | Node.js, Express 5 |
| Database | MySQL |
| Authentication | JSON Web Tokens, bcryptjs |
| Payments | Razorpay |
| CAPTCHA | Cloudflare Turnstile |
| Security | Helmet, CORS |

## Project Structure

```text
yourtube/
├── backend/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── routes/
│   │   ├── utils/
│   │   └── server.js
│   ├── uploads/
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── pages/
│   │   ├── services/
│   │   └── App.jsx
│   ├── .env.example
│   └── package.json
└── README.md
```

## Prerequisites

Install the following before starting:

- Node.js and npm.
- MySQL Server.
- Git.
- Razorpay account (for payment functionality).
- Cloudflare Turnstile site and secret keys (for CAPTCHA functionality).

## Installation and Setup

### 1. Clone the repository

```bash
git clone https://github.com/Ankit-6203/yourtube.git
cd yourtube
```

### 2. Configure the MySQL database

Start MySQL and create the database:

```sql
CREATE DATABASE yourtube_db;
```

The application expects its required tables to exist in this database. A complete SQL schema or migration file is not currently included in this repository.

If you already have the configured YourTube database, use that database. Otherwise, provision the required tables before starting the application.

### 3. Configure the backend

```bash
cd backend
npm install
cp .env.example .env
```

Open `backend/.env` and configure the following variables:

| Variable | Description |
|---|---|
| PORT | Backend server port (default: 5001) |
| DB_HOST | MySQL host |
| DB_USER | MySQL username |
| DB_PASSWORD | MySQL password |
| DB_NAME | MySQL database name |
| JWT_SECRET | Strong secret used for JWT signing |
| RAZORPAY_KEY_ID | Razorpay API key ID |
| RAZORPAY_KEY_SECRET | Razorpay API key secret |
| RAZORPAY_WEBHOOK_SECRET | Razorpay webhook signing secret |
| TURNSTILE_SECRET_KEY | Cloudflare Turnstile secret key |

Never commit the real `.env` file or expose secret keys.

Start the backend:

```bash
npm run dev
```

The backend uses port `5001` by default.

### 4. Configure the frontend

Open a second terminal:

```bash
cd frontend
npm install
cp .env.example .env.local
```

Configure the public Cloudflare Turnstile site key in `frontend/.env.local`:

```env
VITE_TURNSTILE_SITE_KEY=your_turnstile_site_key
```

Start the frontend:

```bash
npm run dev
```

Vite normally starts at:

```text
http://localhost:5173
```

The frontend API client currently uses:

```text
http://localhost:5001/api
```

The backend currently allows these local frontend origins:

- http://localhost:5173
- http://localhost:5174

## Available Scripts

### Backend

| Command | Description |
|---|---|
| `npm install` | Install backend dependencies |
| `npm run dev` | Start development server |
| `npm start` | Start backend server |

### Frontend

| Command | Description |
|---|---|
| `npm install` | Install frontend dependencies |
| `npm run dev` | Start Vite development server |
| `npm run lint` | Run Oxlint |
| `npm run build` | Create production build |
| `npm run preview` | Preview production build locally |

## Payments and Webhooks

YourTube uses Razorpay for subscription payments.

Configure the Razorpay credentials in the backend environment file. Configure the Razorpay webhook endpoint in the Razorpay dashboard:

```text
/api/payments/webhook
```

Use the actual deployed backend URL when configuring a production webhook. Keep the webhook secret private.

Payment functionality requires valid Razorpay credentials and a correctly configured webhook.

## Cloudflare Turnstile

The frontend uses `VITE_TURNSTILE_SITE_KEY` as the public site key.

The backend uses `TURNSTILE_SECRET_KEY` to verify CAPTCHA tokens.

Both keys must belong to the appropriate Turnstile configuration.

## Production Deployment Notes

The current application configuration is intended for local development.

Before production deployment:

1. Configure a production frontend API URL instead of the hardcoded localhost URL.
2. Update backend CORS to allow the actual production frontend origin.
3. Configure production MySQL credentials and database tables.
4. Use strong JWT and payment webhook secrets.
5. Configure Razorpay production credentials and webhook URL.
6. Configure Cloudflare Turnstile for the production domain.
7. Configure persistent storage for uploaded videos.
8. Use HTTPS and secure hosting for frontend and backend.
9. Review authentication, authorization, upload and payment security.
10. Run the complete functional and integration test suite.

Production deployment should not be considered complete until these steps have been addressed.

## Security Notes

- Never commit `.env` or `.env.local` files.
- Never expose database passwords, JWT secrets or Razorpay secret keys.
- The Turnstile site key is public; its secret key must remain on the backend.
- Restrict production CORS to trusted frontend origins.
- Use HTTPS in production.

## Current Development Status

The project includes frontend pages, backend APIs, database integration, subscription and payment modules, administrative functionality and security middleware.

Static verification performed during development:

- Frontend lint.
- Frontend production build.
- Backend JavaScript syntax checks.
- Backend and frontend dependency security audits.

Functional and end-to-end testing is still pending.

## Author

**Ankit Mishra**

GitHub: [Ankit-6203](https://github.com/Ankit-6203)

Repository: [YourTube](https://github.com/Ankit-6203/yourtube)
