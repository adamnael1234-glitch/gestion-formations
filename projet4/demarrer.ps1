#Requires -Version 5.1
<#
.SYNOPSIS
    Lanceur unique — Gestion des formations et des inscriptions.
    Idempotent : si tout tourne deja, rouvre juste le navigateur.
    Backend et frontend demarrent en parallele ; navigateur ouvert des que
    les deux repondent.
#>
param([switch]$NoBrowser)

$ErrorActionPreference = 'Stop'
$projectRoot = $PSScriptRoot
$backendDir  = Join-Path $projectRoot 'backend'
$frontendDir = Join-Path $projectRoot 'frontend'
$logDir      = Join-Path $projectRoot 'logs'
$errorLog    = Join-Path $logDir 'lanceur.log'
$pythonExe   = Join-Path $backendDir 'venv\Scripts\python.exe'
$frontendUrl = 'http://127.0.0.1:5173/'
$apiUrl      = 'http://127.0.0.1:8000/api/formations/'

New-Item -ItemType Directory -Force -Path $logDir | Out-Null

$script:timings = @()
function Write-Log([string]$msg) {
    try {
        Add-Content -Path $errorLog -Value "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')  $msg" -Encoding UTF8 -ErrorAction Stop
    } catch { }
}
function Note-Timing([string]$name, [timespan]$d) {
    $script:timings += [pscustomobject]@{ Etape = $name; Secondes = [math]::Round($d.TotalSeconds, 2) }
}
function Show-Timings {
    Write-Host ""
    Write-Host "  --- Temps de demarrage ---" -ForegroundColor DarkCyan
    foreach ($t in $script:timings) { Write-Host ("    {0,-38} {1,6} s" -f $t.Etape, $t.Secondes) }
    Write-Host ""
}

function Fail([string]$msg) {
    Show-Timings
    Write-Log "ERREUR: $msg"
    Write-Host ""
    Write-Host "==================================================" -ForegroundColor Red
    Write-Host "  ERREUR DE DEMARRAGE" -ForegroundColor Red
    Write-Host "  $msg" -ForegroundColor Red
    Write-Host "  Details : $errorLog" -ForegroundColor Red
    Write-Host "==================================================" -ForegroundColor Red
    Write-Host ""
    Start-Sleep -Seconds 5
    exit 1
}

function Test-TcpPort([int]$port) {
    # Test TCP ultra-rapide : refuse immediatement si rien n'ecoute
    try {
        $client = New-Object System.Net.Sockets.TcpClient
        $iar = $client.BeginConnect('127.0.0.1', $port, $null, $null)
        $ok = $iar.AsyncWaitHandle.WaitOne(300)
        if ($ok) { $client.EndConnect($iar) }
        $client.Close()
        return [bool]$ok
    } catch { return $false }
}

function Test-Url([string]$url) {
    # D'abord TCP (rapide) : si le port est ferme, inutile de payer le timeout HTTP
    if ($url -match ':(\d+)/') {
        if (-not (Test-TcpPort ([int]$Matches[1]))) { return $false }
    }
    try {
        $r = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 2
        return ($r.StatusCode -ge 200 -and $r.StatusCode -lt 500)
    } catch { return $false }
}

function Get-PortProcessId([int]$port) {
    # netstat -ano est ~10x plus rapide que Get-NetTCPConnection
    $line = netstat -ano | Select-String -Pattern "LISTENING" |
            Where-Object { $_.Line -match ":$port\s" } | Select-Object -First 1
    if ($line -and ($line.Line -split '\s+')[-1] -match '^\d+$') {
        return [int]($line.Line -split '\s+')[-1]
    }
    return $null
}

function Test-ProjectProcess($procId) {
    try {
        $proc = Get-CimInstance Win32_Process -Filter "ProcessId=$procId" -ErrorAction Stop
        $cl = "$($proc.CommandLine) $($proc.ExecutablePath)"
        return ($cl -like "*$backendDir*" -or $cl -like "*$frontendDir*" -or
                $cl -like '*manage.py*runserver*' -or $cl -like '*vite*')
    } catch { return $false }
}

