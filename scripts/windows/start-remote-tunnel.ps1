<#
.SYNOPSIS
    Exposes ONLY the secured TGL LMS web app (http://127.0.0.1:5000) via zero-cost Cloudflare Tunnel (HTTPS).
.DESCRIPTION
    PostgreSQL (5432) and Ollama (11434) remain strictly bound to localhost and are NEVER exposed.
    Default mode uses Cloudflare Quick Tunnel (zero cost, no domain required, temporary *.trycloudflare.com URL).
    Use -TunnelName "<name>" only if you already have a domain configured with Cloudflare Named Tunnel.
#>
param(
    [string]$TunnelName
)

$ErrorActionPreference = 'Stop'

# Ensure LMS is running locally on loopback 127.0.0.1:5000
& (Join-Path $PSScriptRoot 'start-lms.ps1') -LocalOnly

# Locate cloudflared executable
$cloudflared = Get-Command cloudflared -ErrorAction SilentlyContinue
if (-not $cloudflared) {
    $commonPaths = @(
        'C:\Program Files (x86)\cloudflared\cloudflared.exe',
        'C:\Program Files\cloudflared\cloudflared.exe',
        (Join-Path $env:LOCALAPPDATA 'Programs\cloudflared\cloudflared.exe')
    )
    foreach ($p in $commonPaths) {
        if (Test-Path $p) {
            $cloudflared = Get-Item $p
            break
        }
    }
}

if (-not $cloudflared) {
    Write-Host ''
    Write-Host '[ACTION REQUIRED] cloudflared is not installed on this computer.' -ForegroundColor Red
    Write-Host 'Install official Cloudflare Tunnel client (zero cost) via ONE of these methods:' -ForegroundColor Yellow
    Write-Host '  Option 1 (Winget):  winget install --id Cloudflare.cloudflared' -ForegroundColor White
    Write-Host '  Option 2 (Official): https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.msi' -ForegroundColor White
    Write-Host 'After installing, re-run: .\scripts\windows\start-remote-tunnel.ps1' -ForegroundColor Cyan
    exit 1
}

$cfExe = if ($cloudflared.Source) { $cloudflared.Source } else { $cloudflared.FullName }

Write-Host ''
Write-Host '============================================================' -ForegroundColor Cyan
Write-Host '  TGL LMS - Cloudflare Zero-Cost HTTPS Tunnel' -ForegroundColor Cyan
Write-Host '============================================================' -ForegroundColor Cyan
Write-Host 'Security guarantees:' -ForegroundColor Green
Write-Host '  - Exposes ONLY: http://127.0.0.1:5000 (Authenticated LMS Web App)'
Write-Host '  - PostgreSQL (5432): NOT exposed'
Write-Host '  - Ollama AI (11434): NOT exposed'
Write-Host '  - Transport: Enforced Cloudflare Edge HTTPS'
Write-Host '  - Availability: Active only while this Windows PC stays powered on & awake.' -ForegroundColor Yellow
Write-Host ''

if ($TunnelName) {
    Write-Host "Starting Named Tunnel '$TunnelName' -> http://127.0.0.1:5000 ..." -ForegroundColor Yellow
    & $cfExe tunnel run --url http://127.0.0.1:5000 $TunnelName
} else {
    Write-Host 'Starting Cloudflare Quick Tunnel (temporary *.trycloudflare.com HTTPS URL)...' -ForegroundColor Yellow
    Write-Host 'Press Ctrl+C to close the remote tunnel at any time.' -ForegroundColor Gray
    & $cfExe tunnel --url http://127.0.0.1:5000
}
