---
name: startup_info
description: Information about how the application starts and runs
metadata:
  type: reference
---

## Application Startup

The application is launched via two scripts:

1. **`demarrer.vbs`** - Invisible VBScript launcher that runs `demarrer.ps1` without showing any window
2. **`demarrer.ps1`** - PowerShell script that manages the full startup process

### Startup Process (demarrer.ps1)

The PowerShell script performs these steps:

1. **Port check**: Verifies if port 8000 is already in use
2. **Python dependencies**: Installs requirements if needed
3. **Migrations**: Runs Django migrations if files changed
4. **Frontend build**: Builds React/Vite frontend if source changed
5. **Backend start**: Launches Django `runserver 127.0.0.1:8000` invisibly
6. **Readiness poll**: Waits up to 30s for backend to be ready
7. **Browser opens**: Launches default browser to `http://127.0.0.1:8000`

### Current Status ✅

The application is **already running**:

- **Django Backend**: `http://127.0.0.1:8000` - API confirmed working
- **API endpoint**: `http://127.0.0.1:8000/api/formations/` returns all 7 formations
- **Frontend**: Running at `http://localhost:5176` (via Claude Code browser)
- **System check**: "System check identified no issues (0 silenced)"

### How to Restart

If needed, run:
```
PowerShell -ExecutionPolicy Bypass -File "C:\Users\adamn\OneDrive\Desktop\gestion des formations et des inscriptions\projet4\demarrer.ps1"
```

Or use the VBScript shortcut on the desktop (`Centre de Formation.lnk`), which silently launches the PowerShell script.

**No errors** - the application is fully operational.