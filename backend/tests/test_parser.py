import json

import pytest

from parser import parse_json_to_nodes


def _paths(nodes):
    return {n[1] for n in nodes}


def test_every_parent_exists_before_its_children():
    nodes = parse_json_to_nodes(json.dumps({"a": {"b": [1, {"c": [{"d": True}]}]}}))
    seen = {"START"}
    for parent, child, *_ in nodes:
        assert parent in seen, f"orphan: {parent} -> {child}"
        seen.add(child)


def test_array_items_children_attach_to_item_path():
    # Regression: items were recursed as "root.list.[0]" while registered as "root.list[0]".
    nodes = parse_json_to_nodes('{"list": [{"x": 1}]}')
    assert ("root.list[0]", "root.list[0].x", "x", 1, 3, "int") in nodes


def test_dotted_keys_do_not_collide():
    nodes = parse_json_to_nodes('{"a.b": 1, "a": {"b": 2}}')
    children = [n[1] for n in nodes]
    assert len(children) == len(set(children))
    assert 'root["a.b"]' in children


def test_primitive_root_attaches_to_root():
    nodes = parse_json_to_nodes("42")
    assert nodes[1][0] == "root" and nodes[1][3] == 42


@pytest.mark.parametrize("bad", ["", "{", "null"])
def test_invalid_or_empty_input_raises_value_error(bad):
    with pytest.raises(ValueError):
        parse_json_to_nodes(bad)


def test_very_deep_input_is_rejected_cleanly():
    with pytest.raises(ValueError):
        parse_json_to_nodes("[" * 100_000 + "]" * 100_000)


def test_depth_and_node_limits():
    deep = {"x": 1}
    for _ in range(50):
        deep = {"d": deep}
    assert max(n[4] for n in parse_json_to_nodes(json.dumps(deep), max_depth=5)) <= 5
    big = json.dumps(list(range(10_000)))
    assert len(parse_json_to_nodes(big, max_nodes=100)) == 100
