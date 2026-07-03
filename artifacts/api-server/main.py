import os
import logging
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from database import create_tables
from routers import projects, assets, dashboard

logging.basicConfig(level=logging.INFO)

app = FastAPI(title="Multi-Agent AI Content Studio API", version="0.2.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(projects.router, prefix="/api")
app.include_router(assets.router, prefix="/api")
app.include_router(dashboard.router, prefix="/api")


@app.get("/api/healthz")
def health_check():
    return {"status": "ok"}


@app.get("/healthz")
def health_check_root():
    return {"status": "ok"}


@app.on_event("startup")
def on_startup():
    create_tables()


if __name__ == "__main__":
    import uvicorn
    port = int(os.environ.get("PORT", 8080))
    uvicorn.run("main:app", host="0.0.0.0", port=port, reload=False)
