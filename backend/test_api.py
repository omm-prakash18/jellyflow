import requests
import time
import json

r = requests.post('http://127.0.0.1:8000/generate-flow', json={'json_input': '{"a": 1}'})
print("Start job:", r.json())
job_id = r.json()['job_id']
time.sleep(3)
res = requests.get(f'http://127.0.0.1:8000/job/{job_id}')
print("Job status:", res.json())
