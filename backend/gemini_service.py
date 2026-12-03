import os
import re
import requests
from typing import List, Tuple
from pathlib import Path
from dotenv import load_dotenv
import sys

# .env is in the project root (one level up from backend/)
env_path = Path(__file__).resolve().parent.parent / ".env"
load_dotenv(dotenv_path=env_path)

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
_key_ok = bool(GEMINI_API_KEY and GEMINI_API_KEY not in ("", "your_google_gemini_api_key_here"))
print(f"[JellyFlow] GEMINI_API_KEY loaded: {'YES' if _key_ok else 'NO (using local fallback renderer)'}")

SYSTEM_PROMPT = """You are a strict sequence-to-sequence translator.
You will receive a structured list of JSON key-value node relationships.
You must output ONLY valid Mermaid.js flowchart syntax starting with "graph TD".
Do not include any explanation, markdown, or code fences.
Arrays should be represented as a parent node with indexed children (item_0, item_1...).
Create a clear hierarchical flowchart showing the JSON structure.

IMPORTANT STYLE RULES:
- The root or main starting node must use the startEnd class: e.g. `n0(["Root Text"]):::startEnd`
- Decision/Condition nodes must be diamond shaped and use the decision class: e.g. `n1{"Decision Text"}:::decision`
- All other nodes must be rectangular and use the process class: e.g. `n2["Process Text"]:::process`
- At the bottom of your flowchart code, include EXACTLY these three lines:
  classDef startEnd fill:#cddcd5,stroke:none,color:#4a4a4a;
  classDef process fill:#eacbb9,stroke:none,color:#4a4a4a;
  classDef decision fill:#e0cac1,stroke:none,color:#4a4a4a;
"""


def generate_mermaid_from_nodes(nodes: List[Tuple[str, str, str, any, int, str]]) -> str:
    """Generate Mermaid flowchart from JSON nodes"""
    if not _key_ok:
        print("[JellyFlow] No valid API key — using fallback renderer", file=sys.stderr, flush=True)
        return _generate_fallback_mermaid(nodes)

    node_text = "Relationships:\n"
    for parent_path, child_path, name, value, depth, d_type in nodes:
        val_str = f" = {value}" if value is not None else ""
        node_text += f"{parent_path} -> {child_path} ({name}{val_str}) [{d_type}]\n"

    prompt = f"{SYSTEM_PROMPT}\n\nJSON Structure:\n{node_text}\n\nGenerate a Mermaid flowchart:"

    candidate_models = ["gemini-1.5-flash", "gemini-1.5-flash-latest", "gemini-2.0-flash", "gemini-1.5-pro"]

    for model in candidate_models:
        url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{model}:generateContent"
        )

        payload = {
            "contents": [{"parts": [{"text": prompt}]}]
        }

        try:
            print(f"[Gemini] Sending {len(nodes)} nodes to {model}…", file=sys.stderr, flush=True)
            response = requests.post(
                url,
                json=payload,
                # Key goes in a header, not the URL, so it cannot leak via logs / exception text.
                headers={"Content-Type": "application/json", "x-goog-api-key": GEMINI_API_KEY or ""},
                timeout=3,
            )
            print(f"[Gemini] Status for {model}: {response.status_code}", file=sys.stderr, flush=True)

            if response.status_code == 200:
                data = response.json()
                candidates = data.get("candidates", [])
                if candidates:
                    parts = candidates[0].get("content", {}).get("parts", [])
                    if parts:
                        text = parts[0].get("text", "").strip()
                        print(f"[Gemini] Raw response length: {len(text)}", file=sys.stderr, flush=True)

                        if text.startswith("```"):
                            lines = text.splitlines()
                            inner = lines[1:] if lines[-1].strip() == "```" else lines[1:]
                            if inner and inner[-1].strip() == "```":
                                inner = inner[:-1]
                            text = "\n".join(inner).strip()

                        if text.lower().startswith("mermaid"):
                            text = text[len("mermaid"):].strip()

                        if not text.startswith(("graph", "flowchart")):
                            text = "graph TD\n" + text

                        # LLM output is untrusted: drop click handlers / init directives / raw HTML lines.
                        text = "\n".join(
                            line for line in text.splitlines()
                            if not re.match(r"\s*(click\s|%%\{|<)", line, re.IGNORECASE)
                        )
                        print(f"[Gemini] Returning {len(text)} chars", file=sys.stderr, flush=True)
                        return text
            elif response.status_code in (404, 400, 401, 403):
                print(f"[Gemini] Model {model} returned status {response.status_code}, trying next…", file=sys.stderr, flush=True)
                continue
            elif response.status_code == 429:
                print("[Gemini] Quota exceeded — using fallback", file=sys.stderr, flush=True)
                break
            else:
                print(f"[Gemini] Error {response.status_code}: {response.text[:200]}", file=sys.stderr, flush=True)
        except requests.Timeout:
            print(f"[Gemini] Request to {model} timed out", file=sys.stderr, flush=True)
        except Exception as e:
            print(f"[Gemini] Exception calling {model}: {type(e).__name__}", file=sys.stderr, flush=True)

    print("[Gemini] API calls exhausted or failed — using fallback renderer", file=sys.stderr, flush=True)
    return _generate_fallback_mermaid(nodes)


