from main import app

import threading
import time
import webbrowser
import uvicorn


def start_server():

    uvicorn.run(
        app,
        host="127.0.0.1",
        port=8000
    )


threading.Thread(
    target=start_server,
    daemon=True
).start()

time.sleep(3)

webbrowser.open(
    "http://127.0.0.1:8000"
)

while True:
    time.sleep(1)