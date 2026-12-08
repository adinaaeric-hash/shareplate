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
