from pathlib import Path
import threading
import time
import webbrowser

import uvicorn
import os


from main import app


# Directory containing this script
BASE_DIR = Path(__file__).resolve().parent

# Local development certificates
CERT_FILE = BASE_DIR / "dev_certs" / "localhost.crt"
KEY_FILE = BASE_DIR / "dev_certs" / "localhost.key"

# Development HTTPS address
DEV_URL = "https://localhost:8000"


def start_server():
    uvicorn.run(
        app,
        host="127.0.0.1",
        port=8000,
        ssl_certfile=str(CERT_FILE),
        ssl_keyfile=str(KEY_FILE),
    )


threading.Thread(
    target=start_server,
    daemon=True
).start()

time.sleep(3)

webbrowser.open(DEV_URL)

while True:
    time.sleep(1)