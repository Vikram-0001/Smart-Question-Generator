"""
Unified startup script — runs both SmartQGen Backend (FastAPI) and Frontend (Vite)
with a single command: `python run.py`
"""
import os
import sys
import time
import signal
import shutil
import subprocess
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
FRONTEND_DIR = BASE_DIR / "frontend"

sys.path.insert(0, str(BASE_DIR))


def main():
    from backend.config import settings

    backend_only = "--backend-only" in sys.argv

    print(f"""
╔══════════════════════════════════════════════════════╗
║        SmartQGen — AI Question Generator             ║
║        Version: {settings.APP_VERSION:<36} ║
╠══════════════════════════════════════════════════════╣
║  Backend API:  http://localhost:{settings.PORT:<21} ║
║  API Docs:     http://localhost:{settings.PORT}/api/docs{' ' * 12} ║
║  Frontend App: http://localhost:3000                 ║
║  Press Ctrl+C to stop both servers                   ║
╚══════════════════════════════════════════════════════╝
""")

    processes = []

    # 1. Start Backend (FastAPI + Uvicorn)
    backend_cmd = [
        sys.executable,
        "-m",
        "uvicorn",
        "backend.main:app",
        "--host",
        settings.HOST,
        "--port",
        str(settings.PORT),
    ]
    if settings.DEBUG:
        backend_cmd.append("--reload")

    print("[SmartQGen] Starting backend server...")
    backend_proc = subprocess.Popen(backend_cmd, cwd=str(BASE_DIR))
    processes.append(backend_proc)

    # 2. Start Frontend (Vite dev server)
    if not backend_only:
        npm_cmd = shutil.which("npm") or ("npm.cmd" if os.name == "nt" else "npm")
        if not (FRONTEND_DIR / "node_modules").exists():
            print("[SmartQGen] WARNING: frontend/node_modules not found.")
            print("[SmartQGen] Run `cd frontend && npm install` first if frontend fails to start.")

        print("[SmartQGen] Starting frontend dev server...")
        frontend_proc = subprocess.Popen(
            [npm_cmd, "run", "dev"],
            cwd=str(FRONTEND_DIR),
            shell=(os.name == "nt"),
        )
        processes.append(frontend_proc)

    def shutdown(signum=None, frame=None):
        print("\n[SmartQGen] Shutting down servers...")
        for proc in processes:
            if proc.poll() is None:
                try:
                    if os.name == "nt":
                        subprocess.run(
                            ["taskkill", "/F", "/T", "/PID", str(proc.pid)],
                            stdout=subprocess.DEVNULL,
                            stderr=subprocess.DEVNULL,
                        )
                    else:
                        proc.terminate()
                except Exception:
                    pass
        sys.exit(0)

    signal.signal(signal.SIGINT, shutdown)
    signal.signal(signal.SIGTERM, shutdown)

    try:
        while True:
            for proc in processes:
                ret = proc.poll()
                if ret is not None:
                    print(f"[SmartQGen] Process exited with code {ret}. Stopping...")
                    shutdown()
            time.sleep(1)
    except KeyboardInterrupt:
        shutdown()


if __name__ == "__main__":
    main()
