param([switch]$NoBrowser)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'web.ps1')

$webLock = Lock-RonaLauncher
try {
    if (-not (Test-Path -LiteralPath $RonaPhp)) { throw "PHP tidak ditemukan di $RonaPhp." }
    if (-not (Test-Path -LiteralPath (Join-Path $RonaProject 'vendor\autoload.php'))) {
        throw 'Dependensi Laravel belum terpasang. Jalankan composer install di folder skincare.'
    }
    $web = Get-RonaWebProcess
    if (!$web) {
        $listeners = [Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners()
        if (8751 -in $listeners.Port) { throw 'Port 8751 sedang dipakai program lain. Program tersebut tetap berjalan.' }
    }
    & (Join-Path $PSScriptRoot 'mysql.ps1') -Action Start
    & $RonaPhp (Join-Path $PSScriptRoot 'init.php')
    if ($LASTEXITCODE -ne 0) { throw 'Basis data Rona belum siap.' }
    if (!$web) {
        # Cache framework bytecode inside this development server only.
        $phpOptions = @()
        $module = Join-Path (Split-Path -Parent $RonaPhp) 'ext\php_opcache.dll'
        if (Test-Path -LiteralPath $module) {
            if (-not (& $RonaPhp -m | Select-String -SimpleMatch 'Zend OPcache')) {
                $phpOptions += @('-d','zend_extension=opcache')
            }
            $phpOptions += @('-d','opcache.enable_cli=1','-d','opcache.revalidate_freq=5',
                '-d','realpath_cache_ttl=1800')
        }
        $phpOptions += @('-S',$RonaAddress,'-t',('"' + $RonaPublic + '"'),('"' + $RonaRouter + '"'))
        $web = Start-Process -FilePath $RonaPhp -ArgumentList $phpOptions -WorkingDirectory $RonaProject -WindowStyle Hidden -PassThru -RedirectStandardError (Join-Path $RonaStorage 'web.err') -RedirectStandardOutput (Join-Path $RonaStorage 'web.out')
        @{ processId = $web.Id; started = $web.StartTime.ToFileTimeUtc().ToString() } |
            ConvertTo-Json | Set-Content -LiteralPath $RonaPidFile -Encoding ASCII
    }
    $until = [DateTime]::UtcNow.AddSeconds(90)
    do {
        Start-Sleep -Milliseconds 250
        if ($web.HasExited) { throw 'Server PHP berhenti. Periksa storage\web.err.' }
        try {
            $catalog = Invoke-RestMethod -Uri ($RonaUrl + 'api/catalog') -Method Get -TimeoutSec 45 -UseBasicParsing
            if ($catalog.csrf -and $null -ne $catalog.ingredients) { break }
        } catch {
            $failure = $_.Exception.Message
        }
        if ([DateTime]::UtcNow -gt $until) { throw "Katalog Rona belum tersedia. Periksa storage\web.err. $failure" }
    } while ($true)
    if (-not (Get-RonaWebProcess)) { throw 'Identitas proses PHP tidak sesuai.' }
    Write-Host "Rona tersedia di $RonaUrl"
    if (-not $NoBrowser) { Start-Process -FilePath $RonaUrl }
} finally {
    $webLock.Dispose()
}
