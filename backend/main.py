import asyncio
import json
import os
import time
import uuid
from typing import Any, Dict, Optional

from fastapi import FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

# Celery is bypassed so the API runs natively on Windows without Docker/Redis.
from parser import parse_json_to_nodes
from gemini_service import generate_mermaid_from_nodes

MAX_INPUT_BYTES = 500 * 1024
JOB_TIMEOUT_S = 15.0
JOB_TTL_S = 60 * 60          # finished jobs are forgotten after an hour
MAX_JOBS = 1000              # hard cap so the in-memory store can't grow without bound

app = FastAPI(title="JellyFlow API", version="1.1")

# Explicit origin allow-list (comma separated). Credentials are never needed: the API is cookie-less,
# and `allow_origins=["*"]` + `allow_credentials=True` made Starlette reflect *any* origin.
_default_origins = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173"
ALLOWED_ORIGINS = [o.strip() for o in os.getenv("ALLOWED_ORIGINS", _default_origins).split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_origin_regex=r"https?://(localhost|127\.0\.0\.1)(:\d+)?",
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


class GenerateFlowRequest(BaseModel):
    json_input: str
    options: Dict[str, Any] = Field(default_factory=lambda: {"direction": "TD"})


# In-memory job store (replaces Redis for local testing)
JOBS: Dict[str, Dict[str, Any]] = {}
# Strong references to background tasks so asyncio doesn't GC them mid-execution
BACKGROUND_TASKS: set = set()


def _set_job(job_id: str, status_: str, mermaid: Optional[str] = None, error: Optional[str] = None) -> None:
    JOBS[job_id] = {"status": status_, "mermaid_output": mermaid, "error": error, "updated": time.time()}


def _prune_jobs(now: Optional[float] = None) -> None:
    now = now or time.time()
    for jid in [j for j, v in JOBS.items() if v["status"] in ("complete", "failed") and now - v["updated"] > JOB_TTL_S]:
        JOBS.pop(jid, None)
    while len(JOBS) >= MAX_JOBS:
        JOBS.pop(next(iter(JOBS)))  # dicts keep insertion order: drop the oldest


async def background_process(job_id: str, json_string: str) -> None:
    try:
        _set_job(job_id, "processing")
        nodes = parse_json_to_nodes(json_string)
        print(f"[Job {job_id}] Parsed {len(nodes)} nodes", flush=True)
        # Offload the sync Gemini call to a thread with a hard timeout
        mermaid_code = await asyncio.wait_for(
            asyncio.to_thread(generate_mermaid_from_nodes, nodes),
            timeout=JOB_TIMEOUT_S,
        )
        _set_job(job_id, "complete", mermaid=mermaid_code)
    except asyncio.TimeoutError:
        _set_job(job_id, "failed", error=f"Job processing timed out after {int(JOB_TIMEOUT_S)} seconds.")
    except ValueError as exc:
        _set_job(job_id, "failed", error=str(exc))
    except Exception as exc:  # never leak internals to the client
        print(f"[Job {job_id}] ERROR: {type(exc).__name__}: {exc}", flush=True)
        _set_job(job_id, "failed", error="Unexpected error while generating the flowchart.")


@app.get("/")
async def root():
    return {
        "status": "online",
        "name": "JellyFlow API",
        "message": "JellyFlow backend is running! Open the web interface (default http://localhost:5173).",
        "docs_url": "/docs",
    }


@app.get("/health")
async def health():
    return {"status": "ok"}


@app.post("/generate-flow", status_code=status.HTTP_202_ACCEPTED)
async def generate_flow(request: GenerateFlowRequest):
    # Size check first: don't spend CPU parsing an oversized payload.
    if len(request.json_input.encode("utf-8")) > MAX_INPUT_BYTES:
        raise HTTPException(status_code=413, detail="File too large. Max size is 500KB.")
    if not request.json_input.strip():
        raise HTTPException(status_code=422, detail="JSON input is empty.")
    try:
        json.loads(request.json_input)
    except json.JSONDecodeError as exc:
        raise HTTPException(status_code=422, detail=f"Invalid JSON payload: {exc.msg} (line {exc.lineno}, col {exc.colno})")
    except RecursionError:
        raise HTTPException(status_code=422, detail="JSON is nested too deeply to process.")

    _prune_jobs()
    job_id = str(uuid.uuid4())
    _set_job(job_id, "pending")

    task = asyncio.create_task(background_process(job_id, request.json_input))
    BACKGROUND_TASKS.add(task)
    task.add_done_callback(BACKGROUND_TASKS.discard)

    return {"job_id": job_id, "status": "pending"}


@app.get("/job/{job_id}")
async def get_job_status(job_id: str):
    job = JOBS.get(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found or expired")
    return {
        "job_id": job_id,
        "status": job["status"],
        "mermaid_output": job.get("mermaid_output"),
        "error": job.get("error"),
    }


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host=os.getenv("HOST", "127.0.0.1"), port=int(os.getenv("PORT", "8002")))
