<#
.SYNOPSIS
    Removes the Windows Task Scheduler auto-start entry for TGL LMS.
#>
$TaskName = 'TGL-LMS-AutoStart'
Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false -ErrorAction SilentlyContinue
Write-Host "Removed scheduled task '$TaskName' (if it existed)." -ForegroundColor Yellow
