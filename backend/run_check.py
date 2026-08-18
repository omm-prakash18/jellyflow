import requests
import os

results = []
try:
    r = requests.get('http://127.0.0.1:8000/docs', timeout=3)
    results.append(f'backend {r.status_code}')
except Exception as exc:
    results.append(f'backend ERROR {type(exc).__name__} {exc}')

try:
    r = requests.get('http://127.0.0.1:5173', timeout=3)
    results.append(f'frontend {r.status_code}')
except Exception as exc:
    results.append(f'frontend ERROR {type(exc).__name__} {exc}')

with open('run_check_output.txt', 'w', encoding='utf-8') as f:
    f.write('\n'.join(results) + '\n')
print('done')
