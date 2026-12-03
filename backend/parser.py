import json
import re
from typing import Any, List, Tuple

# (parent_path, child_path, display_name, value, depth, data_type)
NodeTuple = Tuple[str, str, str, Any, int, str]

MAX_DEPTH = 15
MAX_NODES = 2000

_IDENT = re.compile(r"^[A-Za-z_$][\w$]*$")


def _key_path(parent: str, key: str) -> str:
    """Unambiguous child path: keys containing dots etc. are quoted so paths never collide."""
    return f"{parent}.{key}" if _IDENT.match(key) else f"{parent}[{json.dumps(key)}]"


def parse_json_to_nodes(json_str: str, max_depth: int = MAX_DEPTH, max_nodes: int = MAX_NODES) -> List[NodeTuple]:
    """
    Parse a JSON string into a flat list of parent -> child relationships.

    Every `parent_path` (except the synthetic "START" of the root) is the `child_path`
    of an earlier tuple, so renderers can always build a connected graph.
    Raises ValueError for invalid, empty, or pathologically nested JSON.
    """
    try:
        data = json.loads(json_str)
    except RecursionError:
        raise ValueError("JSON is nested too deeply to process")
    except (json.JSONDecodeError, TypeError) as e:
        raise ValueError(f"Invalid JSON: {e}")

    if data is None:
        raise ValueError("JSON input is empty or null")

    root_type = "object/array" if isinstance(data, (dict, list)) else type(data).__name__
    result: List[NodeTuple] = [("START", "root", "JSON Root", None, 0, root_type)]

    # Iterative traversal: deep (but valid) JSON can't exhaust the Python call stack.
    stack: List[Tuple[Any, str, int]] = [(data, "root", 1)]
    while stack:
        node, path, depth = stack.pop()
        if depth > max_depth:
            continue

        if isinstance(node, dict):
            items = [(_key_path(path, k), str(k), v) for k, v in node.items()]
        elif isinstance(node, list):
            items = [(f"{path}[{i}]", f"[{i}]", v) for i, v in enumerate(node)]
        else:
            # Primitive root value: attach it to the root node (not a phantom "START" node).
            result.append((path, f"{path}.value", "value", node, depth, type(node).__name__))
            continue

        children = []
        for child_path, name, value in items:
            if len(result) >= max_nodes:
                break
            if isinstance(value, (dict, list)):
                result.append((path, child_path, name, None, depth, "object/array"))
                children.append((value, child_path, depth + 1))
            else:
                result.append((path, child_path, name, value, depth, type(value).__name__))
        # Reverse so children are expanded in document order.
        stack.extend(reversed(children))

    return result
