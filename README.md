# ✨ JellyFlow

> ⚡ Next-gen JSON to Flowchart converter featuring an interactive infinite canvas, AI-powered sequence parsing, and SVG diagram exports.

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![React](https://img.shields.io/badge/Frontend-React%20%2B%20TypeScript-61dafb.svg)](https://reactjs.org/)
[![FastAPI](https://img.shields.io/badge/Backend-FastAPI%20%2B%20Python-009688.svg)](https://fastapi.tiangolo.com/)

---

## 🌟 Key Features

- **🌌 Infinite Canvas**: Pointer-centered mouse zoom, smooth pan, SVG cubic Bezier connecting edges, status dot badges, and draggable node cards.
- **🤖 Dual Parsing Engine**:
  - **Gemini LLM Parser**: Converts JSON structure into Mermaid flowcharts via Google Gemini API.
  - **Deterministic Python AST Fallback**: Instant local graph parsing when offline or rate-limited.
- **🎨 Multi-View Panel**:
  - **Infinite Canvas**: Interactive node-link cards with drag & zoom controls.
  - **Mermaid Flowchart**: Visual SVG flowchart rendering.
  - **Mermaid Code**: Full syntax view with 1-click clipboard copy.
- **📸 High-Res PNG Export**: Export high-definition diagram renders directly from the browser.
- **🛡️ Full Error & Timeout Handling**: Background task GC protection in FastAPI and client-side polling timeouts to ensure zero hung states.

---

## 🚀 Quick Start

### 1. Prerequisites
- **Node.js**: v18+
- **Python**: 3.9+

### 2. Environment Setup
Create a `.env` file in the project root:
```env
GEMINI_API_KEY=your_google_gemini_api_key_here
```

### 3. Backend Setup & Run
```bash
cd backend
pip install -r requirements.txt
python main.py
# Server running at http://localhost:8002
```

### 4. Frontend Setup & Run
```bash
cd frontend
npm install
npm run dev
# Web App running at http://localhost:5173
```

---

## 📁 Repository Structure

```text
jellyflow/
├── backend/
│   ├── main.py             # FastAPI Server & Async Job Store
│   ├── parser.py           # Universal JSON AST Node Parser
│   ├── gemini_service.py   # Gemini AI & Fallback Renderer
│   └── requirements.txt    # Python Dependencies
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── InfiniteCanvasFlow.tsx  # Interactive Canvas Viewer
│   │   │   ├── MermaidChart.tsx        # SVG Mermaid Renderer
│   │   │   └── MermaidCodeView.tsx     # Syntax Code Inspector
│   │   ├── App.tsx                     # Main App Shell & Workspace
│   │   └── index.css                   # Glassmorphic Styling System
│   └── package.json
├── .env.example
├── .gitignore
└── README.md
```

---

## 📄 License
[MIT](LICENSE)
