#!/usr/bin/env python
"""Comprehensive test to verify all modules work correctly."""
import sys
import json

# Test 1: Import all modules
print("=" * 60)
print("TEST 1: Importing all modules")
print("=" * 60)
try:
    sys.path.insert(0, 'backend')
    from parser import parse_json_to_nodes
    from gemini_service import generate_mermaid_from_nodes, _generate_fallback_mermaid
    # Note: Celery import skipped - not available on Windows without Redis
    print("✓ All core imports successful\n")
except Exception as e:
    print(f"✗ Import failed: {e}\n")
    sys.exit(1)

# Test 2: Test parser
print("=" * 60)
print("TEST 2: Testing parser")
print("=" * 60)
try:
    test_json = '{"test": 123, "nested": {"inner": true}}'
    nodes = parse_json_to_nodes(test_json)
    print(f"✓ Parser works: {len(nodes)} nodes parsed")
    print(f"  Sample nodes: {nodes[:2]}\n")
except Exception as e:
    print(f"✗ Parser failed: {e}\n")
    sys.exit(1)

# Test 3: Test fallback mermaid generation
print("=" * 60)
print("TEST 3: Testing fallback mermaid generation")
print("=" * 60)
try:
    mermaid = _generate_fallback_mermaid(nodes)
    print(f"✓ Fallback mermaid generation works: {len(mermaid)} chars")
    print("  Sample output (first 200 chars):")
    print(f"  {mermaid[:200]}...\n")
except Exception as e:
    print(f"✗ Mermaid generation failed: {e}\n")
    sys.exit(1)

# Test 4: Test with complex JSON
print("=" * 60)
print("TEST 4: Testing with complex JSON")
print("=" * 60)
try:
    complex_json = '''
    {
        "Process": {
            "Setup": "Completed",
            "Decision": {
                "is_valid": true,
                "details": {
                    "status": "ready",
                    "items": [1, 2, 3]
                }
            }
        }
    }
    '''
    nodes = parse_json_to_nodes(complex_json)
    mermaid = _generate_fallback_mermaid(nodes)
    print(f"✓ Complex JSON parsing works: {len(nodes)} nodes")
    print(f"✓ Mermaid generation works: {len(mermaid)} chars\n")
except Exception as e:
    print(f"✗ Complex JSON test failed: {e}\n")
    sys.exit(1)

# Test 5: Test edge cases
print("=" * 60)
print("TEST 5: Testing edge cases")
print("=" * 60)
try:
    # Empty object
    nodes = parse_json_to_nodes('{}')
    mermaid = _generate_fallback_mermaid(nodes)
    print(f"✓ Empty object test passed")
    
    # Array
    nodes = parse_json_to_nodes('[1, 2, 3]')
    mermaid = _generate_fallback_mermaid(nodes)
    print(f"✓ Array test passed")
    
    # Deeply nested
    nodes = parse_json_to_nodes('{"a": {"b": {"c": {"d": "value"}}}}')
    mermaid = _generate_fallback_mermaid(nodes)
    print(f"✓ Deeply nested test passed\n")
except Exception as e:
    print(f"✗ Edge case test failed: {e}\n")
    sys.exit(1)

print("=" * 60)
print("ALL TESTS PASSED! ✓")
print("=" * 60)
