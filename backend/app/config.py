import os
from dotenv import load_dotenv

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL")
SECRET_KEY = os.getenv("SECRET_KEY", "dev-secret-key-change-me")

# ---- Business settings (kept here so they are not hard-coded in the logic) ----
MAX_DISTANCE_KM = float(os.getenv("MAX_DISTANCE_KM", "25"))
URGENCY_WINDOW_HOURS = float(os.getenv("URGENCY_WINDOW_HOURS", "24"))
MATCH_WEIGHTS = {"distance": 0.35, "urgency": 0.35, "quantity": 0.20, "capacity": 0.10}
EXPIRY_REMINDER_HOURS = 2

# ---- Security settings ----
ACCESS_TOKEN_MINUTES = 60
MAX_FAILED_LOGINS = 5
LOCKOUT_MINUTES = 5

CORS_ORIGINS = ["http://localhost:3000", "http://127.0.0.1:3000"]
# Also accept the site opened from any device on the local network (192.168.x.x, 10.x.x.x, 172.16-31.x.x).
# Login uses a bearer token (no cookies), so this is safe for a home/lab network. For a public server,
# set CORS_ORIGINS_EXTRA in .env to your real site address and tighten this.
CORS_ORIGIN_REGEX = (r"^https?://(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+"
                     r"|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)(:\d+)?$")
CORS_ORIGINS += [o.strip() for o in os.getenv("CORS_ORIGINS_EXTRA", "").split(",") if o.strip()]
