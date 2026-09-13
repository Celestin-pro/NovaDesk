from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from . import settings
from .terminal import run_shell_command


def deployment_status() -> dict[str, Any]:
    return {
        "enabled": settings.ENABLE_DEPLOY,
        "directory": str(settings.resolved_deployments_dir()),
        "maxTimeout": settings.MAX_DEPLOY_TIMEOUT,
    }


def _manifest_files() -> list[Path]:
    directory = settings.resolved_deployments_dir()
    if not directory.exists():
        return []
    return sorted(directory.glob("*.json"))


def _load_manifest(path: Path) -> dict[str, Any] | None:
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return None

    commands = data.get("commands")
    if not isinstance(commands, list) or not all(isinstance(item, str) for item in commands):
        return None

    deployment_id = data.get("id") or path.stem
    return {
        "id": str(deployment_id),
        "name": str(data.get("name") or deployment_id),
        "description": str(data.get("description") or ""),
        "workdir": str(data.get("workdir") or settings.resolved_command_root()),
        "timeout": int(data.get("timeout") or 300),
        "allowDangerous": bool(data.get("allowDangerous") or False),
        "commands": commands,
        "manifest": str(path),
    }


def list_deployments() -> dict[str, Any]:
    deployments = [
        deployment
        for deployment in (_load_manifest(path) for path in _manifest_files())
        if deployment is not None
    ]

    return {
        **deployment_status(),
        "deployments": deployments,
    }


def find_deployment(deployment_id: str) -> dict[str, Any] | None:
    for deployment in list_deployments()["deployments"]:
        if deployment["id"] == deployment_id:
            return deployment
    return None


def run_deployment(deployment_id: str) -> dict[str, Any]:
    if not settings.ENABLE_DEPLOY:
        return {
            "ok": False,
            "message": "deployment execution is disabled",
            "hint": "set INTERFACELINUX_ENABLE_DEPLOY=1 before starting the backend",
            "results": [],
        }

    deployment = find_deployment(deployment_id)
    if deployment is None:
        return {"ok": False, "message": "deployment not found", "results": []}

    results: list[dict[str, Any]] = []
    for command in deployment["commands"]:
        result = run_shell_command(
            command=command,
            cwd=deployment["workdir"],
            timeout=deployment["timeout"],
            allow_dangerous=deployment["allowDangerous"],
            require_terminal_enabled=False,
            max_timeout=settings.MAX_DEPLOY_TIMEOUT,
        )
        results.append(result)

        if not result["ok"]:
            break

    return {
        "ok": all(result["ok"] for result in results),
        "deployment": deployment,
        "results": results,
        "message": "deployment completed" if all(result["ok"] for result in results) else "deployment stopped",
    }

