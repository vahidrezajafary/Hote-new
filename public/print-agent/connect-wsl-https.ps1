# Run on the Windows host as Administrator. Re-run after WSL's IPv4 changes.
param([string]$Distribution='Ubuntu-24.04')
$ErrorActionPreference='Stop'
if (-not ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) { throw 'Run PowerShell as Administrator.' }
$raw=& wsl.exe -d $Distribution -- ip -j -4 addr show eth0
if($LASTEXITCODE -ne 0){throw 'Cannot read WSL network address.'}
$interfaces=$raw | ConvertFrom-Json
$address=@($interfaces.addr_info | Where-Object scope -eq 'global' | Select-Object -ExpandProperty local)[0]
$parsed=$null
if(-not [Net.IPAddress]::TryParse($address,[ref]$parsed) -or $parsed.AddressFamily -ne [Net.Sockets.AddressFamily]::InterNetwork){throw 'No valid WSL IPv4.'}
foreach($port in @(80,443)){
 & netsh.exe interface portproxy add v4tov4 listenaddress=0.0.0.0 listenport=$port connectaddress=$address connectport=$port
 if($LASTEXITCODE -ne 0){throw "Could not configure TCP $port. Check existing port use."}
}
if(-not (Get-NetFirewallRule -Name 'ELY-HTTPS-In' -ErrorAction SilentlyContinue)){
 New-NetFirewallRule -Name 'ELY-HTTPS-In' -DisplayName 'ELY HTTP and HTTPS' -Direction Inbound -Action Allow -Protocol TCP -LocalPort 80,443 -Profile Any | Out-Null
}
Write-Host 'TCP 80/443 forwarded to WSL. Forward the router to this Windows host. Re-run after WSL address changes.'
