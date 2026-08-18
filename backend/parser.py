import json
from typing import Any, List, Tuple

def parse_json_to_nodes(json_str: str) -> List[Tuple[str, str, Any, int, str]]:
    """
    Parses a JSON string into a list of node tuples using DFS.
    Tuple structure: (parent_path, child_path, display_name, value, depth, data_type)
    """
    try:
        data = json.loads(json_str)
    except json.JSONDecodeError as e:
        raise ValueError(f"Invalid JSON: {e}")

    if data is None:
        raise ValueError("JSON input is empty or null")

    result: List[Tuple[str, str, Any, int, str]] = []

    def dfs(node: Any, parent_path: str, key_name: str, depth: int):
        if depth > 15:
            return

        current_path = f"{parent_path}.{key_name}" if parent_path else key_name

        if isinstance(node, dict):
            for k, v in node.items():
                child_path = f"{current_path}.{k}"
                if isinstance(v, (dict, list)):
                    result.append((current_path, child_path, k, None, depth, "object/array"))
                    dfs(v, current_path, k, depth + 1)
                else:
                    result.append((current_path, child_path, k, v, depth, type(v).__name__))
        elif isinstance(node, list):
            for i, item in enumerate(node):
                item_key = f"[{i}]"
                child_path = f"{current_path}{item_key}"
                if isinstance(item, (dict, list)):
                    result.append((current_path, child_path, item_key, None, depth, "object/array"))
                    dfs(item, current_path, item_key, depth + 1)
                else:
                    result.append((current_path, child_path, item_key, item, depth, type(item).__name__))
        else:
            result.append(("START", "root.value", "value", node, depth, type(node).__name__))

    root_type = "object/array" if isinstance(data, (dict, list)) else type(data).__name__
    result.append(("START", "root", "JSON Root", None, 0, root_type))

    dfs(data, "", "root", 1)
    return result
