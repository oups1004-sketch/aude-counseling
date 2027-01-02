#!/usr/bin/env python3
"""Read-only host metrics; bind loopback and expose the fixed path through HTTPS."""
import hmac
import json
import os
import shutil
import subprocess
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import BoundedSemaphore

SLOTS = BoundedSemaphore(2)

TOKEN = os.environ.get("AUDE_METRICS_TOKEN", "")
if len(TOKEN) < 32:
    raise RuntimeError("Set AUDE_METRICS_TOKEN (at least 32 characters)")

def cpu_sample():
    with open("/proc/stat", encoding="ascii") as file:
        values = list(map(int, file.readline().split()[1:9]))
    return sum(values), values[3] + values[4]

def metrics():
    total1, idle1 = cpu_sample()
    time.sleep(0.15)
    total2, idle2 = cpu_sample()
    if total2 <= total1:
        raise RuntimeError("CPU sample unavailable")
    cpu = 100 * (1 - (idle2-idle1)/(total2-total1))
    with open("/proc/meminfo", encoding="ascii") as file:
        mem = {line.split(":")[0]: int(line.split()[1]) for line in file}
    disk = shutil.disk_usage("/")
    services = {}
    for service in ("aude-relay", "aude-payapp", "caddy"):
        proc = subprocess.run(["systemctl", "is-active", service], capture_output=True, text=True, timeout=2)
        status = proc.stdout.strip()
        if status in ("active", "inactive", "failed"):
            services[service] = status == "active"
    return {"cpu": round(max(0, min(100, cpu)), 2), "memory": round(100*(1-mem["MemAvailable"]/mem["MemTotal"]), 2), "disk": round(100*disk.used/disk.total, 2), "services": services}

class Handler(BaseHTTPRequestHandler):
    def setup(self):
        self.request.settimeout(5)
        super().setup()

    def do_GET(self):
        if self.path != "/metrics":
            self.send_error(404)
            return
        if not hmac.compare_digest(self.headers.get("Authorization", ""), "Bearer "+TOKEN):
            self.send_error(401)
            return
        if not SLOTS.acquire(blocking=False):
            self.send_error(503)
            return
        try:
            data = json.dumps(metrics()).encode()
        except Exception:
            self.send_error(503)
            return
        finally:
            SLOTS.release()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

if __name__ == "__main__":
    ThreadingHTTPServer(("127.0.0.1", 8795), Handler).serve_forever()

