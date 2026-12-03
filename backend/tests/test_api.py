import json
import time

from fastapi.testclient import TestClient

import main

import pytest


@pytest.fixture(scope="module", autouse=True)
def _client():
    # Context manager keeps the event loop alive so background jobs can finish.
    global client
    with TestClient(main.app) as c:
        client = c
        yield


client: TestClient


def _wait(job_id, timeout=10):
    end = time.time() + timeout
    while time.time() < end:
        body = client.get(f"/job/{job_id}").json()
        if body["status"] in ("complete", "failed"):
            return body
        time.sleep(0.05)
    raise AssertionError("job did not finish")


def test_health():
    assert client.get("/health").json() == {"status": "ok"}


def test_generate_flow_round_trip():
    r = client.post("/generate-flow", json={"json_input": json.dumps({"a": {"b": [1, 2]}})})
    assert r.status_code == 202
    body = _wait(r.json()["job_id"])
    assert body["status"] == "complete"
    assert body["mermaid_output"].startswith("graph TD")


def test_invalid_json_reports_location():
    r = client.post("/generate-flow", json={"json_input": '{"a": }'})
    assert r.status_code == 422
    assert "line 1" in r.json()["detail"]


def test_empty_and_oversized_input():
    assert client.post("/generate-flow", json={"json_input": "   "}).status_code == 422
    big = json.dumps("x" * (600 * 1024))
    assert client.post("/generate-flow", json={"json_input": big}).status_code == 413


def test_deeply_nested_input_is_a_client_error_not_500():
    r = client.post("/generate-flow", json={"json_input": "[" * 100_000 + "]" * 100_000})
    assert r.status_code in (413, 422)


def test_unknown_job_404():
    assert client.get("/job/does-not-exist").status_code == 404


def test_cors_does_not_reflect_arbitrary_origins():
    r = client.get("/health", headers={"Origin": "https://evil.example"})
    assert r.headers.get("access-control-allow-origin") is None
    ok = client.get("/health", headers={"Origin": "http://localhost:5173"})
    assert ok.headers.get("access-control-allow-origin") == "http://localhost:5173"


def test_finished_jobs_are_pruned():
    main._set_job("old", "complete", mermaid="graph TD")
    main.JOBS["old"]["updated"] -= main.JOB_TTL_S + 1
    main._prune_jobs()
    assert "old" not in main.JOBS
