<#
.SYNOPSIS
    Restores TGL LMS database records and uploaded learning materials from a verified backup snapshot.
#>
param(
    [string]$BackupPath
)

$ErrorActionPreference = 'Stop'
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$BackendDir = Join-Path $RepoRoot 'backend'
$BackupsRoot = Join-Path $BackendDir 'backups'

if (-not $BackupPath) {
    $latest = Get-ChildItem -Path $BackupsRoot -Directory -Filter 'backup-*' -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -First 1
    if (-not $latest) {
        throw "No backup snapshots found in $BackupsRoot. Pass -BackupPath explicitly."
    }
    $BackupPath = $latest.FullName
}

if (-not (Test-Path (Join-Path $BackupPath 'manifest.json'))) {
    throw "Invalid backup folder (missing manifest.json): $BackupPath"
}

$wasRunning = $false
try {
    $null = Invoke-RestMethod -Uri 'http://127.0.0.1:5000/api/v1/health' -TimeoutSec 2 -ErrorAction Stop
    $wasRunning = $true
} catch {}

if ($wasRunning) {
    Write-Host '[Restore] Stopping LMS server before database restoration...' -ForegroundColor Yellow
    & (Join-Path $PSScriptRoot 'stop-lms.ps1')
    Start-Sleep -Seconds 1
}

try {
    Write-Host "[Restore] Verifying SHA-256 checksums and restoring from: $BackupPath" -ForegroundColor Cyan
    Push-Location $BackendDir
    try {
        $env:UPLOAD_DIR = (Join-Path $BackendDir 'uploads')
        npx tsx src/scripts/backupRestore.ts restore "$BackupPath"
        if ($LASTEXITCODE -ne 0) {
            throw "Restore failed with exit code $LASTEXITCODE"
        }
    } finally {
        Pop-Location
    }
    Write-Host '[Restore] Database and storage files restored cleanly.' -ForegroundColor Green
} finally {
    if ($wasRunning) {
        Write-Host '[Restore] Restarting TGL LMS...' -ForegroundColor Yellow
        & (Join-Path $PSScriptRoot 'start-lms.ps1')
    }
}
