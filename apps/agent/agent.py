import json
import logging
import os
from pathlib import Path

from livekit.agents import Agent, AgentSession, AutoSubscribe, JobContext, WorkerOptions, cli
from livekit.plugins import google

logger = logging.getLogger(__name__)

SYSTEM_PROMPT = (Path(__file__).parent / "prompts" / "system.md").read_text()
GEMINI_LIVE_MODEL = os.getenv("GEMINI_LIVE_MODEL", "gemini-2.5-flash-native-audio-preview-12-2025")
GEMINI_LIVE_VOICE = os.getenv("GEMINI_LIVE_VOICE", "Achernar")


async def entrypoint(ctx: JobContext):
    await ctx.connect(auto_subscribe=AutoSubscribe.AUDIO_ONLY)

    session = AgentSession(
        llm=google.beta.realtime.RealtimeModel(model=GEMINI_LIVE_MODEL, voice=GEMINI_LIVE_VOICE),
    )

    await session.start(
        Agent(instructions=SYSTEM_PROMPT),
        room=ctx.room,
    )
    logger.info("AIVA agent started")

    # allow_interruptions=False: tránh câu chào bị cắt ngang bởi tạp âm mic ngay lúc user vừa kết nối
    # await ở đây chờ tới khi audio chào phát xong hẳn (SpeechHandle.__await__ chờ wait_for_playout())
    await session.generate_reply(
        instructions="Greet the user briefly and introduce yourself as AIVA.",
        allow_interruptions=False,
    )

    # Báo cho frontend biết đã chào xong, an toàn để bật mic mà không mất câu nói đầu của user
    await ctx.room.local_participant.publish_data(
        json.dumps({"type": "greeting_done"}),
        reliable=True,
        topic="agent-status",
    )


if __name__ == "__main__":
    cli.run_app(WorkerOptions(entrypoint_fnc=entrypoint))
