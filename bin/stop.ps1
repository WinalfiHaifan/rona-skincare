$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'web.ps1')

$webLock = Lock-RonaLauncher
try {
    $web = Get-RonaWebProcess
    if ($web) {
        Stop-Process -InputObject $web
        if (-not $web.WaitForExit(10000)) { throw 'Proses PHP Rona belum berhenti.' }
        Remove-Item -LiteralPath $RonaPidFile
        Write-Host 'Server web Rona berhenti.'
    }
    & (Join-Path $PSScriptRoot 'mysql.ps1') -Action Stop
} finally {
    $webLock.Dispose()
}
