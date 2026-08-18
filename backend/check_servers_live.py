import requests

results = []
for name, url in [('backend', 'http://127.0.0.1:8002'), ('frontend', 'http://127.0.0.1:5174')]:
    try:
        resp = requests.get(url, timeout=5)
        results.append(f'{name} {resp.status_code}')
    except Exception as exc:
        results.append(f'{name} ERROR {type(exc).__name__} {exc}')

with open('check_servers_live.txt', 'w', encoding='utf-8') as f:
    f.write('\n'.join(results))
print('written')
