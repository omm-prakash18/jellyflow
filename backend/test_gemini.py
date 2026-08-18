import requests
import os
from pathlib import Path
from dotenv import load_dotenv

env_path = Path(__file__).resolve().parent.parent / ".env"
print(f"Loading from: {env_path}")
load_dotenv(dotenv_path=env_path)

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
print(f"API Key: {GEMINI_API_KEY[:10]}..." if GEMINI_API_KEY else "No API key")

if GEMINI_API_KEY:
    # Try different API versions and model names
    configs = [
        ("v1", "gemini-1.5-flash"),
        ("v1beta", "gemini-2.0-flash"),
        ("v1", "gemini-2.0-flash-exp-01-21"),
        ("v1beta", "gemini-exp-1121"),
    ]
    
    for api_version, model in configs:
        url = f"https://generativelanguage.googleapis.com/{api_version}/models/{model}:generateContent?key={GEMINI_API_KEY}"
        
        payload = {
            "contents": [{
                "parts": [{"text": "Say hello"}]
            }]
        }
        
        print(f"\nTrying {api_version} / {model}")
        try:
            response = requests.post(url, json=payload, headers={"Content-Type": "application/json"}, timeout=10)
            print(f"Status: {response.status_code}")
            if response.status_code == 200:
                data = response.json()
                print("Success!")
                if "candidates" in data and data["candidates"]:
                    text = data["candidates"][0].get("content", {}).get("parts", [])[0].get("text", "")
                    print(f"Response: {text}")
                break
            else:
                error_msg = response.text[:80]
                print(f"Error: {error_msg}")
        except Exception as e:
            print(f"Exception: {e}")
else:
    print("No API key found")
