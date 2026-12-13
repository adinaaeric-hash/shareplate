# How to run SharePlate

You need: Python 3.11+, Node.js (LTS), SQL Server Express with SSMS, and the ODBC Driver 17 or 18 for SQL Server.

## 0. Put the files in your repository
Copy the contents of this folder into your cloned `shareplate` repo (`backend/`, `frontend/`, `README.md`, `.gitignore`).
If asked to replace existing files such as `backend/app/main.py`, choose **replace**.

## 1. Database (once)
1. Open **SSMS** and connect to `localhost\SQLEXPRESS`.
2. File > Open > File..., choose `backend/sql/schema.sql`, click inside the editor, and press **Execute** (F5).
3. The Results tab lists 8 tables: Allocations, DonationRequests, FoodListings, ListingReports, Notifications, Organizations, PickupRecords, Users.

## 2. Backend
```powershell
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
```
Open `backend\.env` and check `DATABASE_URL` (driver 17 or 18, server name) and set a `SECRET_KEY`.
To test without SQL Server, use `DATABASE_URL=sqlite:///./shareplate.db` instead.

To use the hosted Neon database, copy its connection string from the Neon console (Connect) into `DATABASE_URL`. It starts with `postgresql://` and ends with `?sslmode=require`. See `backend/.env.example`.

Create the first administrator and demo data:
```powershell
python -m app.seed --demo
```
Start the API:
```powershell
uvicorn app.main:app --reload
```
Open http://127.0.0.1:8000/docs to see every API endpoint.

## 3. Frontend
In a second terminal:
```powershell
cd frontend
copy .env.local.example .env.local
npm install
npm run dev
```
Open http://localhost:3000

## 4. Demo accounts (created by `python -m app.seed --demo`)
| Role | Email | Password |
|---|---|---|
| Administrator | admin@shareplate.test | Admin@12345 |
| Donor | donor@shareplate.test | Donor@12345 |
| NGO (verified) | ngo@shareplate.test | Ngo@12345 |
| NGO (not yet verified) | ngo2@shareplate.test | Ngo@12345 |

Change these passwords before showing the project to anyone else.

## 5. Try the main flow
1. Log in as the **NGO** and open **Recommendations**: you see the demo food ranked by match score (the Lahore listing is hidden because it is too far away).
2. Request some boxes of a listing.
3. Log in as the **Donor** (use another browser or a private window), open **Requests**, and **Approve** it.
4. Open **Pickups** and mark it Ready, then Collected.
5. The **Dashboard** and **History** now show the completed donation.
6. Log in as the **Administrator** to verify `ngo2@shareplate.test` or remove a reported listing.

## 6. Run the tests
```powershell
cd backend
.venv\Scripts\activate
pytest
```
All 35 tests should pass. They use a temporary in-memory database, so your real data is never touched.

## Common problems
- **"Data source name not found" when starting the backend:** the driver name in `DATABASE_URL` does not match the installed one. Run `python -c "import pyodbc; print(pyodbc.drivers())"` and use that exact name, with `+` instead of spaces.
- **The website says it cannot reach the server:** the backend is not running, or `NEXT_PUBLIC_API_URL` in `frontend/.env.local` is wrong (default `http://127.0.0.1:8000`). Restart `npm run dev` after changing it.
- **NGO cannot request food:** the administrator must verify the NGO first, and the NGO profile needs a storage capacity.
- **No recommendations:** the NGO and the donor listing both need latitude and longitude, and the listing must be within 25 km.

## Changing the look of the website
- **Colours and fonts:** `frontend/tailwind.config.js` (cream, terracotta, lavender, mustard, olive, plum). The fonts (Fraunces and DM Sans) load from Google Fonts, so the first visit needs internet; without it the site falls back to Georgia and the system font.
- **Pictures:** every illustration is drawn as inline SVG in `frontend/components/Illustrations.js`, so no image files are needed. To use real photos, put them in `frontend/public/images/` and replace the illustration components with `<img src="/images/your-photo.jpg" alt="..." />`.
- **Landing page:** `frontend/app/page.js`. Login and register share the layout in `frontend/components/AuthShell.js`.

## Upgrading an existing database (profile fields and dashboards)
If you ran the project before this update, add the new profile columns once:

    cd backend
    python -m app.migrate

(or run `backend/sql/migration_profile_fields.sql` in SSMS). Then run `python -m app.seed --demo` again to add
profile details and six months of demo donation history so the charts have something to show.
No new npm or pip packages are needed.

