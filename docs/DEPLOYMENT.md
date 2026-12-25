# Deployment Guide — HillsBuzz CRM

## 1. Database (MongoDB Atlas or Self-Hosted MongoDB)
- Provision MongoDB 7.0+ or MongoDB Atlas cluster.
- Set `MONGODB_URI` in `server/.env`.
- Run `npm run setup:admin` once to initialize roles, departments, company settings, and the first Super Admin account.

## 2. Backend (AWS EC2 / ECS / Node.js Hosting)
```bash
cd server
npm ci
npm run build
NODE_ENV=production node dist/server.js
```
- Health Check Endpoint: `GET /health`
- Swagger OpenAPI Docs: `GET /api/docs`
- Ensure `CLIENT_URL` matches your deployed frontend origin for CORS.
- Set strong random 64+ character secrets for `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`.

## 3. Frontend (Vercel / Static Hosting / Nginx)
```bash
cd client
npm ci
npm run build
```
- Deploy the `client/dist` directory to Vercel, Netlify, or Nginx.
- Configure `VITE_API_URL` and `VITE_SOCKET_URL` to point to your production backend URL.
- For SPA routing on Nginx/Vercel, rewrite all non-file routes to `/index.html`.
