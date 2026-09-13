from __future__ import annotations

from fastapi import FastAPI, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from .deployments import list_deployments, run_deployment
from .system import get_processes, get_services, get_system_snapshot
from .terminal import run_shell_command, terminal_status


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


class TerminalCommand(BaseModel):
    command: str = Field(min_length=1, max_length=2000)
    cwd: str | None = None
    timeout: int = Field(default=10, ge=1, le=120)
    allowDangerous: bool = False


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


@app.get("/api/terminal/status")
def terminal() -> dict:
    return terminal_status()


@app.post("/api/terminal/execute")
def execute_terminal_command(payload: TerminalCommand) -> dict:
    return run_shell_command(
        command=payload.command,
        cwd=payload.cwd,
        timeout=payload.timeout,
        allow_dangerous=payload.allowDangerous,
    )


@app.get("/api/deployments")
def deployments() -> dict:
    return list_deployments()


@app.post("/api/deployments/{deployment_id}/run")
def execute_deployment(deployment_id: str) -> dict:
    return run_deployment(deployment_id)
