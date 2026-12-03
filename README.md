# City Tycoon

A browser city/business tycoon game. Static files only — no build step.

- `index.html` — page, styles and import map
- `src/` — game modules (`main.js` is the entry point)

## Run locally

Serve the folder over HTTP (ES modules don't load from `file://`):

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.

Also published as a Claude artifact: https://claude.ai/artifact/1L3n3DVUWbppgkzzE1QB6c
