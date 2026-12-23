# Finance Tracker: Windows -> QNAP source deployment
# Preview: powershell -ExecutionPolicy Bypass -File .\deploy_to_qnap.ps1
# Apply:   powershell -ExecutionPolicy Bypass -File .\deploy_to_qnap.ps1 -Apply
# Does NOT restart Docker or modify databases / docker-compose.yml.
[CmdletBinding()]
param([switch]$Apply)
$ErrorActionPreference = 'Stop'
$project = $PSScriptRoot
$backend = Join-Path $project 'backend'
$frontend = Join-Path $project 'frontend'
$nas = '\\192.168.2.20\Documents\FinanceTrackerDocker'
$nasBackend = Join-Path $nas 'backend'
$backupRoot = Join-Path $project '.deployment_backups'

function Require-File($path) {
    if (-not (Test-Path -LiteralPath $path -PathType Leaf)) { throw "Required file missing: $path" }
}
function Require-Directory($path) {
    if (-not (Test-Path -LiteralPath $path -PathType Container)) { throw "Required directory missing: $path" }
}
Require-Directory $backend
Require-Directory $frontend
Require-Directory $nasBackend
Require-File (Join-Path $backend 'main.py')
Require-File (Join-Path $backend 'Dockerfile')
Require-File (Join-Path $backend 'requirements.txt')
Require-File (Join-Path $frontend 'package.json')
Require-File (Join-Path $nas 'docker-compose.yml')

# Explicit source allowlist. Never enumerate databases, secrets, certificates, or dev-only scripts.
$items = New-Object 'System.Collections.Generic.List[object]'
function Add-Source($file, $relative) {
    $items.Add([pscustomobject]@{ Source=$file; Relative=$relative })
}
foreach ($name in @('main.py', 'Dockerfile', 'requirements.txt')) {
    Add-Source (Join-Path $backend $name) $name
}
foreach ($folder in @('auth','app')) {
    $sourceFolder = Join-Path $backend $folder
    Require-Directory $sourceFolder
    Get-ChildItem -LiteralPath $sourceFolder -Recurse -File | ForEach-Object {
        $relative = $_.FullName.Substring($backend.Length).TrimStart([char]92, [char]47)
        $segments = $relative -split '[\\/]'
        $blocked = @('__pycache__','dev_data','dev_certs','venv','.venv','node_modules','.git','static','backups')
        if (@($segments | Where-Object { $_ -in $blocked }).Count -gt 0) { return }
        # Only known application source types; do not deploy JSON/YAML/.env with possible secrets.
        if ($_.Extension -notin @('.py','.html','.css','.js','.sql')) { return }
        if ($_.Name -in @('launch.py','generate_dev_cert.py')) { return }
        Add-Source $_.FullName $relative
    }
}
Write-Host "Project: $project"
Write-Host "QNAP:    $nasBackend"
Write-Host "Backend source files selected: $($items.Count)"
Write-Host 'Production docker-compose.yml, databases, workbook, and secrets will NOT be copied or deleted.'

if (-not $Apply) {
    Write-Host "`nPREVIEW ONLY. No files will be changed."
    $items | ForEach-Object { Write-Host ('  backend/' + $_.Relative) }
    Write-Host 'On -Apply, npm run build will run and frontend/dist will be copied to backend/static.'
    Write-Host 'To deploy: powershell -ExecutionPolicy Bypass -File .\deploy_to_qnap.ps1 -Apply'
    exit 0
}

$confirmation = Read-Host 'Type DEPLOY to build and copy files to QNAP'
if ($confirmation -cne 'DEPLOY') { throw 'Cancelled. Nothing copied.' }

Write-Host "`nBuilding React..."
Push-Location $frontend
try {
    & npm.cmd run build
    if ($LASTEXITCODE -ne 0) { throw "React build failed (exit code $LASTEXITCODE). No files copied." }
} finally { Pop-Location }
$dist = Join-Path $frontend 'dist'
Require-Directory $dist
Require-File (Join-Path $dist 'index.html')

# Local backups of files that this script will overwrite; not a database backup.
$stamp = Get-Date -Format 'yyyyMMdd_HHmmss'
$backup = Join-Path $backupRoot $stamp
New-Item -ItemType Directory -Force -Path $backup | Out-Null
Write-Host "Backing up overwritten application files locally to $backup"
foreach ($item in $items) {
    $destination = Join-Path $nasBackend $item.Relative
    if (Test-Path -LiteralPath $destination -PathType Leaf) {
        $saved = Join-Path (Join-Path $backup 'backend') $item.Relative
        New-Item -ItemType Directory -Force -Path (Split-Path $saved -Parent) | Out-Null
        Copy-Item -LiteralPath $destination -Destination $saved -Force -ErrorAction Stop
    }
}
$nasStatic = Join-Path $nasBackend 'static'
if (Test-Path -LiteralPath $nasStatic -PathType Container) {
    $savedStatic = Join-Path $backup 'static'
    New-Item -ItemType Directory -Force -Path $savedStatic | Out-Null
    Copy-Item -Path (Join-Path $nasStatic '*') -Destination $savedStatic -Recurse -Force -ErrorAction Stop
}

Write-Host 'Copying backend source...'
foreach ($item in $items) {
    $destination = Join-Path $nasBackend $item.Relative
    New-Item -ItemType Directory -Force -Path (Split-Path $destination -Parent) | Out-Null
    Copy-Item -LiteralPath $item.Source -Destination $destination -Force -ErrorAction Stop
}
# React's hashed assets can accumulate; do not delete anything automatically.
New-Item -ItemType Directory -Force -Path $nasStatic | Out-Null
Copy-Item -Path (Join-Path $dist '*') -Destination $nasStatic -Recurse -Force -ErrorAction Stop
Write-Host "`nCOPY COMPLETE. Previous application files backed up to: $backup"
Write-Host 'IMPORTANT: Production is NOT restarted. Existing old static assets were not deleted.'
Write-Host 'Next on QNAP via PuTTY:'
Write-Host '  cd /share/CACHEDEV1_DATA/Documents/FinanceTrackerDocker'
Write-Host '  docker compose up -d --build'
Write-Host '  docker compose ps'
Write-Host '  docker compose logs --tail=50'
Write-Host 'Then verify login, Budget Details, Net Worth, and Manage Users over HTTPS.'