_MERMAID_ESCAPES = {
    "&": "#amp;", "<": "#lt;", ">": "#gt;", '"': "#quot;", "#": "#35;",
    "{": "#123;", "}": "#125;", "[": "#91;", "]": "#93;", "|": "#124;", "`": "#96;",
}


def _escape_mermaid(text: str) -> str:
    """Encode characters that could break out of a quoted Mermaid label or inject markup."""
    return "".join(_MERMAID_ESCAPES.get(ch, ch) for ch in text)


def _sanitize_label(value: object, max_len: int = 50) -> str:
    """Safely format and word-wrap text for Mermaid node labels."""
    if value is None:
        return ""
    text = str(value).replace("\r", "").replace("\n", " ").replace("\\", "/")
    # Truncate *before* wrapping/escaping so we never cut an entity or <br/> in half.
    if len(text) > max_len:
        text = text[:max_len].rstrip() + "…"

    lines: List[str] = []
    curr: List[str] = []
    curr_len = 0
    for w in text.split(" "):
        if curr and curr_len + len(w) > 25:
            lines.append(" ".join(curr))
            curr, curr_len = [w], len(w) + 1
        else:
            curr.append(w)
            curr_len += len(w) + 1
    if curr:
        lines.append(" ".join(curr))
    return "<br/>".join(_escape_mermaid(line) for line in lines)


_DECISION_WORDS = {"if", "when", "should", "yes", "no", "condition", "decision", "flag", "enabled", "active"}


def _is_decision(name: str, d_type: str) -> bool:
    """Whole-word match (previously substring: 'notification' matched 'no', 'verified' matched 'if')."""
    if d_type == "bool":
        return True
    words = re.split(r"[^a-z0-9]+", re.sub(r"([a-z])([A-Z])", r"\1_\2", name).lower())
    return any(w in _DECISION_WORDS for w in words)


def _generate_fallback_mermaid(nodes: List[Tuple[str, str, str, any, int, str]]) -> str:
    node_counter = 0
    node_defs: List[Tuple[str, str]] = []
    edges: List[Tuple[str, str]] = []
    node_map: dict[str, str] = {}
    node_classes: List[Tuple[str, str]] = []

    def make_node(key_path: str, label: str, shape: str = "rect", node_class: str = "process") -> str:
        nonlocal node_counter
        if key_path in node_map:
            return node_map[key_path]

        node_id = f"n{node_counter}"
        node_counter += 1
        safe_label = _sanitize_label(label)

        if shape == "diamond":
            node_defs.append((node_id, f'{{"{safe_label}"}}'))
        elif shape == "rounded":
            node_defs.append((node_id, f'(["{safe_label}"])'))
        else:
            node_defs.append((node_id, f'["{safe_label}"]'))

        node_classes.append((node_id, node_class))
        node_map[key_path] = node_id
        return node_id

    for parent_path, child_path, name, value, depth, d_type in nodes:
        if parent_path == "START" and child_path == "root":
            make_node("root", name or "JSON Root", "rounded", "startEnd")
            continue

        parent_id = node_map.get(parent_path)
        if not parent_id:
            parent_id = make_node(parent_path, parent_path.split(".")[-1] or "Root", "rect", "process")

        child_label = f"{name}: {value}" if value is not None else name

        is_decision = _is_decision(name, d_type)
        child_shape = "diamond" if is_decision else "rect"
        child_class = "decision" if is_decision else "process"

        child_id = make_node(child_path, child_label, child_shape, child_class)
        edges.append((parent_id, child_id))

    lines = ["graph TD"]
    for node_id, shape_text in node_defs:
        lines.append(f"  {node_id}{shape_text}")
    lines.append("")
    for source, target in edges:
        lines.append(f"  {source} --> {target}")
    lines.append("")

    if node_classes:
        class_groups: dict[str, list[str]] = {}
        for node_id, class_name in node_classes:
            class_groups.setdefault(class_name, []).append(node_id)
        for class_name, ids in class_groups.items():
            lines.append(f"  class {','.join(ids)} {class_name}")
        lines.append("")

    lines.append("  classDef startEnd fill:#cddcd5,stroke:none,color:#4a4a4a;")
    lines.append("  classDef process fill:#eacbb9,stroke:none,color:#4a4a4a;")
    lines.append("  classDef decision fill:#e0cac1,stroke:none,color:#4a4a4a;")
    return "\n".join(lines)
