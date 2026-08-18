import requests
import time
import json

print("Submitting job...")
r = requests.post('http://127.0.0.1:8000/generate-flow', json={'json_input': '{"a": 1, "b": {"c": 2}}'})
print("Response status:", r.status_code)
print("Start job:", r.json())
job_id = r.json()['job_id']

print("\nWaiting 8 seconds for processing...")
for i in range(8):
    time.sleep(1)
    res = requests.get(f'http://127.0.0.1:8000/job/{job_id}')
    status_data = res.json()
    print(f"  [{i+1}s] Status: {status_data['status']}")
    if status_data['status'] == 'complete':
        print("\nMermaid Output:")
        print(status_data['mermaid_output'])
        break
    elif status_data['status'] == 'failed':
        print("Job failed!")
        break
