import requests
import time

print("Submitting job...")
r = requests.post('http://127.0.0.1:8000/generate-flow', json={'json_input': '{"name": "test", "value": 123}'})
print(f"Status: {r.status_code}")
job_id = r.json()['job_id']
print(f"Job ID: {job_id}\n")

print("Waiting for completion...")
for i in range(20):
    time.sleep(1)
    res = requests.get(f'http://127.0.0.1:8000/job/{job_id}')
    status = res.json()['status']
    print(f"[{i+1:2d}s] Status: {status}")
    
    if status == 'complete':
        print("\n✅ SUCCESS!")
        print("Mermaid output:")
        print(res.json()['mermaid_output'])
        break
    elif status == 'failed':
        print("\n❌ FAILED!")
        break

if status == 'processing':
    print("\n⏳ Still processing after 20 seconds...")