## Photos
The website shows real photographs (Unsplash licence) loaded from the internet. To use your own pictures instead,
save them as `frontend/public/images/bakery.jpg`, `restaurant.jpg`, `meal.jpg`, `produce.jpg`, `volunteers.jpg`,
`packing.jpg`, `distribution.jpg`, `truck.jpg` - they are used automatically whenever the online photo cannot load.

## Your own profile pictures and animations

- Every restaurant, NGO and admin can upload a **profile picture** and a **cover photo** on the Profile page (JPEG/PNG/WebP, up to 1.5 MB after resizing). The demo food photos stay as the default until you upload your own, and you can remove yours to go back to them.
- Existing databases need one extra step so the new picture columns exist: from the `backend` folder run `python -m app.migrate`.
- The landing page hero is a photo slideshow (auto-advances every 6.5 s, pauses on hover, arrows, dots, swipe on phones). Edit the slides in `frontend/components/HeroSlider.js`.
- Animations (scroll reveal, count-up numbers, chart draw-in, button hover) switch off automatically for visitors who enable "reduce motion" in their system.

## Opening the right folder

Unzip the download. The top folder is `shareplate_project`, containing `backend` and `frontend`. In File Explorer open that folder, click the address bar, type `powershell` and press Enter. Then `cd backend` (or `cd frontend`) as needed, or open `shareplate_project` in VS Code and use Terminal > New Terminal.

## Running on several devices (phones, tablets, other laptops)

1. Put every device on the same Wi-Fi/network as the computer that runs SharePlate.
2. Find that computer's IP address: Windows `ipconfig` (IPv4 Address, e.g. 192.168.1.20); Mac/Linux `ip addr` or `ifconfig`.
3. Start the backend so it listens on the network, not only on localhost:
   `uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload`
4. Start the frontend (it now listens on the network by default): `npm run dev`
5. On any device open `http://192.168.1.20:3000` (use your own IP). The site finds the API by itself at the same IP on port 8000, so nothing needs editing when the IP changes.
6. If a device cannot connect, allow ports 3000 and 8000 in the Windows firewall (a prompt usually appears the first time) .

Notes: the backend accepts requests from localhost and from private network addresses (192.168.x.x, 10.x.x.x, 172.16-31.x.x). For a real public server, set `CORS_ORIGINS_EXTRA=https://your-site` in `backend/.env` and `NEXT_PUBLIC_API_URL=https://your-api` in `frontend/.env.local`. The layout adapts from 320 px phones to wide desktop screens (sidebar becomes a menu on small screens).

## Open it from ANY network / different IPs (one address for everything)

The frontend now forwards every `/api/...` call to the backend itself (see `frontend/next.config.js`). So you only have to expose ONE address - the website on port 3000. The backend can stay on `127.0.0.1:8000` and never needs to be public. This replaces the two-port setup above: you no longer need `--host 0.0.0.0` for the backend or the firewall rule for port 8000.

### Fastest: a temporary public link (demo, no hosting)
1. Start the backend (`uvicorn app.main:app --port 8000`) and the frontend (`npm run dev`).
2. Install Cloudflare Tunnel (`cloudflared`) or ngrok and run one of:
   `cloudflared tunnel --url http://localhost:3000`   or   `ngrok http 3000`
3. It prints a public `https://....` address. Open it from any phone/laptop on any network. The link lasts while your computer and the tunnel stay running.

### Permanent: host it
- Backend (FastAPI): deploy on Render / Railway / Fly.io with start command `uvicorn app.main:app --host 0.0.0.0 --port $PORT`, and set `DATABASE_URL` (Postgres recommended; SQLite files are wiped on free hosts) and `SECRET_KEY`. Run `python -m app.seed` once if you want demo data.
- Frontend (Next.js): deploy on Vercel with root directory `frontend` and the environment variable `BACKEND_URL=https://your-backend-address`. Nothing else is needed (no CORS changes, because the browser only talks to the Vercel address).

## Step-by-step deployment (Render + Vercel)

See `DEPLOY.md`.


## Upgrading to the newest version (codes, food safety, password resets, audit log)
New tables and columns are created automatically on the first request. To do it by hand:

- PostgreSQL / Neon / SQLite: `cd backend` then `python -m app.migrate`
- SQL Server: run `backend/sql/migration_reviews.sql` and then `backend/sql/migration_features.sql` in SSMS

Notes:
- Old NGO pickups get a 4-digit code the first time the NGO opens its requests page.
- The map loads Leaflet and the map tiles from the internet, so it needs a connection.
- With Neon's free plan the database sleeps when idle; open the site a minute before a demo.