function Stop-PortIfOurs([int]$port) {
    $procId = Get-PortProcessId $port
    if (-not $procId) { return }
    if (Test-ProjectProcess $procId) {
        Write-Host "  Port $port : processus du projet (PID $procId) termine." -ForegroundColor DarkYellow
        Stop-Process -Id $procId -Force -ErrorAction SilentlyContinue
        Start-Sleep -Milliseconds 500
    } else {
        Fail "Le port $port est deja utilise par un autre programme (PID $procId). Fermez-le puis relancez."
    }
}

function Get-FilesHash([string]$dir) {
    # Hash stable du contenu d'un dossier (chemins relatifs + tailles + dates)
    if (-not (Test-Path $dir)) { return '' }
    $items = Get-ChildItem -Path $dir -Recurse -File -ErrorAction SilentlyContinue |
             Sort-Object FullName
    $sb = New-Object System.Text.StringBuilder
    foreach ($f in $items) {
        [void]$sb.Append($f.FullName.Substring($dir.Length)).Append('|').Append($f.Length).Append('|').Append($f.LastWriteTimeUtc.Ticks).Append("`n")
    }
    $bytes = [System.Text.Encoding]::UTF8.GetBytes($sb.ToString())
    $sha = [System.Security.Cryptography.SHA256]::Create()
    return ([BitConverter]::ToString($sha.ComputeHash($bytes)) -replace '-','')
}

