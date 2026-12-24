# Constants and process checks shared by the local launcher and stop command.
$RonaProject = Split-Path -Parent $PSScriptRoot
$RonaStorage = Join-Path $RonaProject 'storage'
$RonaPidFile = Join-Path $RonaStorage 'web-process.json'
$RonaAddress = '127.0.0.1:8751'
$RonaUrl = 'http://' + $RonaAddress + '/'
$RonaRouter = Join-Path $RonaProject 'router.php'
$RonaPublic = Join-Path $RonaProject 'public'
$RonaPhp = 'D:\XAMPP\php\php.exe'

function Get-RonaWebProcess {
    if (-not (Test-Path -LiteralPath $RonaPidFile)) { return $null }
    $record = Get-Content -LiteralPath $RonaPidFile -Raw | ConvertFrom-Json
    $webPid = [int]$record.processId
    $process = Get-Process -Id $webPid -ErrorAction SilentlyContinue
    if ($null -eq $process -or $process.Path -ne $RonaPhp -or
        $process.StartTime.ToFileTimeUtc() -ne [long]$record.started) { return $null }
    $info = Get-CimInstance -ClassName Win32_Process -Filter "ProcessId=$webPid"
    if ($info -and $info.CommandLine.Contains("-S $RonaAddress") -and
        $info.CommandLine.Contains($RonaRouter) -and $info.CommandLine.Contains($RonaPublic)) {
        return $process
    }
    return $null
}

function Lock-RonaLauncher {
    New-Item -ItemType Directory -Force -Path $RonaStorage | Out-Null
    $file = Join-Path $RonaStorage 'web-launcher.lock'
    return [IO.File]::Open($file,'OpenOrCreate','ReadWrite','None')
}
