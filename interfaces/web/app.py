"""
FastAPI application entry point for the local web UI.
"""

from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from .routes import router

app = FastAPI(
    title="BeforEnter",
    description=(
        "Web review console for bilingual (EN/ZH) sensitive-content detection, "
        "visible review, and reversible redaction before text is sent to an AI."
    ),
    version="0.2.0",
)

# The MV3 browser extension calls the local API from content/background
# scripts; CORS is relaxed for local use only and must be tightened in production.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router, prefix="/api")

static_dir = Path(__file__).parent / "static"
app.mount("/", StaticFiles(directory=str(static_dir), html=True), name="static")
