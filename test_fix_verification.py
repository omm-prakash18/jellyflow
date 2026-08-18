import sys
import os
from pathlib import Path

# Add backend directory to sys.path
backend_dir = Path(__file__).resolve().parent / "backend"
sys.path.insert(0, str(backend_dir))

from parser import parse_json_to_nodes
from gemini_service import generate_mermaid_from_nodes

print("Testing minimal JSON parsing...")
nodes = parse_json_to_nodes('{"example": "data"}')
print(f"Parsed {len(nodes)} nodes.")

print("Testing generate_mermaid_from_nodes...")
mermaid_code = generate_mermaid_from_nodes(nodes)
print(f"Generated Mermaid Code (Length: {len(mermaid_code)}):\n")
print(mermaid_code)
print("\nTest completed successfully!")
