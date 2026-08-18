# Product Requirements Document
## JellyFlow — AI-Powered JSON to Flowchart Generator
**Version:** 1.0  
**Status:** Draft  
**Last Updated:** April 14, 2026

---

## 1. Executive Summary

JellyFlow is a developer-focused web application that converts raw JSON files into interactive, readable flowcharts using AI. Users paste or upload any JSON structure, and the system automatically generates a visual graph — eliminating the hours spent manually mapping out data relationships in tools like Lucidchart or draw.io.

**Core Value Proposition:** Zero-effort visual documentation of any JSON-based data model, API response, or configuration file.

---

## 2. Problem Statement

### 2.1 The Pain Points
- Developers receive deeply nested JSON payloads (API responses, config files, database schemas) and spend significant time mentally parsing the hierarchy.
- Creating flowcharts from JSON is manual, slow, and breaks as soon as the JSON changes.
- Existing diagramming tools require drag-and-drop effort; they don't "read" data structures.

### 2.2 Who Has This Problem
| Persona | Context |
|---|---|
| Backend Developer | Needs to document a complex API response schema for teammates |
| DevOps Engineer | Wants to visualize a Kubernetes or Terraform config tree |
| Data Engineer | Maps out nested JSON event logs from Kafka or Segment |
| Tech Lead | Reviews architecture by reading JSON config files |

---

## 3. Goals & Success Metrics

### 3.1 Product Goals
- G1: Allow any user to generate a flowchart from a JSON file in under 10 seconds.
- G2: Support deeply nested JSON structures (up to 10 levels deep) without loss of hierarchy.
- G3: Handle concurrent users gracefully without request timeouts.
- G4: Produce Mermaid.js-compatible output that can be embedded in Notion, GitHub READMEs, and Confluence.

### 3.2 Success Metrics (KPIs)
| Metric | Target at 90 Days |
|---|---|
| Avg. chart generation time | < 8 seconds (p95) |
| Chart accuracy rate (user-rated) | > 90% thumbs-up |
| Concurrent users supported | 50 simultaneous without degradation |
| Weekly active users | 500+ |
| API error rate | < 1% |

---

## 4. Scope

### 4.1 In Scope (v1.0)
- JSON file upload and raw text paste
- AI-driven Mermaid.js flowchart generation
- Frontend chart rendering with pan/zoom
- Async job queue for AI processing (Redis + Celery)
- REST API (FastAPI) with input validation
- Export flowchart as PNG or copy Mermaid code

### 4.2 Out of Scope (v1.0 — Future Backlog)
- YAML / XML / TOML input support
- Real-time collaborative editing
- User authentication and saved chart history
- Custom node styling / theming
- Direct Confluence / Notion integrations
- Mobile app

---

## 5. System Architecture

```
┌─────────────────────────────────────────────────────────┐
│                     REACT FRONTEND                       │
│  [JSON Input Textarea]  →  [Generate Button]             │
│  [Loading Spinner]      →  [Mermaid.js Canvas]           │
└──────────────────────────┬──────────────────────────────┘
                           │ POST /generate-flow
                           ▼
┌─────────────────────────────────────────────────────────┐
│                   FASTAPI BACKEND                        │
│  Pydantic Validation → Enqueue Job → Return Job ID       │
└────────────┬────────────────────────┬───────────────────┘
             │                        │
             ▼                        ▼
    ┌─────────────────┐     ┌──────────────────────┐
    │   REDIS QUEUE   │     │  GET /job/{id}/status │
    │  (Message Broker)│     │  (Polling Endpoint)  │
    └────────┬────────┘     └──────────────────────┘
             │
             ▼
┌─────────────────────────────────────────────────────────┐
│                  CELERY WORKER                           │
│  DFS JSON Parser → LLM Prompt Builder → Gemini API Call │
│  → Mermaid.js Output → Save to Redis/DB                 │
└─────────────────────────────────────────────────────────┘
```

---

## 6. Functional Requirements

### 6.1 Core Parsing Engine (Step 1)

| ID | Requirement | Priority |
|---|---|---|
| FR-1.1 | The system SHALL parse any valid JSON string into a key-value tree structure | P0 |
| FR-1.2 | The parser SHALL use a Depth-First Search (DFS) algorithm to traverse nested objects and arrays | P0 |
| FR-1.3 | The parser SHALL preserve parent-child relationships throughout traversal | P0 |
| FR-1.4 | The parser SHALL handle arrays, objects, strings, numbers, booleans, and null values | P0 |
| FR-1.5 | The parser SHALL produce a flattened, ordered sequence of nodes suitable for prompt construction | P1 |
| FR-1.6 | The parser SHALL enforce a maximum nesting depth of 15 levels to prevent infinite recursion | P1 |

