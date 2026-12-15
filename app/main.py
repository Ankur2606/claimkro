from pathlib import Path

from fastapi import FastAPI
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from .api.routes import WEB, router
from .db import SessionLocal, init_db
from .seed import seed

app = FastAPI(title="Stock register", description="Shelf photo to insured value to claim pack")
app.include_router(router)
app.mount("/static", StaticFiles(directory=str(WEB)), name="static")


@app.on_event("startup")
def startup():
    init_db()
    session = SessionLocal()
    try:
        seed(session)
    finally:
        session.close()
