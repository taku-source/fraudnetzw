# ============================================================
#  FraudNet ZW — System Launcher
#  Starts the FastAPI backend and Vite frontend, then opens
#  the browser when both services are ready.
# ============================================================

$ErrorActionPreference = "Stop"
$PROJECT_ROOT = Split-Path -Parent $MyInvocation.MyCommand.Path
$BACKEND_DIR  = Join-Path $PROJECT_ROOT "backend"
$FRONTEND_DIR = Join-Path $PROJECT_ROOT "frontend"
$BACKEND_URL  = "http://localhost:8000/docs"
$FRONTEND_URL = "http://localhost:5173"
$LOG_DIR      = Join-Path $PROJECT_ROOT "logs"

# ── Ensure log directory exists ──────────────────────────────
if (-not (Test-Path $LOG_DIR)) { New-Item -ItemType Directory $LOG_DIR | Out-Null }

# ── Console styling ──────────────────────────────────────────
function Write-Banner {
    Clear-Host
    $banner = @"
  _____ ___  ___   _   _ ____  _   _ _____ _______
 |  ___|  _ \/ _ \ | | | |  _ \| \ | | ____|_   _|
 | |_  | |_) / /_\ \| | | | | | |  \| |  _|   | |
 |  _| |  _ <|  _  || |_| | |_| | |\  | |___  | |
 |_|   |_| \_\_| |_/ \___/|____/|_| \_|_____| |_|
    FraudNet ZW  —  Intelligent Fraud Detection System
    Zimbabwe Financial Intelligence Operations Platform
"@
    Write-Host $banner -ForegroundColor Cyan
    Write-Host "  ════════════════════════════════════════════════════" -ForegroundColor DarkCyan
    Write-Host ""
}

function Write-Step([string]$msg, [string]$color = "White") {
    Write-Host "  ▶  $msg" -ForegroundColor $color
}

function Write-Ok([string]$msg) {
    Write-Host "  ✔  $msg" -ForegroundColor Green
}

function Write-Warn([string]$msg) {
    Write-Host "  ⚠  $msg" -ForegroundColor Yellow
}

function Write-Err([string]$msg) {
    Write-Host "  ✘  $msg" -ForegroundColor Red
}

# ── Dependency checks ─────────────────────────────────────────
function Assert-Command([string]$cmd, [string]$installHint) {
    if (-not (Get-Command $cmd -ErrorAction SilentlyContinue)) {
        Write-Err "$cmd not found. $installHint"
        Read-Host "Press Enter to exit"
        exit 1
    }
}

# ── Wait for a URL to respond ─────────────────────────────────
function Wait-ForUrl([string]$url, [string]$label, [int]$timeoutSec = 60) {
    $elapsed = 0
    Write-Host "  ⏳ Waiting for $label" -NoNewline -ForegroundColor DarkYellow
    while ($elapsed -lt $timeoutSec) {
        try {
            $resp = Invoke-WebRequest -Uri $url -TimeoutSec 2 -UseBasicParsing -ErrorAction Stop
            if ($resp.StatusCode -lt 500) {
                Write-Host " ready!" -ForegroundColor Green
                return $true
            }
        } catch { }
        Write-Host "." -NoNewline -ForegroundColor DarkGray
        Start-Sleep -Seconds 2
        $elapsed += 2
    }
    Write-Host " timed out!" -ForegroundColor Red
    return $false
}

# ── Kill any processes already using our ports ────────────────
function Clear-Port([int]$port) {
    $procs = netstat -ano | Select-String ":$port " | ForEach-Object {
        ($_ -split '\s+')[-1]
    } | Sort-Object -Unique
    foreach ($pid in $procs) {
        if ($pid -match '^\d+$' -and $pid -ne "0") {
            try { Stop-Process -Id $pid -Force -ErrorAction SilentlyContinue } catch { }
        }
    }
}

# ═══════════════════════════════════════════════════════════════
#  MAIN
# ═══════════════════════════════════════════════════════════════
Write-Banner

# 1. Dependency checks
Write-Step "Checking dependencies…" "Cyan"
Assert-Command "python"  "Install Python 3.11+ from https://python.org"
Assert-Command "node"    "Install Node.js 18+ from https://nodejs.org"
Assert-Command "npm"     "Install Node.js 18+ from https://nodejs.org"
Write-Ok "Python, Node, npm — all found"
Write-Host ""

# 2. Install backend dependencies if needed
Write-Step "Checking backend Python packages…" "Cyan"
$requirementsFile = Join-Path $BACKEND_DIR "requirements.txt"
if (Test-Path $requirementsFile) {
    try {
        python -m pip install -r $requirementsFile --quiet 2>&1 | Out-Null
        Write-Ok "Backend packages verified"
    } catch {
        Write-Warn "pip install had warnings — continuing anyway"
    }
}

