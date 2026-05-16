"""
FastAPI application entry point for the local web UI.
"""

from pathlib import Path

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from .routes import router

app = FastAPI(
    title="BeforEnter",
    description="Local sensitive data detection and redaction before sending to AI",
    version="0.1.0",
)

app.include_router(router, prefix="/api")

static_dir = Path(__file__).parent / "static"
app.mount("/", StaticFiles(directory=str(static_dir), html=True), name="static")
