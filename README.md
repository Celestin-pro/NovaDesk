# InterfaceLinux

Interface graphique locale pour Debian avec un frontend React et une API Python.

## Architecture

- `frontend/` contient l'application React lancee avec Vite.
- `backend/` contient l'API FastAPI qui expose les informations systeme.
- `deployments/` contient les manifests JSON des applications deployables.
- Les actions sensibles sont verrouillees par defaut: terminal et deploiements doivent etre actives explicitement au demarrage.

## Lancement sur Debian

Installer les outils:

```bash
sudo apt update
sudo apt install -y python3 python3-venv python3-pip nodejs npm
```

Lancer le backend:

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt
uvicorn app.main:app --reload --app-dir backend
```

Activer le terminal et les deploiements:

```bash
INTERFACELINUX_ENABLE_TERMINAL=1 \
INTERFACELINUX_ENABLE_DEPLOY=1 \
uvicorn app.main:app --reload --app-dir backend
```

Limiter les commandes a un dossier precis:

```bash
INTERFACELINUX_COMMAND_ROOT=/opt/interface-linux \
INTERFACELINUX_ENABLE_TERMINAL=1 \
uvicorn app.main:app --reload --app-dir backend
```

Dans un second terminal, lancer le frontend:

```bash
cd frontend
npm install
npm run dev -- --host 0.0.0.0
```

Puis ouvrir l'adresse affichee par Vite, en general `http://localhost:5173`.

## Terminal

Le terminal execute des commandes shell non interactives avec un timeout. Par defaut, le dossier de travail doit rester dans `INTERFACELINUX_COMMAND_ROOT`, qui vaut le dossier home de l'utilisateur si la variable n'est pas definie.

Variables utiles:

- `INTERFACELINUX_ENABLE_TERMINAL=1`: active l'execution de commandes.
- `INTERFACELINUX_COMMAND_ROOT=/chemin`: limite les repertoires accessibles par le terminal.
- `INTERFACELINUX_ALLOW_ANY_WORKDIR=1`: autorise les dossiers hors de la racine configuree.
- `INTERFACELINUX_MAX_TERMINAL_TIMEOUT=120`: timeout maximum en secondes.

## Deploiements

Un deploiement est un fichier JSON dans `deployments/`. Exemple:

```json
{
  "id": "mon-app",
  "name": "Mon app",
  "workdir": "/opt/interface-linux/apps/mon-app",
  "timeout": 300,
  "allowDangerous": false,
  "commands": [
    "git pull --ff-only",
    "npm install",
    "npm run build",
    "sudo systemctl restart mon-app"
  ]
}
```

Variables utiles:

- `INTERFACELINUX_ENABLE_DEPLOY=1`: active l'execution des manifests.
- `INTERFACELINUX_DEPLOYMENTS_DIR=/chemin`: change le dossier des manifests.
- `INTERFACELINUX_MAX_DEPLOY_TIMEOUT=900`: timeout maximum par commande de deploiement.

## Developpement Windows

PowerShell peut bloquer `npm.ps1`. Dans ce cas, utiliser `npm.cmd`:

```powershell
cd frontend
npm.cmd install
npm.cmd run dev
```

Le backend cible Debian. Les endpoints restent utilisables sur d'autres OS, mais `systemctl` ne renverra des services que sur une machine Linux avec systemd.
