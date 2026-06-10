# InterfaceLinux

Interface graphique locale pour Debian avec un frontend React et une API Python.

## Architecture

- `frontend/` contient l'application React lancee avec Vite.
- `backend/` contient l'API FastAPI qui expose les informations systeme.
- Les actions sensibles restent absentes dans cette premiere base: l'API lit l'etat de la machine, les processus et les services systemd.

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

Dans un second terminal, lancer le frontend:

```bash
cd frontend
npm install
npm run dev -- --host 0.0.0.0
```

Puis ouvrir l'adresse affichee par Vite, en general `http://localhost:5173`.

## Developpement Windows

PowerShell peut bloquer `npm.ps1`. Dans ce cas, utiliser `npm.cmd`:

```powershell
cd frontend
npm.cmd install
npm.cmd run dev
```

Le backend cible Debian. Les endpoints restent utilisables sur d'autres OS, mais `systemctl` ne renverra des services que sur une machine Linux avec systemd.

