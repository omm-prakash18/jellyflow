import re

from gemini_service import _generate_fallback_mermaid, _is_decision, _sanitize_label
from parser import parse_json_to_nodes


def test_fallback_graph_is_connected():
    mermaid = _generate_fallback_mermaid(parse_json_to_nodes('{"list": [{"x": 1}, {"y": [2]}]}'))
    ids = set(re.findall(r"^\s+(n\d+)[\[\(\{]", mermaid, re.M))
    targets = set(re.findall(r"--> (n\d+)", mermaid))
    assert ids - targets == {"n0"}  # only the root has no incoming edge


def test_labels_cannot_inject_markup_or_break_syntax():
    label = _sanitize_label('<img src=x onerror=alert(1)> "quoted" [x] {y}')
    assert "<img" not in label and '"' not in label
    assert not re.search(r"[\[\]{}]", label)


def test_truncation_never_splits_br_or_entities():
    label = _sanitize_label("word " * 40, max_len=50)
    assert not re.search(r"<b?r?/?$|#\w*$", label)
    assert label.endswith("…")


def test_decision_detection_uses_whole_words():
    assert _is_decision("enabled", "str")
    assert _is_decision("isActive", "str")
    assert not _is_decision("notification_service", "dict")
    assert not _is_decision("verified_by", "str")
    assert _is_decision("anything", "bool")
