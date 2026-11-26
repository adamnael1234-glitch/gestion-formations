#Requires -Version 5.1
<#
.SYNOPSIS
    Lanceur production — Gestion des formations et des inscriptions.
    Une seule fenetre backend Django sur http://127.0.0.1:8000
    (sert le build React + l'API). Aucun processus visible.
    Idempotent : si le site tourne deja, ouvre juste le navigateur.
#>
param([switch]$NoBrowser)

$ErrorActionPreference = 'Stop'
$projectRoot = $PSScriptRoot
$backendDir  = Join-Path $projectRoot 'backend'
$frontendDir = Join-Path $projectRoot 'frontend'
$distDir     = Join-Path $frontendDir 'dist'
$cacheDir    = Join-Path $projectRoot '.cache'
$logDir      = Join-Path $projectRoot 'logs'
$errorLog    = Join-Path $logDir 'lanceur.log'
$pidFile     = Join-Path $cacheDir 'backend.pid'
$reqFile     = Join-Path $backendDir 'requirements.txt'
$migDir      = Join-Path $backendDir 'formations_app\migrations'
$dbFile      = Join-Path $backendDir 'db.sqlite3'
$pythonExe   = Join-Path $backendDir 'venv\Scripts\python.exe'
$siteUrl     = 'http://127.0.0.1:8000/'
$apiCheck    = 'http://127.0.0.1:8000/api/auth/csrf/'

New-Item -ItemType Directory -Force -Path $cacheDir, $logDir | Out-Null

$script:timings = @()
function Write-Log([string]$msg) {
    try { Add-Content -Path $errorLog -Value "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')  $msg" -Encoding UTF8 -ErrorAction Stop } catch { }
}
function Note-Timing([string]$name, [timespan]$d) {
    $script:timings += [pscustomobject]@{ Etape = $name; Secondes = [math]::Round($d.TotalSeconds, 2) }
}
function Show-ErrorBox([string]$msg) {
    try {
        Add-Type -AssemblyName System.Windows.Forms
        [System.Windows.Forms.MessageBox]::Show(
            $msg + "`n`nDetails : $errorLog",
            'Erreur de demarrage — Gestion des formations',
            'OK', 'Error') | Out-Null
    } catch {
        Write-Host "ERREUR: $msg" -ForegroundColor Red
    }
}
function Fail([string]$msg) {
    Write-Log "ERREUR: $msg"
    Show-ErrorBox $msg
    exit 1
}

function Test-TcpPort([int]$port, [int]$timeoutMs = 200) {
    try {
        $client = New-Object System.Net.Sockets.TcpClient
        $iar = $client.BeginConnect('127.0.0.1', $port, $null, $null)
        $ok = $iar.AsyncWaitHandle.WaitOne($timeoutMs)
        if ($ok) { $client.EndConnect($iar) }
        $client.Close()
        return [bool]$ok
    } catch { return $false }
}

function Test-AppHttp {
    # Invoke-WebRequest leve une exception sur 4xx/5xx : une reponse HTTP
    # d'erreur prouve quand meme que le serveur repond -> on l'accepte.
    try {
        $r = Invoke-WebRequest -Uri $apiCheck -UseBasicParsing -TimeoutSec 2
        return ($r.StatusCode -ge 200 -and $r.StatusCode -lt 500)
    } catch {
        $code = $null
        try { $code = [int]$_.Exception.Response.StatusCode } catch {}
        if ($code -and $code -lt 500) { return $true }
        return $false
    }
}

function Get-PortProcessId([int]$port) {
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

function Get-FileHash([string]$path) {
    if (-not (Test-Path $path)) { return '' }
    $sha = [System.Security.Cryptography.SHA256]::Create()
    $stream = [System.IO.File]::OpenRead($path)
    try { return ([BitConverter]::ToString($sha.ComputeHash($stream)) -replace '-','') }
    finally { $stream.Close() }
}

function Get-TreeHash([string]$dir) {
    # Hash du contenu d'un dossier (chemins relatifs + tailles + dates)
    if (-not (Test-Path $dir)) { return '' }
    $items = Get-ChildItem -Path $dir -Recurse -File -ErrorAction SilentlyContinue |
             Sort-Object FullName
    $sb = New-Object System.Text.StringBuilder
    foreach ($f in $items) {
        [void]$sb.Append($f.FullName.Substring($dir.Length)).Append('|').Append($f.Length).Append('|').Append($f.LastWriteTimeUtc.Ticks).Append("`n")
    }
    $sha = [System.Security.Cryptography.SHA256]::Create()
    $bytes = [System.Text.Encoding]::UTF8.GetBytes($sb.ToString())
    return ([BitConverter]::ToString($sha.ComputeHash($bytes)) -replace '-','')
}

function Read-Stamp([string]$file) {
    if (Test-Path $file) { return (Get-Content $file -First 1 -ErrorAction SilentlyContinue) }
    return ''
}
function Write-Stamp([string]$file, [string]$value) {
    Set-Content -Path $file -Value $value -Encoding ascii
}

try {
    $swTotal = [System.Diagnostics.Stopwatch]::StartNew()

    # ---------- 0. Deja lance ? (chemin ultra-rapide) ----------
    $sw = [System.Diagnostics.Stopwatch]::StartNew()
    if (Test-TcpPort 8000) {
        if (Test-AppHttp) {
            Note-Timing 'Site deja actif (verification)' $sw.Elapsed
            Write-Log "Site deja actif : navigateur ouvert."
            if (-not $NoBrowser) { Start-Process $siteUrl }
            exit 0
        }
        # Port occupe mais ce n'est pas notre app
        $procId = Get-PortProcessId 8000
        if ($procId -and (Test-ProjectProcess $procId)) {
            Write-Log "Processus projet zombie (PID $procId) termine."
            Stop-Process -Id $procId -Force -ErrorAction SilentlyContinue
            Start-Sleep -Milliseconds 500
        } else {
            $nom = ''
            try { $nom = (Get-Process -Id $procId -ErrorAction Stop).ProcessName } catch { }
            Fail "Le port 8000 est deja utilise par un autre programme ($nom, PID $procId). Fermez-le puis relancez."
        }
    }
    Note-Timing 'Verification port 8000' $sw.Elapsed

    # ---------- 1. Pre-requis ----------
    $sw = [System.Diagnostics.Stopwatch]::StartNew()
    if (-not (Test-Path $pythonExe)) { Fail "Environnement Python introuvable : $pythonExe`nRelancez une fois demarrer-dev.bat pour preparer le projet." }
    Note-Timing 'Pre-requis' $sw.Elapsed

    # ---------- 2. pip install (si requirements.txt a change) ----------
    $sw = [System.Diagnostics.Stopwatch]::StartNew()
    $reqHash = Get-FileHash $reqFile
    $pipStamp = Join-Path $cacheDir 'requirements.hash'
    if ((Read-Stamp $pipStamp) -ne $reqHash) {
        Write-Host "Installation des dependances Python..." -ForegroundColor DarkYellow
        $pipLog = Join-Path $logDir 'pip-install.log'
        & $env:ComSpec /c "`"$pythonExe`" -m pip install -r `"$reqFile`" --quiet --disable-pip-version-check 1>>`"$pipLog`" 2>&1"
        if ($LASTEXITCODE -ne 0) { Fail "pip install a echoue. Voir logs\pip-install.log" }
        Write-Stamp $pipStamp $reqHash
    }
    Note-Timing 'pip install (si requis)' $sw.Elapsed

    # ---------- 3. Migrations (si les fichiers ont change) ----------
    $sw = [System.Diagnostics.Stopwatch]::StartNew()
    $migHash = Get-TreeHash $migDir
    $migStampFile = Join-Path $cacheDir 'migrations.hash'
    if ((Read-Stamp $migStampFile) -ne $migHash -or -not (Test-Path $dbFile)) {
        Write-Host "Migrations Django..." -ForegroundColor DarkYellow
        $migLog = Join-Path $logDir 'backend-migrate.log'
        Push-Location $backendDir
        try {
            & $env:ComSpec /c "`"$pythonExe`" manage.py migrate --noinput 1>>`"$migLog`" 2>&1"
            if ($LASTEXITCODE -ne 0) { Fail "python manage.py migrate a echoue. Voir logs\backend-migrate.log" }
        } finally { Pop-Location }
        Write-Stamp $migStampFile $migHash
    }
    Note-Timing 'Migrations (si requises)' $sw.Elapsed

    # ---------- 4. Build frontend (si src/package/lockfile ont change) ----------
    $sw = [System.Diagnostics.Stopwatch]::StartNew()
    $viteEntry = Join-Path $frontendDir 'node_modules\vite\bin\vite.js'
    $pkgFile   = Join-Path $frontendDir 'package.json'
    $lockFile  = Join-Path $frontendDir 'package-lock.json'
    $envProd   = Join-Path $frontendDir '.env.production'
    $feStamp   = Join-Path $cacheDir 'frontend.hash'

    $needBuild = -not (Test-Path (Join-Path $distDir 'index.html'))
    if (-not $needBuild) {
        $curHash = @(
            (Get-TreeHash (Join-Path $frontendDir 'src')),
            (Get-FileHash $pkgFile),
            (Get-FileHash $lockFile),
            (Get-FileHash $envProd)
        ) -join '|'
        if ((Read-Stamp $feStamp) -ne $curHash) { $needBuild = $true }
        $script:frontendHash = $curHash
    } else {
        $script:frontendHash = @(
            (Get-TreeHash (Join-Path $frontendDir 'src')),
            (Get-FileHash $pkgFile),
            (Get-FileHash $lockFile),
            (Get-FileHash $envProd)
        ) -join '|'
    }

    if ($needBuild) {
        # node_modules present ? sinon npm install
        $needNpm = -not (Test-Path $viteEntry)
        if (-not $needNpm) {
            $nmStamp = Join-Path $frontendDir 'node_modules\.install.stamp'
            $stampRaw = Read-Stamp $nmStamp
            $stampTicks = 0
            [void][int64]::TryParse($stampRaw, [ref]$stampTicks)
            $newest = @($pkgFile, $lockFile) | ForEach-Object { if (Test-Path $_) { (Get-Item $_).LastWriteTimeUtc.Ticks } } | Measure-Object -Maximum
            if ($stampTicks -eq 0 -or ($newest.Maximum -gt $stampTicks)) { $needNpm = $true }
        }
        if ($needNpm) {
            Write-Host "npm install..." -ForegroundColor DarkYellow
            $npmLog = Join-Path $logDir 'npm-install.log'
            Push-Location $frontendDir
            try {
                & $env:ComSpec /c "npm.cmd install --no-audit --no-fund 1>>`"$npmLog`" 2>&1"
                if ($LASTEXITCODE -ne 0) { Fail "npm install a echoue. Voir logs\npm-install.log" }
                @($pkgFile, $lockFile) | ForEach-Object { if (Test-Path $_) { $_.LastWriteTimeUtc.Ticks } } |
                    Measure-Object -Maximum | ForEach-Object { Write-Stamp $nmStamp $_.Maximum }
            } finally { Pop-Location }
        }
        # Node doit exister pour builder
        if (-not (Get-Command node.exe -ErrorAction SilentlyContinue)) {
            Fail "Node.js introuvable : impossible de builder le frontend. Installez Node.js LTS."
        }
        Write-Host "Build du frontend..." -ForegroundColor DarkYellow
        $buildLog = Join-Path $logDir 'frontend-build.log'
        Push-Location $frontendDir
        try {
            & $env:ComSpec /c "npm.cmd run build 1>>`"$buildLog`" 2>&1"
            if ($LASTEXITCODE -ne 0) { Fail "npm run build a echoue. Voir logs\frontend-build.log" }
        } finally { Pop-Location }
        Write-Stamp $feStamp $script:frontendHash
    }
    if (-not (Test-Path (Join-Path $distDir 'index.html'))) {
        Fail "frontend\dist\index.html introuvable apres le build."
    }
    Note-Timing 'Build frontend (si requis)' $sw.Elapsed

    # ---------- 5. Demarrage Django cache ----------
    $sw = [System.Diagnostics.Stopwatch]::StartNew()
    $backendLog = Join-Path $logDir 'backend.log'
    $backendErr = Join-Path $logDir 'backend-error.log'
    $proc = Start-Process -FilePath $pythonExe `
        -ArgumentList 'manage.py','runserver','127.0.0.1:8000','--noreload','--skip-checks' `
        -WorkingDirectory $backendDir `
        -WindowStyle Hidden `
        -RedirectStandardOutput $backendLog `
        -RedirectStandardError $backendErr `
        -PassThru
    Set-Content -Path $pidFile -Value $proc.Id -Encoding ascii
    Write-Log "Backend lance (PID $($proc.Id), cache)."
    Note-Timing 'Lancement backend' $sw.Elapsed

    # ---------- 6. Readiness : poll TCP toutes les 100 ms ----------
    $sw = [System.Diagnostics.Stopwatch]::StartNew()
    $deadline = (Get-Date).AddSeconds(30)
    $ready = $false
    while ((Get-Date) -lt $deadline) {
        if (Test-TcpPort 8000 100) {
            if (Test-AppHttp) { $ready = $true; break }
        }
        if ($proc.HasExited) { break }
        Start-Sleep -Milliseconds 100
    }
    Note-Timing 'Readiness' $sw.Elapsed

    if (-not $ready) {
        $dump = Join-Path $logDir 'dernier_echec.txt'
        $tail = @()
        $tail += Get-Content $backendLog -Tail 30 -ErrorAction SilentlyContinue
        $tail += Get-Content $backendErr -Tail 30 -ErrorAction SilentlyContinue
        try { Set-Content -Path $dump -Value $tail -Encoding UTF8 -ErrorAction Stop }
        catch { Set-Content -Path ($dump + '.log') -Value $tail -Encoding UTF8 -ErrorAction SilentlyContinue }
        Fail "Le site n'a pas demarre en 30s.`nVoir logs\dernier_echec.txt et logs\backend-error.log"
    }

    # ---------- 7. Navigateur ----------
    $sw = [System.Diagnostics.Stopwatch]::StartNew()
    if (-not $NoBrowser) { Start-Process $siteUrl }
    Note-Timing 'Ouverture navigateur' $sw.Elapsed

    Write-Log ("Lancement OK en {0}s (PID {1})." -f [math]::Round($swTotal.Elapsed.TotalSeconds,1), $proc.Id)
    foreach ($t in $script:timings) { Write-Log ("  {0}: {1}s" -f $t.Etape, $t.Secondes) }
    exit 0
}
catch {
    Fail $_.Exception.Message
}