# 3. Install frontend dependencies if node_modules missing
Write-Step "Checking frontend npm packages…" "Cyan"
$nodeModules = Join-Path $FRONTEND_DIR "node_modules"
if (-not (Test-Path $nodeModules)) {
    Write-Step "Installing frontend npm packages (first run)…" "Yellow"
    Set-Location $FRONTEND_DIR
    npm install --silent 2>&1 | Out-Null
    Set-Location $PROJECT_ROOT
}
Write-Ok "Frontend packages verified"
Write-Host ""

# 4. Free up ports if something is already running
Write-Step "Freeing ports 8000 and 5173…" "Cyan"
Clear-Port 8000
Clear-Port 5173
Start-Sleep -Seconds 1
Write-Ok "Ports cleared"
Write-Host ""

# 5. Seed the database (idempotent — safe to run every launch)
Write-Step "Seeding database (admin account + rules + customers)…" "Cyan"
$seedLog = Join-Path $LOG_DIR "seed.log"
try {
    $seedOutput = & python "$BACKEND_DIR\seed.py" 2>&1
    $seedOutput | Out-File $seedLog -Encoding utf8
    Write-Ok "Database ready"
} catch {
    Write-Warn "Seed script had warnings — see $seedLog"
}
Write-Host ""

# 6. Start the FastAPI backend in a new window
Write-Step "Starting FastAPI backend on http://localhost:8000 …" "Cyan"
$backendLog = Join-Path $LOG_DIR "backend.log"
$backendProcess = Start-Process powershell -ArgumentList @(
    "-NoExit",
    "-Command",
    "Set-Location '$BACKEND_DIR'; Write-Host 'FraudNet ZW Backend' -ForegroundColor Cyan; python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload 2>&1 | Tee-Object '$backendLog'"
) -PassThru -WindowStyle Normal
Write-Ok "Backend process started (PID $($backendProcess.Id))"

# 7. Start the Vite frontend in a new window
Write-Step "Starting Vite frontend on http://localhost:5173 …" "Cyan"
$frontendLog = Join-Path $LOG_DIR "frontend.log"
$frontendProcess = Start-Process powershell -ArgumentList @(
    "-NoExit",
    "-Command",
    "Set-Location '$FRONTEND_DIR'; Write-Host 'FraudNet ZW Frontend' -ForegroundColor Cyan; npm run dev 2>&1 | Tee-Object '$frontendLog'"
) -PassThru -WindowStyle Normal
Write-Ok "Frontend process started (PID $($frontendProcess.Id))"
Write-Host ""

# 8. Wait for services to be ready
Write-Step "Waiting for services to initialise…" "Yellow"
$backendReady  = Wait-ForUrl "http://localhost:8000/docs" "Backend  (port 8000)" 90
$frontendReady = Wait-ForUrl "http://localhost:5173"      "Frontend (port 5173)" 90
Write-Host ""

if ($backendReady -and $frontendReady) {
    Write-Ok  "Both services are live!"
} elseif (-not $backendReady) {
    Write-Warn "Backend may still be starting — check the backend terminal window"
} elseif (-not $frontendReady) {
    Write-Warn "Frontend may still be starting — check the frontend terminal window"
}

# 9. Open the browser
Write-Step "Opening FraudNet ZW in your browser…" "Cyan"
Start-Sleep -Seconds 1
Start-Process $FRONTEND_URL
Write-Host ""
Write-Host "  ════════════════════════════════════════════════════" -ForegroundColor DarkCyan
Write-Host "  FraudNet ZW is running!" -ForegroundColor Green
Write-Host ""
Write-Host "  Frontend : $FRONTEND_URL"           -ForegroundColor White
Write-Host "  Backend  : http://localhost:8000"    -ForegroundColor White
Write-Host "  API Docs : http://localhost:8000/docs" -ForegroundColor DarkGray
Write-Host ""
Write-Host "  Admin login:" -ForegroundColor DarkGray
Write-Host "    Email    : admin@fraudnetzw.co.zw" -ForegroundColor White
Write-Host "    Password : drowssap"               -ForegroundColor White
Write-Host ""
Write-Host "  Close this window or press Ctrl+C to stop the launcher." -ForegroundColor DarkGray
Write-Host "  (Backend and frontend windows must be closed separately.)" -ForegroundColor DarkGray
Write-Host ""

# Keep this window alive so the user can read the info
Read-Host "Press Enter to exit the launcher"
