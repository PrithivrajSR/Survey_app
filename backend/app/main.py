"""BloomSurvey API.

Run from the backend/ folder:
    uvicorn app.main:app --reload --host 0.0.0.0
Interactive docs: http://localhost:8000/docs
"""

from fastapi import APIRouter, FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.routers import health

settings = get_settings()

app = FastAPI(
    title="BloomSurvey API",
    version="0.1.0",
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
api.include_router(health.router)
app.include_router(api)
