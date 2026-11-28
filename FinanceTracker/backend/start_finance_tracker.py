import webbrowser
import subprocess

subprocess.Popen(
    [
        "uvicorn",
        "main:app"
    ]
)

webbrowser.open(
    "http://127.0.0.1:8000"
)