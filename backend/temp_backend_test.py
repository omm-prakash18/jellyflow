import requests

resp = requests.post('http://127.0.0.1:8001/generate-flow', json={'json_input': '{"a": 1}'})
print(resp.status_code)
print(resp.text)
