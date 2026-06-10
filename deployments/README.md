# Deployment manifests

Add one JSON file per application in this directory. Each manifest defines the commands that InterfaceLinux can run when deployment is enabled.

Deployment execution is disabled by default. Start the backend with:

```bash
INTERFACELINUX_ENABLE_DEPLOY=1 uvicorn app.main:app --reload --app-dir backend
```

Example fields:

- `id`: stable identifier used by the API.
- `name`: display name.
- `workdir`: directory where commands are executed.
- `timeout`: timeout per command, in seconds.
- `commands`: list of shell commands executed in order.
- `allowDangerous`: set to `true` only when a manifest needs commands normally blocked by the terminal guard.

