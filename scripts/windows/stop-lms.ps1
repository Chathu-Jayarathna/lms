<#
.SYNOPSIS
    Cleanly stops the TGL AI-Powered LMS server (and optionally Ollama & Cloudflare Tunnel).
#>
param(
    [switch]$IncludeOllama,
    [switch]$IncludeTunnel
)

$ErrorActionPreference = 'SilentlyContinue'
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$RuntimeDir = Join-Path $RepoRoot '.runtime'
$PidFile = Join-Path $RuntimeDir 'lms.pids.json'

Write-Host 'Stopping TGL LMS services...' -ForegroundColor Yellow

# 1. Stop tracked PIDs if present
if (Test-Path $PidFile) {
    $state = Get-Content $PidFile -Raw | ConvertFrom-Json
    if ($state.lmsPid) {
        $p = Get-Process -Id $state.lmsPid -ErrorAction SilentlyContinue
        if ($p) {
            Stop-Process -Id $state.lmsPid -Force
            Write-Host "  Stopped LMS server PID $($state.lmsPid)." -ForegroundColor Green
        }
    }
    if ($IncludeOllama -and $state.ollamaPid) {
        $op = Get-Process -Id $state.ollamaPid -ErrorAction SilentlyContinue
        if ($op) {
            Stop-Process -Id $state.ollamaPid -Force
            Write-Host "  Stopped Ollama PID $($state.ollamaPid)." -ForegroundColor Green
        }
    }
    if ($IncludeTunnel -and $state.tunnelPid) {
        $tp = Get-Process -Id $state.tunnelPid -ErrorAction SilentlyContinue
        if ($tp) {
            Stop-Process -Id $state.tunnelPid -Force
            Write-Host "  Stopped Cloudflare Tunnel PID $($state.tunnelPid)." -ForegroundColor Green
        }
    }
    Remove-Item $PidFile -Force -ErrorAction SilentlyContinue
}

# 2. Ensure anything still listening on LMS port 5000 or embedded PGlite 5432 (spawned by node) is cleaned up
$portListeners = Get-NetTCPConnection -LocalPort 5000 -State Listen -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -Unique
foreach ($procId in $portListeners) {
    $proc = Get-Process -Id $procId -ErrorAction SilentlyContinue
    if ($proc -and $proc.ProcessName -eq 'node') {
        Stop-Process -Id $procId -Force
        Write-Host "  Stopped Node listener on port 5000 (PID $procId)." -ForegroundColor Green
    }
}

if ($IncludeOllama) {
    Get-Process -Name 'ollama' -ErrorAction SilentlyContinue | Stop-Process -Force
    Write-Host '  Stopped all Ollama processes.' -ForegroundColor Green
}

if ($IncludeTunnel) {
    Get-Process -Name 'cloudflared' -ErrorAction SilentlyContinue | Stop-Process -Force
    Write-Host '  Stopped cloudflared tunnel processes.' -ForegroundColor Green
}

Start-Sleep -Milliseconds 800
Write-Host 'TGL LMS shutdown complete.' -ForegroundColor Green
