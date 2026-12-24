param(
    [ValidateSet('Start','Stop')][string]$Action = 'Start',
    [string]$MySqlHome = "$env:ProgramFiles\MySQL\MySQL Server 8.0"
)

# Dedicated development instance. Never read my.ini or control a Windows service.
$ErrorActionPreference = 'Stop'
$port = 33861
$server = Join-Path $MySqlHome 'bin\mysqld.exe'
$client = Join-Path $MySqlHome 'bin\mysql.exe'
$admin = Join-Path $MySqlHome 'bin\mysqladmin.exe'
$project = Split-Path -Parent $PSScriptRoot
$homeDir = Join-Path $project 'storage\mysql'
$dataDir = Join-Path $homeDir 'data'
$pidFile = Join-Path $homeDir 'server.pid'
$log = Join-Path $homeDir 'server.err'
$secrets = Join-Path $homeDir 'local-accounts.xml'
$marker = Join-Path $homeDir 'installed'
$setup = Join-Path $homeDir 'first-run.sql'
$createdSetup = $false
$dataArg = $dataDir.Replace('\','/')

function New-RonaCredential([string]$Name) {
    $bytes = New-Object byte[] 24
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
    $value = [BitConverter]::ToString($bytes).Replace('-','').ToLowerInvariant()
    return New-Object System.Management.Automation.PSCredential($Name,(ConvertTo-SecureString $value -AsPlainText -Force))
}

function Get-RonaServer {
    if (-not (Test-Path -LiteralPath $pidFile)) { return $null }
    $serverPid = [int](Get-Content -LiteralPath $pidFile -Raw)
    $process = Get-CimInstance -ClassName Win32_Process -Filter "ProcessId=$serverPid"
    if ($null -ne $process -and $process.Name -eq 'mysqld.exe' -and
        $process.CommandLine.Replace('\','/').Contains("--datadir=$dataArg") -and
        $process.CommandLine.Contains("--port=$port")) {
        return $process
    }
    return $null
}

function Test-RonaPort {
    $listeners = [Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners()
    return $port -in $listeners.Port
}

function Invoke-RonaClient([pscredential]$Credential, [switch]$Shutdown) {
    # Avoid credentials in the Windows process list and in shell history.
    $tmp = Join-Path $homeDir ('client-' + [guid]::NewGuid().ToString('N') + '.cnf')
    $options = "[client]" + [Environment]::NewLine + 'password=' + $Credential.GetNetworkCredential().Password
    [IO.File]::WriteAllText($tmp,$options,[Text.Encoding]::ASCII)
    try {
        $common = @("--defaults-file=$tmp",'--protocol=tcp','--host=127.0.0.1',"--port=$port",
                    "--user=$($Credential.UserName)",'--connect-timeout=3')
        if ($Shutdown) {
            & $admin @common shutdown
        } else {
            $actual = & $client @common --batch --raw --skip-column-names --database=rona --execute='SELECT @@datadir'
            if ($LASTEXITCODE -eq 0 -and $actual.Replace('\','/').TrimEnd('/') -ne $dataArg) {
                throw 'Lokasi basis data pada port Rona tidak sesuai.'
            }
        }
        if ($LASTEXITCODE -ne 0) { throw "Klien MySQL gagal. Periksa $log." }
    } finally {
        Remove-Item -LiteralPath $tmp -ErrorAction SilentlyContinue
    }
}

if ($Action -eq 'Stop' -and -not (Test-Path -LiteralPath $homeDir)) { return }
if (-not (Test-Path -LiteralPath $server)) { throw "MySQL lokal tidak ditemukan di $MySqlHome." }
New-Item -ItemType Directory -Path $homeDir -Force | Out-Null
$lock = [IO.File]::Open((Join-Path $homeDir 'launcher.lock'),'OpenOrCreate','ReadWrite','None')
try {
    $existing = Get-RonaServer
    if ($Action -eq 'Stop') {
        if (!$existing) { return }
        $accounts = Import-Clixml -LiteralPath $secrets
        Invoke-RonaClient -Credential $accounts.App
        Invoke-RonaClient -Credential $accounts.Stop -Shutdown
        Wait-Process -Id $existing.ProcessId -Timeout 30 -ErrorAction SilentlyContinue
        if (Get-RonaServer) { throw "Server MySQL Rona belum berhenti. Periksa $log." }
        Write-Host 'MySQL Rona berhenti.'
        return
    }
    if (-not $existing -and (Test-RonaPort)) {
        throw "Port $port dipakai proses lain. MySQL Rona tidak dijalankan."
    }
    if (-not (Test-Path -LiteralPath $secrets)) {
        if ((Test-Path -LiteralPath $dataDir) -or (Test-Path -LiteralPath $marker)) {
            throw 'Data MySQL sudah ada tetapi kredensial instalasi tidak ditemukan. Data dipertahankan.'
        }
        # Windows DPAPI protects these PSCredentials for the current Windows user.
        $initial = @{
            Owner = New-RonaCredential 'root'
            App = New-RonaCredential 'rona_app'
            Stop = New-RonaCredential 'rona_stop'
        }
        $initial | Export-Clixml -LiteralPath $secrets -Depth 4 -NoClobber
    }
    $accounts = Import-Clixml -LiteralPath $secrets
    if (!$existing) {
        $serverArgs = @('--no-defaults',('"--basedir=' + $MySqlHome.Replace('\','/') + '"'),
            ('"--datadir=' + $dataArg + '"'),('"--log-error=' + $log.Replace('\','/') + '"'),
            '--bind-address=127.0.0.1',"--port=$port",'--mysqlx=OFF','--skip-log-bin',
            '--secure-file-priv=NULL','--max-connections=25','--performance-schema=OFF',
            '--innodb-buffer-pool-size=32M','--innodb-redo-log-capacity=16M')
        if (-not (Test-Path -LiteralPath $dataDir)) {
            if (Test-Path -LiteralPath $marker) { throw 'Direktori data MySQL Rona hilang. Periksa cadangan.' }
            $init = Start-Process -FilePath $server -ArgumentList ($serverArgs + '--initialize-insecure') -WindowStyle Hidden -PassThru -Wait
            if ($init.ExitCode -ne 0) { throw "Inisialisasi MySQL gagal. Periksa $log." }
        }
        if (-not (Test-Path -LiteralPath $marker)) {
            $sql = @(
                "ALTER USER 'root'@'localhost' IDENTIFIED BY '$($accounts.Owner.GetNetworkCredential().Password)';",
                'CREATE DATABASE IF NOT EXISTS rona CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;',
                "CREATE USER IF NOT EXISTS 'rona_app'@'127.0.0.1' IDENTIFIED BY '$($accounts.App.GetNetworkCredential().Password)';",
                "GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, REFERENCES ON rona.* TO 'rona_app'@'127.0.0.1';",
                "CREATE USER IF NOT EXISTS 'rona_stop'@'127.0.0.1' IDENTIFIED BY '$($accounts.Stop.GetNetworkCredential().Password)';",
                "GRANT SHUTDOWN ON *.* TO 'rona_stop'@'127.0.0.1';"
            )
            [IO.File]::WriteAllLines($setup,$sql,[Text.Encoding]::ASCII)
            $createdSetup = $true
            $serverArgs += '"--init-file=' + $setup.Replace('\','/') + '"'
        }
        $serverArgs += '"--pid-file=' + $pidFile.Replace('\','/') + '"'
        $started = Start-Process -FilePath $server -ArgumentList $serverArgs -WindowStyle Hidden -PassThru
        $until = [DateTime]::UtcNow.AddSeconds(45)
        do {
            Start-Sleep -Milliseconds 300
            if ([DateTime]::UtcNow -gt $until -or ($started.HasExited -and $started.ExitCode -ne 0)) {
                throw "MySQL Rona belum siap. Periksa $log."
            }
        } until ((Test-RonaPort) -and (Get-RonaServer))
    }
    Invoke-RonaClient -Credential $accounts.App
    if (-not (Test-Path -LiteralPath $marker)) {
        New-Item -ItemType File -Path $marker | Out-Null
    }
    $env:RONA_DSN = "mysql:host=127.0.0.1;port=$port;dbname=rona;charset=utf8mb4"
    $env:RONA_DB_USER = $accounts.App.UserName
    $env:RONA_DB_PASS = $accounts.App.GetNetworkCredential().Password
    Write-Host "MySQL Rona siap di 127.0.0.1:$port."
} finally {
    if ($createdSetup -and (Test-Path -LiteralPath $setup)) { Remove-Item -LiteralPath $setup }
    $lock.Dispose()
}
