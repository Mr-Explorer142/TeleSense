# TeleSense Frontend

React + Vite dashboard for the TeleSense telecom feedback analyzer.

See the [project README](../README.md) for setup and usage instructions.

```bash
npm install
npm run dev
```

The dev server runs at <http://localhost:5173> and expects the FastAPI backend
at <http://localhost:8000>. Configure the API URL in `.env`:

```dotenv
VITE_API_URL=http://localhost:8000
```
