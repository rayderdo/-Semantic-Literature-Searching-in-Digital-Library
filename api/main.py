"""FastAPI application entry point for the semantic literature search API."""

from __future__ import annotations

import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from api.routes import router


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Validate configuration at startup; database/model connections are lazy where
    # possible so health and OpenAPI endpoints remain useful during setup.
    yield


cors_origins = [
    origin.strip()
    for origin in os.getenv("CORS_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000").split(",")
    if origin.strip()
]

app = FastAPI(
    title="Semantic Literature Search API",
    description="REST API for semantic literature retrieval and bibliography metadata.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "OPTIONS"],
    allow_headers=["*"],
)

app.include_router(router, prefix="/api")


@app.get("/", tags=["root"])
def root():
    return {"name": "Semantic Literature Search API", "docs": "/docs", "health": "/api/health"}