**DFS Algorithm Contract:**
```
Input:  Raw JSON string
Output: List of (parent_key, child_key, value, depth, data_type) tuples
```

### 6.2 AI Translation Layer / NLP Engine (Step 2)

| ID | Requirement | Priority |
|---|---|---|
| FR-2.1 | The system SHALL send the parsed JSON node sequence to an LLM (Google Gemini Pro) via API | P0 |
| FR-2.2 | The system prompt SHALL instruct the model to act as a sequence-to-sequence translator | P0 |
| FR-2.3 | The model output SHALL be valid Mermaid.js graph syntax ONLY — no prose, no markdown fences | P0 |
| FR-2.4 | The system SHALL validate the returned Mermaid string before passing it to the frontend | P0 |
| FR-2.5 | If the LLM returns invalid Mermaid syntax, the system SHALL retry once before returning an error | P1 |
| FR-2.6 | The system prompt SHALL instruct the model to use `graph TD` (top-down) direction by default | P1 |

**System Prompt Contract (non-negotiable model instructions):**
```
You are a strict sequence-to-sequence translator. 
You will receive a structured list of JSON key-value node relationships.
You must output ONLY valid Mermaid.js flowchart syntax starting with "graph TD;".
Do not include any explanation, markdown, or code fences.
Each node label must be sanitized (no special characters except underscores).
Arrays should be represented as a parent node with indexed children (item_0, item_1...).
```

### 6.3 FastAPI Backend (Step 3)

| ID | Requirement | Priority |
|---|---|---|
| FR-3.1 | The system SHALL expose a `POST /generate-flow` endpoint | P0 |
| FR-3.2 | The endpoint SHALL use a Pydantic model to validate that the incoming body contains a valid JSON string field | P0 |
| FR-3.3 | On valid input, the endpoint SHALL enqueue the job in Redis and return a `job_id` with HTTP 202 | P0 |
| FR-3.4 | The system SHALL expose a `GET /job/{job_id}` endpoint returning status (`pending`, `processing`, `complete`, `failed`) and result | P0 |
| FR-3.5 | The system SHALL return HTTP 422 with a descriptive error for malformed or non-JSON payloads | P0 |
| FR-3.6 | All endpoints SHALL include CORS headers to allow requests from the React frontend origin | P1 |
| FR-3.7 | The API SHALL include an OpenAPI/Swagger docs page at `/docs` | P2 |

**API Contract:**
```
POST /generate-flow
  Body:   { "json_input": "<raw JSON string>", "options": { "direction": "TD" } }
  200:    { "job_id": "uuid-string", "status": "pending" }
  422:    { "detail": "Invalid JSON payload" }

GET /job/{job_id}
  200:    { "job_id": "...", "status": "complete", "mermaid_output": "graph TD; ..." }
  200:    { "job_id": "...", "status": "pending", "mermaid_output": null }
  404:    { "detail": "Job not found" }
```

### 6.4 React Frontend (Step 4)

| ID | Requirement | Priority |
|---|---|---|
| FR-4.1 | The UI SHALL provide a resizable textarea for users to paste raw JSON | P0 |
| FR-4.2 | The UI SHALL provide a file upload button accepting `.json` files | P0 |
| FR-4.3 | On submit, the frontend SHALL send a POST request to `/generate-flow` and begin polling `/job/{id}` | P0 |
| FR-4.4 | The UI SHALL display a loading spinner with status text while polling | P0 |
| FR-4.5 | On job completion, the frontend SHALL pass the Mermaid string to `mermaid.js` and render the graph on a canvas | P0 |
| FR-4.6 | The rendered graph SHALL support pan and zoom via mouse or touch | P1 |
| FR-4.7 | The UI SHALL display inline JSON syntax errors (red highlight) before submission | P1 |
| FR-4.8 | The UI SHALL provide an "Export as PNG" button and a "Copy Mermaid Code" button | P1 |
| FR-4.9 | The UI SHALL be responsive and usable on tablet and desktop screen sizes | P2 |

### 6.5 Async Queue Infrastructure (Step 5)

| ID | Requirement | Priority |
|---|---|---|
| FR-5.1 | The system SHALL use Redis as the Celery message broker | P0 |
| FR-5.2 | The system SHALL decouple AI processing from the HTTP request lifecycle | P0 |
| FR-5.3 | Celery workers SHALL process jobs from the Redis queue independently | P0 |
| FR-5.4 | Job results SHALL be stored in Redis with a TTL of 1 hour | P1 |
| FR-5.5 | The system SHALL support horizontal scaling of Celery workers | P1 |
| FR-5.6 | Failed jobs SHALL be retried up to 2 times with exponential backoff before marking as `failed` | P1 |

