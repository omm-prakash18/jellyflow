from celery import Celery
import os
from parser import parse_json_to_nodes
from gemini_service import generate_mermaid_from_nodes

REDIS_URL = os.getenv("REDIS_URL", "redis://redis:6379/0")

celery_app = Celery("jellyflow_tasks", broker=REDIS_URL, backend=REDIS_URL)

celery_app.conf.update(
    result_expires=3600, # FR-5.4: TTL 1 hour
)

@celery_app.task(bind=True, max_retries=2)
def process_json_task(self, json_string: str):
    """
    FR-5: Celery worker processes JSON and generates Mermaid asynchronously.
    """
    try:
        nodes = parse_json_to_nodes(json_string)
        mermaid_code = generate_mermaid_from_nodes(nodes)
        return {"status": "complete", "mermaid_output": mermaid_code}
    except Exception as exc:
        # FR-5.6: Retry on failure 
        raise self.retry(exc=exc, countdown=5)
