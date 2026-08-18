import sys
sys.path.insert(0, '.')

from parser import parse_json_to_nodes
from gemini_service import generate_mermaid_from_nodes

# Test directly
json_str = '{"name": "John", "age": 30, "city": "NYC"}'
print("Parsing JSON...")
nodes = parse_json_to_nodes(json_str)
print(f"Parsed {len(nodes)} nodes:")
for node in nodes[:5]:
    print(f"  {node}")

print("\nGenerating Mermaid...")
try:
    mermaid = generate_mermaid_from_nodes(nodes)
    print("Success!")
    print("Mermaid output:")
    print(mermaid)
except Exception as e:
    import traceback
    print(f"Error: {e}")
    traceback.print_exc()
