"""BloomSurvey API.

Run from the backend/ folder:
    uvicorn app.main:app --reload --host 0.0.0.0
Interactive docs: http://localhost:8000/docs
"""

from fastapi import APIRouter, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.config import get_settings
from app.routers import (
    activity,
    admin,
    analytics,
    auth,
    company_surveys,
    health,
    notifications,
    participation,
    profiles,
    reviews,
    rewards,
    support,
)
from app.uploads import URL_PREFIX, ensure_upload_dir

settings = get_settings()

app = FastAPI(
    title="BloomSurvey API",
    version="0.2.0",
    # Hide the interactive docs once deployed for real.
    docs_url=None if settings.is_production else "/docs",
    redoc_url=None,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=False,  # we send a Bearer token, not cookies
    allow_methods=["*"],
    allow_headers=["*"],
)

api = APIRouter(prefix="/api/v1")
for module in (
    health,
    auth,
    company_surveys,
    participation,
    reviews,
    rewards,
    profiles,
    notifications,
    support,
    analytics,
    activity,
    admin,
):
    api.include_router(module.router)
app.include_router(api)

# Uploaded logos, avatars and GST documents.
app.mount(URL_PREFIX, StaticFiles(directory=ensure_upload_dir()), name="uploads")
