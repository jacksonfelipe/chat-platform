# Minimal FastAPI skeleton (alternative)
from fastapi import FastAPI, Request
app = FastAPI()

@app.get("/v1/health")
async def health():
    return {"ok": True}

@app.post("/v1/chat/session")
async def create_session(payload: dict):
    return {"session_id": f"sess_{__import__('time').time()}", "websocket_url": "ws://..."}