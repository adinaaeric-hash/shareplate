# Deploy SharePlate: database + backend on Render, frontend on Vercel

Order matters: database -> backend -> frontend. You need a GitHub account, a Render account and a Vercel account (all have free plans).

## 0. Put the project on GitHub
1. Create a new GitHub repository (private is fine).
2. Upload the whole `shareplate_project` folder (it contains `backend` and `frontend`). Do NOT upload `node_modules`, `.next`, `.env` or `.env.local` (the included `.gitignore` already skips them).

## 1. Database (Render PostgreSQL)
1. Render dashboard -> New + -> PostgreSQL. Name `shareplate-db`, pick the Free plan, create it.
2. Open it, copy the **Internal Database URL** (used by the backend on Render).

## 2. Backend (Render Web Service)
1. New + -> Web Service -> connect your GitHub repo.
2. Settings:
   - Root Directory: `backend`
   - Runtime: Python 3
   - Build Command: `pip install -r requirements.txt`
   - Start Command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
   - Instance type: Free
3. Environment variables:
   - `DATABASE_URL` = the Internal Database URL from step 1
   - `SECRET_KEY` = any long random string (e.g. 40+ random characters)
   - `PYTHON_VERSION` = `3.12.7`
4. Create the service. When it is live, open `https://<your-backend>.onrender.com/health` - it should answer OK.
5. Create the tables and demo data once: Render -> your service -> Shell tab -> run `python -m app.seed`
   (The free plan has no Shell: instead, on your own computer set `DATABASE_URL` to the database's **External Database URL** and run `python -m app.seed` from the `backend` folder.)
6. Note the backend address, e.g. `https://shareplate-api.onrender.com`.

## 3. Frontend (Vercel)
1. Vercel -> Add New -> Project -> import the same GitHub repo.
2. Settings:
   - Root Directory: `frontend`
   - Framework: Next.js (detected automatically)
3. Environment variable:
   - `BACKEND_URL` = your backend address from step 2 (no trailing slash), e.g. `https://shareplate-api.onrender.com`
4. Deploy. Open the `https://<project>.vercel.app` address from any device on any network.

No CORS setting is needed: the browser only talks to the Vercel address, which forwards `/api/...` to Render.

## Good to know
- Render's free web service sleeps after ~15 minutes without visits; the first request afterwards takes about a minute to wake it.
- Free Render PostgreSQL databases expire after a limited time (currently 30 days); use a paid plan or export your data for anything long-lived.
- Profile pictures are stored inside the database, so they survive redeploys.
- If you change `BACKEND_URL` on Vercel, redeploy the frontend so it takes effect.
- Demo accounts come from the seed script; change or delete them before real use, and never reuse the default `SECRET_KEY`.
