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
    description="Local sensitive data detection and redaction before sending to AI",
    version="0.1.0",
)

# 浏览器扩展（MV3）从 content/background 调本机 API；仅本地场景放宽，生产需收紧。
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router, prefix="/api")

static_dir = Path(__file__).parent / "static"
app.mount("/", StaticFiles(directory=str(static_dir), html=True), name="static")
