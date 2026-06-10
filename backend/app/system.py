from __future__ import annotations

import os
import platform
import shutil
import socket
import subprocess
import time
from datetime import datetime, timezone
from typing import Any

import psutil


def _bytes_payload(value: int, total: int | None = None) -> dict[str, float | int]:
    payload: dict[str, float | int] = {"bytes": value}
    if total:
        payload["percent"] = round((value / total) * 100, 1)
    return payload


def _load_average() -> list[float | None]:
    if hasattr(os, "getloadavg"):
        return [round(value, 2) for value in os.getloadavg()]
    return [None, None, None]


def _temperature_summary() -> dict[str, Any]:
    if not hasattr(psutil, "sensors_temperatures"):
        return {"available": False, "current": None}

    readings = psutil.sensors_temperatures(fahrenheit=False)
    values: list[float] = []
    for entries in readings.values():
        for entry in entries:
            if entry.current is not None:
                values.append(float(entry.current))

    if not values:
        return {"available": False, "current": None}

    return {"available": True, "current": round(max(values), 1)}


def get_system_snapshot() -> dict[str, Any]:
    boot_time = psutil.boot_time()
    memory = psutil.virtual_memory()
    disk = shutil.disk_usage("/")

    return {
        "hostname": socket.gethostname(),
        "platform": platform.platform(),
        "kernel": platform.release(),
        "architecture": platform.machine(),
        "python": platform.python_version(),
        "cpu": {
            "percent": psutil.cpu_percent(interval=0.2),
            "cores": psutil.cpu_count(logical=False) or 0,
            "threads": psutil.cpu_count(logical=True) or 0,
            "loadAverage": _load_average(),
        },
        "memory": {
            "total": memory.total,
            "used": memory.used,
            "available": memory.available,
            "percent": memory.percent,
        },
        "disk": {
            "total": disk.total,
            "used": disk.used,
            "free": disk.free,
            "percent": round((disk.used / disk.total) * 100, 1),
        },
        "temperature": _temperature_summary(),
        "uptimeSeconds": int(time.time() - boot_time),
        "bootedAt": datetime.fromtimestamp(boot_time, tz=timezone.utc).isoformat(),
        "collectedAt": datetime.now(timezone.utc).isoformat(),
    }


def get_processes(limit: int = 8) -> list[dict[str, Any]]:
    processes: list[dict[str, Any]] = []

    for process in psutil.process_iter(
        ["pid", "name", "username", "status", "cpu_percent", "memory_percent"]
    ):
        try:
            info = process.info
            processes.append(
                {
                    "pid": info.get("pid"),
                    "name": info.get("name") or "unknown",
                    "user": info.get("username") or "-",
                    "status": info.get("status") or "-",
                    "cpu": round(float(info.get("cpu_percent") or 0), 1),
                    "memory": round(float(info.get("memory_percent") or 0), 1),
                }
            )
        except (psutil.NoSuchProcess, psutil.AccessDenied, psutil.ZombieProcess):
            continue

    return sorted(processes, key=lambda item: (item["cpu"], item["memory"]), reverse=True)[
        :limit
    ]


def get_services(limit: int = 12) -> dict[str, Any]:
    if shutil.which("systemctl") is None:
        return {
            "available": False,
            "services": [],
            "message": "systemctl unavailable on this host",
        }

    command = [
        "systemctl",
        "list-units",
        "--type=service",
        "--state=running",
        "--no-legend",
        "--no-pager",
        "--plain",
    ]

    try:
        result = subprocess.run(
            command,
            capture_output=True,
            check=False,
            text=True,
            timeout=4,
        )
    except (OSError, subprocess.TimeoutExpired) as error:
        return {"available": False, "services": [], "message": str(error)}

    if result.returncode != 0:
        return {
            "available": False,
            "services": [],
            "message": result.stderr.strip() or "systemctl returned an error",
        }

    services: list[dict[str, str]] = []
    for line in result.stdout.splitlines():
        parts = line.split(None, 4)
        if len(parts) < 4:
            continue

        services.append(
            {
                "unit": parts[0],
                "load": parts[1],
                "active": parts[2],
                "state": parts[3],
                "description": parts[4] if len(parts) > 4 else "",
            }
        )

    return {"available": True, "services": services[:limit], "message": ""}

