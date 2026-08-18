# JellyFlow - Quick Start Guide

## ✓ Status: All Errors Fixed and Code Running

### What Was Fixed

1. **Backend Server Entry Point** - Added missing uvicorn initialization to `backend/main.py`
2. **All tests passing** - Comprehensive tests verify all functionality works

### Current Status

- ✓ Backend server running on `http://localhost:8002`
- ✓ Frontend server running on `http://localhost:5173`
- ✓ All Python modules working correctly
- ✓ All TypeScript/JavaScript compiling without errors
- ✓ API endpoints responding correctly
- ✓ Mermaid flowchart generation working

### Quick Start (30 seconds)

**Terminal 1 (Backend):**
```bash
cd "c:\Users\omm prakash\OneDrive\Desktop\json to flowchat"
python backend\main.py
```
Wait for: `Application startup complete`

**Terminal 2 (Frontend):**
```bash
cd "c:\Users\omm prakash\OneDrive\Desktop\json to flowchat\frontend"
npm run dev
```
Wait for: `ready in xxx ms`

**Then:**
- Open browser to http://localhost:5173
- Paste JSON or upload a JSON file
- Click "Generate Flowchart"
- Watch the mermaid diagram appear!

### Test the API

```bash
python test_api_workflow.py
```

Expected output:
```
✓ Job submitted
✓ Job completed!
✓ Mermaid output received
```

### Verify Everything Works

```bash
python comprehensive_test.py
```

Expected output:
```
ALL TESTS PASSED! ✓
```

## File Structure
```
json to flowchart/
├── backend/
│   ├── main.py (✓ FIXED - now has uvicorn entry point)
│   ├── parser.py (✓ working)
│   ├── gemini_service.py (✓ working)
│   ├── requirements.txt (✓ all deps installed)
│   └── ...
├── frontend/
│   ├── src/
│   │   ├── App.tsx (✓ working)
│   │   └── components/MermaidChart.tsx (✓ working)
│   └── package.json (✓ all deps installed)
├── comprehensive_test.py (✓ all tests pass)
├── test_api_workflow.py (✓ API working)
└── ERROR_FIXES_REPORT.md (detailed report)
```

## Features Working

- ✓ Parse JSON input
- ✓ Validate JSON format
- ✓ Upload JSON files
- ✓ Generate flowcharts asynchronously
- ✓ Display Mermaid diagrams
- ✓ Copy Mermaid code
- ✓ Real-time status updates
- ✓ Error handling and reporting

## Key Endpoints

| Method | Endpoint | Purpose |
|--------|----------|---------|
| POST | `/generate-flow` | Submit JSON for processing |
| GET | `/job/{job_id}` | Check job status and get results |

## Environment

Make sure `.env` file exists with:
```
GEMINI_API_KEY=your_key_here
```

If not set, the app uses fallback mermaid generation (still works great!)

## Browser Access

- **Frontend:** http://localhost:5173
- **API Docs:** http://localhost:8002/docs
- **OpenAPI Schema:** http://localhost:8002/openapi.json

## Logs & Debugging

Backend logs show:
- Job submission
- Job processing
- Status updates
- Any errors

Check terminal output for diagnostic information.

## Next Steps

1. Try uploading a JSON file
2. Experiment with different JSON structures
3. Check the Mermaid code output
4. Customize colors in `frontend/src/components/MermaidChart.tsx`
5. Deploy to production

---

**Ready to use!** Start following the Quick Start steps above.
