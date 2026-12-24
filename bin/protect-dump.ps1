param(
    [Parameter(Mandatory)][ValidateSet('Protect','Unprotect')][string]$Action,
    [Parameter(Mandatory)][string]$Source,
    [Parameter(Mandatory)][string]$Destination
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Security
$scope = [System.Security.Cryptography.DataProtectionScope]::CurrentUser
$inputBytes = [IO.File]::ReadAllBytes($Source)
$label = [Text.Encoding]::UTF8.GetBytes('Rona.MySQL.Backup.v1')
if ($Action -eq 'Protect') {
    $outputBytes = [System.Security.Cryptography.ProtectedData]::Protect($inputBytes,$label,$scope)
} else {
    $outputBytes = [System.Security.Cryptography.ProtectedData]::Unprotect($inputBytes,$label,$scope)
}
$stream = [IO.File]::Open($Destination,'CreateNew','Write','None')
try { $stream.Write($outputBytes,0,$outputBytes.Length) } finally { $stream.Dispose() }
