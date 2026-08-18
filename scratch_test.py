import json
from backend.parser import parse_json_to_nodes
from backend.gemini_service import _generate_fallback_mermaid

json_data = '''{
  "Process": {
    "Setup": "Completed",
    "Decision": {
      "is_valid": true,
      "details": {
        "status": "ready"
      }
    }
  }
}'''

nodes = parse_json_to_nodes(json_data)
mermaid = _generate_fallback_mermaid(nodes)
print(mermaid)
