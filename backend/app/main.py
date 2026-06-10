from fastapi import FastAPI, Query
from fastapi.middleware.cors import CORSMiddleware

from .system import get_processes, get_services, get_system_snapshot


app = FastAPI(title="InterfaceLinux API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/api/system")
def system_snapshot() -> dict:
    return get_system_snapshot()


@app.get("/api/processes")
def processes(limit: int = Query(default=8, ge=1, le=50)) -> list[dict]:
    return get_processes(limit=limit)


@app.get("/api/services")
def services(limit: int = Query(default=12, ge=1, le=80)) -> dict:
    return get_services(limit=limit)