try {
    $swTotal = [System.Diagnostics.Stopwatch]::StartNew()
    Write-Host "=== Lancement de l'application ===" -ForegroundColor Cyan

    # ---------- 0. Idempotence ----------
    $sw = [System.Diagnostics.Stopwatch]::StartNew()
    $backendOk  = Test-Url $apiUrl
    $frontendOk = Test-Url $frontendUrl
    Note-Timing 'Verification etat actuel' $sw.Elapsed
    if ($backendOk -and $frontendOk) {
        Write-Host "Application deja en cours d'execution." -ForegroundColor Green
        Show-Timings
        if (-not $NoBrowser) { Start-Process $frontendUrl }
        exit 0
    }

    # ---------- 1. Pre-requis ----------
    $sw = [System.Diagnostics.Stopwatch]::StartNew()
    $pythonCmd = Get-Command python -ErrorAction SilentlyContinue
    if (-not $pythonCmd) { $pythonCmd = Get-Command py -ErrorAction SilentlyContinue }
    if (-not $pythonCmd) { Fail "Python introuvable. Installez Python 3.10+ depuis python.org." }
    if (-not (Get-Command node.exe -ErrorAction SilentlyContinue)) { Fail "Node.js introuvable. Installez Node.js LTS depuis nodejs.org." }
    if (-not (Get-Command npm.cmd -ErrorAction SilentlyContinue)) { Fail "npm introuvable. Reinstallez Node.js." }
    Note-Timing 'Pre-requis (Python/Node)' $sw.Elapsed

    # ---------- 2. Ports zombies ----------
    $sw = [System.Diagnostics.Stopwatch]::StartNew()
    Stop-PortIfOurs 8000
    Stop-PortIfOurs 5173
    Note-Timing 'Nettoyage ports' $sw.Elapsed

    # ---------- 3. Backend : venv + deps + migrations (conditionnel) ----------
    $sw = [System.Diagnostics.Stopwatch]::StartNew()
    if (-not (Test-Path $pythonExe)) {
        Write-Host "  Creation de l'environnement virtuel..." -ForegroundColor DarkYellow
        if ($pythonCmd.Source -like '*\py.exe') {
            & py -3 -m venv (Join-Path $backendDir 'venv')
        } else {
            & python -m venv (Join-Path $backendDir 'venv')
        }
        if ($LASTEXITCODE -ne 0) { Fail "Creation du venv echouee." }
    }
    if (-not (Test-Path $pythonExe)) { Fail "venv introuvable : $pythonExe" }
    Note-Timing 'Venv backend' $sw.Elapsed

    $sw = [System.Diagnostics.Stopwatch]::StartNew()
    $reqFile = Join-Path $backendDir 'requirements.txt'
    $stampFile = Join-Path $backendDir 'venv\.requirements.stamp'
    $needPip = $true
    if ((Test-Path $stampFile) -and (Test-Path $reqFile)) {
        if ((Get-Item $reqFile).LastWriteTime -le (Get-Item $stampFile).LastWriteTime) { $needPip = $false }
    }
    if ($needPip) {
        Write-Host "  Installation des dependances Python..." -ForegroundColor DarkYellow
        $pipLog = Join-Path $logDir 'pip-install.log'
        & $env:ComSpec /c "`"$pythonExe`" -m pip install -r `"$reqFile`" --quiet --disable-pip-version-check 1>>`"$pipLog`" 2>&1"
        if ($LASTEXITCODE -ne 0) { Fail "pip install a echoue. Voir logs\pip-install.log" }
        New-Item -ItemType File -Force -Path $stampFile | Out-Null
        (Get-Item $reqFile).LastWriteTime | Out-File $stampFile -Encoding ascii
    }
    Note-Timing 'pip install (si requis)' $sw.Elapsed

    $sw = [System.Diagnostics.Stopwatch]::StartNew()
    $migDir = Join-Path $backendDir 'formations_app\migrations'
    $migStamp = Join-Path $logDir '.migrate.stamp'
    $migHash = Get-FilesHash $migDir
    $needMigrate = $true
    if ((Test-Path $migStamp) -and (Test-Path (Join-Path $backendDir 'db.sqlite3'))) {
        if ((Get-Content $migStamp -Raw).Trim() -eq $migHash) { $needMigrate = $false }
    }
    if ($needMigrate) {
        Write-Host "  Migrations Django..." -ForegroundColor DarkYellow
        $migLog = Join-Path $logDir 'backend-migrate.log'
        Push-Location $backendDir
        try {
            & $env:ComSpec /c "`"$pythonExe`" manage.py migrate --noinput 1>>`"$migLog`" 2>&1"
            if ($LASTEXITCODE -ne 0) { Fail "python manage.py migrate a echoue. Voir logs\backend-migrate.log" }
        } finally { Pop-Location }
        Set-Content -Path $migStamp -Value $migHash -Encoding ascii
    }
    Note-Timing 'Migrations (si requis)' $sw.Elapsed

    # ---------- 4. Lancement PARALLELE backend + frontend ----------
    $sw = [System.Diagnostics.Stopwatch]::StartNew()
    $backendLog  = Join-Path $logDir 'backend.log'
    $frontendLog = Join-Path $logDir 'frontend.log'
    $cmdB = "title Backend Django && cd /d `"$backendDir`" && `"$pythonExe`" manage.py runserver 127.0.0.1:8000 --noreload --skip-checks 1>>`"$backendLog`" 2>&1"
    Start-Process -FilePath $env:ComSpec -ArgumentList '/k', $cmdB | Out-Null
    Write-Log "Backend lance (fenetre Backend)."

    # npm install seulement si node_modules absent ou package.json/lockfile plus recent
    $viteEntry = Join-Path $frontendDir 'node_modules\vite\bin\vite.js'
    $pkgFile   = Join-Path $frontendDir 'package.json'
    $lockFile  = Join-Path $frontendDir 'package-lock.json'
    $nmStamp   = Join-Path $frontendDir 'node_modules\.install.stamp'
    $needNpm = -not (Test-Path $viteEntry)
    if (-not $needNpm -and (Test-Path $nmStamp)) {
        $stampRaw = (Get-Content $nmStamp -First 1 -ErrorAction SilentlyContinue)
        $stampTicks = 0
        [void][int64]::TryParse($stampRaw, [ref]$stampTicks)
        $newest = @($pkgFile, $lockFile) | ForEach-Object { if (Test-Path $_) { (Get-Item $_).LastWriteTimeUtc.Ticks } } | Measure-Object -Maximum
        if ($stampTicks -eq 0 -or ($newest.Maximum -gt $stampTicks)) { $needNpm = $true }
    }
    if ($needNpm) {
        Write-Host "  npm install en cours (peut prendre quelques minutes)..." -ForegroundColor DarkYellow
        $npmLog = Join-Path $logDir 'npm-install.log'
        Push-Location $frontendDir
        try {
            & $env:ComSpec /c "npm.cmd install --no-audit --no-fund 1>>`"$npmLog`" 2>&1"
            if ($LASTEXITCODE -ne 0) { Fail "npm install a echoue. Voir logs\npm-install.log" }
            New-Item -ItemType Directory -Force -Path (Join-Path $frontendDir 'node_modules') | Out-Null
            @($pkgFile, $lockFile) | ForEach-Object { if (Test-Path $_) { $_.LastWriteTimeUtc.Ticks } } |
                Measure-Object -Maximum | ForEach-Object { Set-Content -Path $nmStamp -Value $_.Maximum -Encoding ascii }
        } finally { Pop-Location }
    }
    Note-Timing 'npm install (si requis)' $sw.Elapsed

    $cmdF = "title Frontend Vite && cd /d `"$frontendDir`" && npm.cmd run dev -- --host 127.0.0.1 --port 5173 --strictPort 1>>`"$frontendLog`" 2>&1"
    Start-Process -FilePath $env:ComSpec -ArgumentList '/k', $cmdF | Out-Null
    Write-Log "Frontend lance (fenetre Frontend, port 5173 strict)."
    Note-Timing 'Lancement fenetres backend+frontend' $sw.Elapsed

    # ---------- 5. Attente des DEUX services en parallele (poll 250 ms) ----------
    $sw = [System.Diagnostics.Stopwatch]::StartNew()
    $deadline = (Get-Date).AddSeconds(90)
    $backendReady = $false; $frontendReady = $false
    while ((Get-Date) -lt $deadline -and -not ($backendReady -and $frontendReady)) {
        if (-not $backendReady)  { $backendReady  = Test-Url $apiUrl }
        if (-not $frontendReady) { $frontendReady = Test-Url $frontendUrl }
        if (-not ($backendReady -and $frontendReady)) { Start-Sleep -Milliseconds 250 }
    }
    Note-Timing 'Attente readiness (parallele)' $sw.Elapsed

    if (-not $backendReady) {
        $tail = Get-Content $backendLog -Tail 30 -ErrorAction SilentlyContinue
        Fail "Le backend n'a pas repondu apres 90s. Logs\backend.log :`n$($tail -join "`n")"
    }
    if (-not $frontendReady) {
        $tail = Get-Content $frontendLog -Tail 30 -ErrorAction SilentlyContinue
        Fail "Le frontend n'a pas repondu apres 90s. Logs\frontend.log :`n$($tail -join "`n")"
    }
    Write-Host "  Backend et frontend prets." -ForegroundColor Green

    # ---------- 6. Navigateur ----------
    $sw = [System.Diagnostics.Stopwatch]::StartNew()
    if (-not $NoBrowser) { Start-Process $frontendUrl }
    Note-Timing 'Ouverture navigateur' $sw.Elapsed

    Write-Host ""
    Write-Host "============================================" -ForegroundColor Green
    Write-Host "  Application lancee avec succes !" -ForegroundColor Green
    Write-Host "  Frontend : $frontendUrl" -ForegroundColor Green
    Write-Host "  API     : http://127.0.0.1:8000/api/" -ForegroundColor Green
    Write-Host "  Logs    : $logDir" -ForegroundColor Green
    Write-Host "============================================" -ForegroundColor Green
    Note-Timing 'TOTAL' $swTotal.Elapsed
    Write-Log "Lancement reussi en $([math]::Round($swTotal.Elapsed.TotalSeconds,1))s."
    Show-Timings
    exit 0
}
catch {
    Fail $_.Exception.Message
}
