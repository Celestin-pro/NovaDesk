from __future__ import annotations

import os
import shutil
import subprocess
import time
from pathlib import Path
from typing import Any

from . import settings


DANGEROUS_PATTERNS = [
    "rm -rf /",
    "rm -rf /*",
    "mkfs",
    "dd if=",
    "shutdown",
    "poweroff",
    "reboot",
    "init 0",
    "chmod -R 777 /",
    "chown -R",
]


def terminal_status() -> dict[str, Any]:
    root = settings.resolved_command_root()

    return {
        "enabled": settings.ENABLE_TERMINAL,
        "workdirRoot": str(root),
        "allowAnyWorkdir": settings.ALLOW_ANY_WORKDIR,
        "maxTimeout": settings.MAX_TERMINAL_TIMEOUT,
        "dangerousPatterns": DANGEROUS_PATTERNS,
    }


def _is_inside(child: Path, parent: Path) -> bool:
    try:
        child.relative_to(parent)
        return True
    except ValueError:
        return False


def resolve_workdir(cwd: str | None) -> Path:
    root = settings.resolved_command_root()
    requested = Path(cwd).expanduser() if cwd else root
    resolved = requested.resolve()

    if not resolved.exists() or not resolved.is_dir():
        raise ValueError(f"workdir does not exist: {resolved}")

    if not settings.ALLOW_ANY_WORKDIR and not _is_inside(resolved, root):
        raise ValueError(f"workdir must stay inside {root}")

    return resolved


def _contains_dangerous_pattern(command: str) -> str | None:
    lowered = command.lower()
    for pattern in DANGEROUS_PATTERNS:
        if pattern in lowered:
            return pattern
    return None


def run_shell_command(
    command: str,
    cwd: str | None = None,
    timeout: int = 10,
    allow_dangerous: bool = False,
    require_terminal_enabled: bool = True,
    max_timeout: int | None = None,
) -> dict[str, Any]:
    command = command.strip()
    if not command:
        return {"ok": False, "message": "empty command"}

    if require_terminal_enabled and not settings.ENABLE_TERMINAL:
        return {
            "ok": False,
            "message": "terminal execution is disabled",
            "hint": "set INTERFACELINUX_ENABLE_TERMINAL=1 before starting the backend",
        }

    blocked_pattern = _contains_dangerous_pattern(command)
    if blocked_pattern and not allow_dangerous:
        return {
            "ok": False,
            "message": f"blocked dangerous pattern: {blocked_pattern}",
        }

    timeout_limit = max_timeout or settings.MAX_TERMINAL_TIMEOUT
    safe_timeout = max(1, min(int(timeout), timeout_limit))

    try:
        workdir = resolve_workdir(cwd)
    except ValueError as error:
        return {"ok": False, "message": str(error)}

    shell_executable = "/bin/bash" if os.name != "nt" and shutil.which("bash") else None
    started = time.monotonic()

    try:
        result = subprocess.run(
            command,
            cwd=workdir,
            capture_output=True,
            check=False,
            executable=shell_executable,
            shell=True,
            text=True,
            timeout=safe_timeout,
        )
    except subprocess.TimeoutExpired as error:
        return {
            "ok": False,
            "command": command,
            "cwd": str(workdir),
            "exitCode": None,
            "stdout": error.stdout or "",
            "stderr": error.stderr or "",
            "durationMs": int((time.monotonic() - started) * 1000),
            "message": f"command timed out after {safe_timeout}s",
        }
    except OSError as error:
        return {
            "ok": False,
            "command": command,
            "cwd": str(workdir),
            "exitCode": None,
            "stdout": "",
            "stderr": str(error),
            "durationMs": int((time.monotonic() - started) * 1000),
            "message": "command failed to start",
        }

    return {
        "ok": result.returncode == 0,
        "command": command,
        "cwd": str(workdir),
        "exitCode": result.returncode,
        "stdout": result.stdout,
        "stderr": result.stderr,
        "durationMs": int((time.monotonic() - started) * 1000),
        "message": "command completed",
    }

