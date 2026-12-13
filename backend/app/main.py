import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import CORS_ORIGINS, CORS_ORIGIN_REGEX
from app.controllers import (admin_controller, auth_controller, dashboard_controller, listing_controller,
                             match_controller, notification_controller, pickup_controller,
                             profile_controller, request_controller, review_controller)
from app.exceptions import AppException

logger = logging.getLogger("shareplate")

app = FastAPI(title="SharePlate API", description="Smart food allocation: donors, NGOs and administrators.")

app.add_middleware(CORSMiddleware, allow_origins=CORS_ORIGINS, allow_origin_regex=CORS_ORIGIN_REGEX, allow_credentials=True,
                   allow_methods=["*"], allow_headers=["*"])


@app.on_event("startup")
def add_missing_columns():
    """Older databases get any new columns (such as the food photo) automatically."""
    try:
        from app.migrate import migrate
        migrate()
    except Exception:  # never stop the server because of this; run `python -m app.migrate` to see why
        logger.exception("Automatic database update failed")


# ---- central error handling (FR-59, FR-60, FR-61) ----
@app.exception_handler(AppException)
async def handle_app_exception(request: Request, exc: AppException):
    return JSONResponse(status_code=exc.status_code,
                        content={"error": exc.code, "message": exc.message, "details": exc.details})


@app.exception_handler(RequestValidationError)
async def handle_request_validation(request: Request, exc: RequestValidationError):
    first = exc.errors()[0]
    field = ".".join(str(p) for p in first["loc"] if p != "body")
    return JSONResponse(status_code=422, content={
        "error": "ValidationError", "message": f"Invalid value for '{field}': {first['msg']}",
        "details": {"field": field}})


@app.exception_handler(Exception)
async def handle_unexpected(request: Request, exc: Exception):
    logger.exception("Unhandled error on %s %s", request.method, request.url.path)
    return JSONResponse(status_code=500, content={
        "error": "ServerError", "message": "Something went wrong. Please try again.", "details": {}})


for module in (auth_controller, profile_controller, listing_controller, match_controller,
               request_controller, pickup_controller, notification_controller,
               dashboard_controller, admin_controller, review_controller):
    app.include_router(module.router)


@app.get("/health")
@app.get("/api/health")   # the hosted site only forwards /api/... to the backend
def health():
    return {"status": "ok"}
