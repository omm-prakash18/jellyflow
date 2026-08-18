from fastapi import FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import json
import asyncio
import uuid
import sys
# We will bypass Celery here so it runs natively on your Windows without Docker/Redis!
from parser import parse_json_to_nodes
from gemini_service import generate_mermaid_from_nodes

app = FastAPI(title="JellyFlow API", version="1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class GenerateFlowRequest(BaseModel):
    json_input: str
    options: dict = {"direction": "TD"}

# Temporary In-Memory Job Store (replaces Redis for local Windows testing)
JOBS = {}
# Strong references to background tasks to prevent Python asyncio GC reaping
BACKGROUND_TASKS = set()

async def background_process(job_id: str, json_string: str):
    try:
        print(f"[Job {job_id}] Starting", flush=True)
        sys.stdout.flush()
        
        print(f"[Job {job_id}] Parsing JSON", flush=True)
        nodes = parse_json_to_nodes(json_string)
        print(f"[Job {job_id}] Parsed {len(nodes)} nodes", flush=True)
        
        # Offload sync Gemini API call to thread pool with a 15s hard timeout
        print(f"[Job {job_id}] Generating Mermaid", flush=True)
        mermaid_code = await asyncio.wait_for(
            asyncio.to_thread(generate_mermaid_from_nodes, nodes),
            timeout=15.0
        )
        
        print(f"[Job {job_id}] Got mermaid output (length: {len(mermaid_code)})", flush=True)
        JOBS[job_id] = {"status": "complete", "mermaid_output": mermaid_code, "error": None}
        print(f"[Job {job_id}] Job completed successfully", flush=True)
    except asyncio.TimeoutError:
        err_msg = "Job processing timed out after 15 seconds."
        print(f"[Job {job_id}] TIMEOUT ERROR: {err_msg}", flush=True)
        JOBS[job_id] = {"status": "failed", "mermaid_output": None, "error": err_msg}
    except Exception as exc:
        print(f"[Job {job_id}] ERROR: {str(exc)}", flush=True)
        import traceback
        traceback.print_exc(file=sys.stdout)
        sys.stdout.flush()
        JOBS[job_id] = {"status": "failed", "mermaid_output": None, "error": str(exc) or "Unknown processing error"}

@app.get("/")
async def root():
    return {
        "status": "online",
        "name": "JellyFlow API",
        "message": "JellyFlow backend is running! Access the web interface at http://localhost:5173",
        "frontend_url": "http://localhost:5173",
        "docs_url": "http://localhost:8002/docs"
    }

@app.post("/generate-flow", status_code=status.HTTP_202_ACCEPTED)
async def generate_flow(request: GenerateFlowRequest):
    try:
        json.loads(request.json_input)
    except json.JSONDecodeError as exc:
        raise HTTPException(status_code=422, detail=f"Invalid JSON payload: {exc.msg}")

    if len(request.json_input.encode('utf-8')) > 500 * 1024:
        raise HTTPException(status_code=413, detail="File too large. Max size is 500KB.")

    job_id = str(uuid.uuid4())
    JOBS[job_id] = {"status": "pending", "mermaid_output": None, "error": None}
    
    # Save a strong reference to the background task to avoid GC reaping mid-execution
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
        "error": job.get("error")
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8002)

