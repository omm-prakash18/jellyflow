#!/usr/bin/env python
"""Test the full API workflow."""
import requests
import time
import json

API_URL = "http://localhost:8002"

# Sample JSON for testing
SAMPLE_JSON = json.dumps({
    "project": {
        "name": "JellyFlow",
        "version": "1.0",
        "features": {
            "parsing": True,
            "visualization": True,
            "api": {
                "endpoints": ["generate-flow", "job-status"],
                "port": 8002
            }
        }
    }
})

print("=" * 60)
print("Testing JellyFlow API")
print("=" * 60)

# Test 1: Submit a job
print("\n[Test 1] Submitting job...")
try:
    response = requests.post(
        f"{API_URL}/generate-flow",
        json={"json_input": SAMPLE_JSON, "options": {"direction": "TD"}},
        timeout=5
    )
    print(f"Status: {response.status_code}")
    data = response.json()
    job_id = data.get("job_id")
    print(f"✓ Job submitted: {job_id}")
    print(f"  Response: {data}")
except Exception as e:
    print(f"✗ Failed: {e}")
    exit(1)

# Test 2: Poll for job status
print("\n[Test 2] Polling job status...")
max_retries = 30
for i in range(max_retries):
    try:
        response = requests.get(f"{API_URL}/job/{job_id}", timeout=5)
        data = response.json()
        status = data.get("status")
        print(f"Attempt {i+1}: Status = {status}")
        
        if status == "complete":
            print(f"✓ Job completed!")
            mermaid_output = data.get("mermaid_output")
            if mermaid_output:
                print(f"✓ Mermaid output received ({len(mermaid_output)} chars)")
                print("First 300 chars of output:")
                print(mermaid_output[:300])
            break
        elif status == "failed":
            print(f"✗ Job failed")
            break
        
        time.sleep(0.5)  # Wait before next poll
    except Exception as e:
        print(f"Error polling: {e}")
        break
else:
    print("✗ Job did not complete within the timeout period")

print("\n" + "=" * 60)
print("API Test Complete")
print("=" * 60)
