import logging

from dotenv import load_dotenv
from livekit.agents import WorkerOptions, cli

from agent import entrypoint

load_dotenv()
logging.basicConfig(level=logging.INFO)

if __name__ == "__main__":
    cli.run_app(WorkerOptions(entrypoint_fnc=entrypoint))
