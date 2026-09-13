from __future__ import annotations

import os
from pathlib import Path


BASE_DIR = Path(__file__).resolve().parents[2]
DEFAULT_COMMAND_ROOT = Path(os.getenv("INTERFACELINUX_COMMAND_ROOT", Path.home()))
DEPLOYMENTS_DIR = Path(os.getenv("INTERFACELINUX_DEPLOYMENTS_DIR", BASE_DIR / "deployments"))

ENABLE_TERMINAL = os.getenv("INTERFACELINUX_ENABLE_TERMINAL") == "1"
ENABLE_DEPLOY = os.getenv("INTERFACELINUX_ENABLE_DEPLOY") == "1"
ALLOW_ANY_WORKDIR = os.getenv("INTERFACELINUX_ALLOW_ANY_WORKDIR") == "1"

MAX_TERMINAL_TIMEOUT = int(os.getenv("INTERFACELINUX_MAX_TERMINAL_TIMEOUT", "120"))
MAX_DEPLOY_TIMEOUT = int(os.getenv("INTERFACELINUX_MAX_DEPLOY_TIMEOUT", "900"))


def resolved_command_root() -> Path:
    return DEFAULT_COMMAND_ROOT.expanduser().resolve()


def resolved_deployments_dir() -> Path:
    return DEPLOYMENTS_DIR.expanduser().resolve()

