# SharePlate - Smart Food Allocation Website

A web platform that connects food donors with NGOs. Donors publish surplus food, NGOs get a ranked list of the donations that suit them best, and the system makes sure food is never over-allocated.

## Features
- Three roles: **Donor**, **NGO** and **Administrator**, with secure login (bcrypt password hashing, JWT sessions, role-based access, lockout after 5 failed logins)
- Food listings with expiry handling and server-side validation
- **Smart matching:** ranks donations by distance (Haversine), expiry urgency, quantity and storage capacity
- Donation requests with a safe approval step (database transaction + row lock, so quantity can never go below zero)
- Pickup tracking (Scheduled, Ready, Collected, Cancelled) with allowed status transitions only
- Notifications (the website checks for new ones every 15 seconds) and expiry reminders
- Impact dashboard: donations, boxes distributed, NGOs served, estimated meals
- Role dashboards with charts (monthly trend, category mix, status donuts, storage and success-rate rings, top donors/NGOs, recent activity) and a sidebar layout
- Profile pages for restaurants, NGOs and administrators: cover photo, about text, contact details, opening hours, live statistics
- Admin panel: verify NGOs, review reported listings, remove listings, deactivate users
- Show/hide (eye) button on every password box, and a Change password card on the profile page (`POST /api/auth/change-password`)
- A public landing page with real food photography and live impact numbers (`GET /api/impact`) and a warm, responsive design that works on phones
- **Ratings and reports:** after a collected pickup, donor and NGO rate each other (1-5 stars, comment, optional report to the admin)
- **Pickup confirmation code:** the NGO sees a 4-digit code; the donor types it to mark food "Collected" (5 wrong tries issue a new code)
- **Food safety details:** halal, vegetarian, allergens, packaging, keep refrigerated; NGOs can filter on them
- **Food map** for NGOs (OpenStreetMap + Leaflet) showing nearby listings
- **Impact certificate** for donors (print or save as PDF)
- **Repeat** a past listing in one click
- **Forgot password:** the user asks, the admin issues a temporary password (shown once)
- Admin extras: search, paging, CSV export, and an audit log of admin actions
- Central error handling: clear messages for every mistake, and the server never crashes

## Technology
- Frontend: Next.js 14 (React), Tailwind CSS
- Backend: Python, FastAPI, SQLAlchemy
- Database: Neon PostgreSQL when hosted (Vercel); SQL Server Express or SQLite for local development
- Tests: Pytest (35 tests)
- Version control: Git and GitHub

## Project structure
```
backend/
  app/
    models/         domain classes (User hierarchy, FoodListing, DonationRequest, matching strategies, notifications)
    repositories/   database queries
    services/       business rules
    controllers/    API routes
    exceptions/     custom exceptions
    main.py         application and central error handler
    seed.py         creates the first administrator and demo data
  sql/schema.sql    SQL Server database script
  tests/            Pytest tests
frontend/           Next.js website
```

## How to run
See **HOW_TO_RUN.md** for the full step-by-step instructions.

## Database setup
Open `backend/sql/schema.sql` in SQL Server Management Studio and run it. It creates the `shareplate` database and its 8 tables.

## Screenshots
Add screenshots of the running website here.

## Members
- Adina Eric Gill (09-131242-009)
- Jaweriya (09-131242-035)

## Course
Software Construction (SEL-311), Fall 2026, Bahria University Islamabad. Instructor: Engr. Saad Mazhar Khan.
