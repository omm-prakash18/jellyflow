from gemini_service import _generate_fallback_mermaid
nodes = [
    ('root', 'chat_session', None, 0, 'object'),
    ('chat_session', 'id', '12345', 1, 'string'),
    ('chat_session', 'messages', None, 1, 'array'),
    ('messages', 'role', 'user', 2, 'string'),
    ('messages', 'content', "Hello! Can you help?", 2, 'string'),
]
mermaid = _generate_fallback_mermaid(nodes)
with open('mermaid_fallback_test.txt', 'w', encoding='utf-8') as f:
    f.write(mermaid)
print('wrote')
