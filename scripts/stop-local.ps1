<#
.SYNOPSIS
    Cleanly stops ONLY the TGL LMS processes started for this project.
.DESCRIPTION
    Reads .runtime/lms.pids.json and terminates tracked LMS server / Vite processes.
    Ollama is stopped only when -IncludeOllama is specified OR when start-local.ps1 started it.
    Never terminates unrelated applications.
#>
param(
    [switch]$IncludeOllama
)

$ErrorActionPreference = 'SilentlyContinue'
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$RuntimeDir = Join-Path $RepoRoot '.runtime'
$PidFile = Join-Path $RuntimeDir 'lms.pids.json'

function Stop-ProcessTree {
    param([int]$ProcessId, [string]$Label)
    $proc = Get-Process -Id $ProcessId -ErrorAction SilentlyContinue
    if (-not $proc) { return }
    # Stop child processes created by cmd/npx wrappers first if any
    $children = Get-CimInstance Win32_Process -Filter "ParentProcessId=$ProcessId" -ErrorAction SilentlyContinue
    foreach ($child in $children) {
        Stop-ProcessTree -ProcessId ([int]$child.ProcessId) -Label "$Label child"
    }
    Stop-Process -Id $ProcessId -Force -ErrorAction SilentlyContinue
    Write-Host "  Stopped $Label (PID $ProcessId)." -ForegroundColor Green
}

Write-Host 'Stopping TGL LMS local services...' -ForegroundColor Yellow

$stoppedPids = @()
if (Test-Path $PidFile) {
    $state = Get-Content $PidFile -Raw | ConvertFrom-Json
    if ($state.vitePid) {
        Stop-ProcessTree -ProcessId ([int]$state.vitePid) -Label 'Vite Dev UI'
        $stoppedPids += [int]$state.vitePid
    }
    if ($state.lmsPid) {
        Stop-ProcessTree -ProcessId ([int]$state.lmsPid) -Label 'TGL LMS Server'
        $stoppedPids += [int]$state.lmsPid
    }
    if ($state.ollamaPid -and ($IncludeOllama -or $state.ollamaStartedByScript -eq $true)) {
        Stop-ProcessTree -ProcessId ([int]$state.ollamaPid) -Label 'Ollama Daemon'
    }
    Remove-Item $PidFile -Force -ErrorAction SilentlyContinue
}

# Fallback safety: stop only Node listeners on 5000/5173 whose CommandLine points inside $RepoRoot
foreach ($port in @(5000, 5173)) {
    $listeners = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue |
        Select-Object -ExpandProperty OwningProcess -Unique
    foreach ($listenerPid in $listeners) {
        if ($stoppedPids -contains [int]$listenerPid) { continue }
        $procInfo = Get-CimInstance Win32_Process -Filter "ProcessId=$listenerPid" -ErrorAction SilentlyContinue
        if ($procInfo -and $procInfo.CommandLine -and $procInfo.CommandLine -like "*$RepoRoot*") {
            Stop-ProcessTree -ProcessId ([int]$listenerPid) -Label "Repo listener on port $port"
        }
    }
}

if ($IncludeOllama) {
    $ollamaProcs = Get-Process -Name 'ollama' -ErrorAction SilentlyContinue
    foreach ($op in $ollamaProcs) {
        Stop-Process -Id $op.Id -Force -ErrorAction SilentlyContinue
        Write-Host "  Stopped Ollama process (PID $($op.Id))." -ForegroundColor Green
    }
}

Start-Sleep -Milliseconds 700
Write-Host 'TGL LMS local shutdown complete.' -ForegroundColor Green
