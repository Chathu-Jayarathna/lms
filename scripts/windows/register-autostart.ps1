<#
.SYNOPSIS
    Registers a Windows Task Scheduler job so TGL LMS + Ollama start automatically after Windows reboot/logon.
#>
$ErrorActionPreference = 'Stop'
$TaskName = 'TGL-LMS-AutoStart'
$StartScript = (Resolve-Path (Join-Path $PSScriptRoot 'start-lms.ps1')).Path

$action = New-ScheduledTaskAction `
    -Execute 'powershell.exe' `
    -Argument "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$StartScript`" -LocalOnly"

$trigger = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME
$settings = New-ScheduledTaskSettingsSet `
    -AllowStartIfOnBatteries `
    -DontStopIfGoingOnBatteries `
    -StartWhenAvailable `
    -ExecutionTimeLimit (New-TimeSpan -Hours 0)

Register-ScheduledTask `
    -TaskName $TaskName `
    -Action $action `
    -Trigger $trigger `
    -Settings $settings `
    -Description 'Automatically starts Ollama local AI and TGL AI-Powered LMS after Windows logon.' `
    -Force | Out-Null

Write-Host "Registered Windows Scheduled Task '$TaskName' for user '$env:USERNAME' (AtLogOn)." -ForegroundColor Green
Write-Host "Verify anytime with: Get-ScheduledTask -TaskName '$TaskName'" -ForegroundColor Cyan
