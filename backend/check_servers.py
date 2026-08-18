import requests

def check(name, url):
    try:
        r = requests.get(url, timeout=3)
        print(name, r.status_code)
    except Exception as exc:
        print(name, 'ERROR', type(exc).__name__, exc)

check('backend', 'http://127.0.0.1:8000/docs')
check('frontend', 'http://127.0.0.1:5173')