---

## 7. Non-Functional Requirements

| Category | Requirement |
|---|---|
| **Performance** | P95 end-to-end chart generation time < 8 seconds for JSON payloads under 50KB |
| **Scalability** | System must handle 50 concurrent chart generation requests without queue starvation |
| **Reliability** | API uptime SLA of 99.5% |
| **Input Limits** | Maximum JSON input size: 500KB. Maximum nesting depth: 15 levels |
| **Security** | All JSON payloads must be sanitized before being passed into LLM prompts (prompt injection prevention) |
| **Observability** | All job state transitions must be logged with timestamps for debugging |

---

## 8. Technical Stack

| Layer | Technology | Rationale |
|---|---|---|
| Frontend | React 18 + Vite | Fast dev server, component model |
| Charting | Mermaid.js | Industry standard, GitHub/Notion compatible |
| Backend Framework | FastAPI (Python 3.11+) | Async support, auto OpenAPI docs |
| Data Validation | Pydantic v2 | Type-safe request validation |
| AI / LLM | Google Gemini 1.5 Pro | Strong code/structured output, generous context window |
| Message Queue | Redis 7+ | Low-latency, simple key-value job store |
| Task Workers | Celery 5+ | Battle-tested Python async task framework |
| JSON Parser | Python `json` stdlib + custom DFS | No external dependency needed |
| Deployment | Docker Compose (dev), Kubernetes (prod) | Reproducible environments |

---

## 9. User Flow (Happy Path)

```
1. User lands on JellyFlow homepage
2. User pastes JSON or uploads a .json file
3. JSON is validated inline (green checkmark or red error)
4. User clicks "Generate Flowchart"
5. Frontend POST to /generate-flow → receives job_id
6. Loading spinner shown; frontend polls /job/{id} every 2 seconds
7. Celery worker picks up job, runs DFS parser, calls Gemini API
8. Worker stores Mermaid output in Redis
9. Frontend poll receives status: "complete"
10. Mermaid.js renders the flowchart on canvas
11. User exports as PNG or copies Mermaid code
```

---

## 10. Error Handling Matrix

| Scenario | System Behavior | User-Facing Message |
|---|---|---|
| Invalid JSON pasted | Rejected at Pydantic validation layer (HTTP 422) | "Invalid JSON. Please check your input." |
| JSON exceeds 500KB | Rejected before queuing (HTTP 413) | "File too large. Max size is 500KB." |
| LLM returns invalid Mermaid | Celery retries once; marks failed if second attempt fails | "Chart generation failed. Try again." |
| LLM API timeout (>30s) | Job marked failed; user notified | "AI service timed out. Please retry." |
| Redis connection lost | FastAPI returns 503 | "Service temporarily unavailable." |
| Job not found on poll | 404 returned | "Session expired. Please regenerate." |

---

## 11. Development Milestones

| Milestone | Deliverable | Estimated Effort |
|---|---|---|
| M1 — Core Parser | DFS JSON parser + unit tests | 2 days |
| M2 — AI Layer | Gemini integration + prompt tuning | 3 days |
| M3 — FastAPI Backend | `/generate-flow` + `/job/{id}` endpoints | 2 days |
| M4 — React Frontend | JSON input + Mermaid rendering + polling | 3 days |
| M5 — Queue Infrastructure | Redis + Celery integration + retry logic | 2 days |
| M6 — Integration & QA | End-to-end testing, bug fixes | 2 days |
| **Total** | | **~14 working days** |

---

## 12. Open Questions

| # | Question | Owner | Due |
|---|---|---|---|
| OQ-1 | Should we support multiple LLM backends (OpenAI as fallback)? | Engineering | M2 |
| OQ-2 | What is the maximum acceptable polling interval for UX? (2s vs 5s) | Product | M4 |
| OQ-3 | Should Mermaid output be stored long-term, or only for 1 hour? | Engineering | M5 |
| OQ-4 | Do we need user auth for v1, or is stateless (job_id only) acceptable? | Product | M3 |

---

## 13. Appendix — Sample Input/Output

**Input JSON:**
```json
{
  "user": {
    "id": 101,
    "name": "Alice",
    "roles": ["admin", "editor"],
    "address": {
      "city": "Kolkata",
      "country": "India"
    }
  }
}
```

**Expected Mermaid Output:**
```
graph TD;
  root --> user
  user --> id["id: 101"]
  user --> name["name: Alice"]
  user --> roles
  roles --> roles_0["admin"]
  roles --> roles_1["editor"]
  user --> address
  address --> city["city: Kolkata"]
  address --> country["country: India"]
```

**Rendered Result:** A top-down tree graph with `root` at the top branching into all child nodes.