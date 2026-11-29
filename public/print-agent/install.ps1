# Run in an elevated Windows PowerShell. No secrets are passed on the command line.
param([Parameter(Mandatory=$true)][string]$Server)
$ErrorActionPreference='Stop'
[Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12
$uri=[uri]$Server
if ($uri.UserInfo -or $uri.Query -or $uri.Fragment -or $uri.AbsolutePath -ne '/' -or ($uri.Scheme -ne 'https' -and -not ($uri.Scheme -eq 'http' -and $uri.IsLoopback))) { throw 'Use a trusted HTTPS server origin.' }
if (-not ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) { throw 'Open Windows PowerShell as Administrator and run again.' }
$Server=$Server.TrimEnd('/')
$target=Join-Path $env:ProgramData 'ELYPrint'
if(Test-Path -LiteralPath (Join-Path $target 'config.json')){
 $existing=Get-Content -LiteralPath (Join-Path $target 'config.json') -Raw | ConvertFrom-Json
 if($existing.execution.mode -eq 'account' -or $existing.stateVersion -eq 1){throw 'This connector was installed with ELY Print Setup. Open ELY Print Setup and use Repair / update to preserve its identity and credentials.'}
}
New-Item -ItemType Directory -Path $target -Force | Out-Null
& icacls.exe $target /inheritance:r /grant:r '*S-1-5-18:(OI)(CI)F' '*S-1-5-32-544:(OI)(CI)F' | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'Could not protect connector directory.' }
$code=Read-Host 'Paste one-time connection code (valid for 10 minutes)'
$body=@{action='pair';code=$code.Trim();platform='windows'} | ConvertTo-Json
$r=Invoke-RestMethod -Method Post -Uri "$Server/api/public/print-agent" -Body ([Text.Encoding]::UTF8.GetBytes($body)) -ContentType 'application/json' -TimeoutSec 20
Add-Type -AssemblyName System.Security
$protected=[Convert]::ToBase64String([Security.Cryptography.ProtectedData]::Protect([Text.Encoding]::UTF8.GetBytes($r.key),$null,[Security.Cryptography.DataProtectionScope]::LocalMachine))
# Keep a working configuration until new pairing and downloads have succeeded.
Invoke-WebRequest -UseBasicParsing "$Server/print-agent/ely-print-agent.ps1" -OutFile (Join-Path $target 'agent.next.ps1') -TimeoutSec 30
New-Item -ItemType Directory -Path (Join-Path $target 'fonts') -Force | Out-Null
foreach ($weight in @('Regular','Bold')) { Invoke-WebRequest -UseBasicParsing "$Server/fonts/IRANSansX-$weight.ttf" -OutFile (Join-Path $target "fonts/IRANSansX-$weight.ttf") -TimeoutSec 30 }
Stop-ScheduledTask -TaskName 'ELY Print Connector' -ErrorAction SilentlyContinue
@{url=$Server;keyProtected=$protected;agentId=$r.agentId} | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $target 'config.json') -Encoding UTF8
Move-Item -LiteralPath (Join-Path $target 'agent.next.ps1') -Destination (Join-Path $target 'ely-print-agent.ps1') -Force
Unblock-File -LiteralPath (Join-Path $target 'ely-print-agent.ps1')
$action=New-ScheduledTaskAction -Execute "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe" -Argument ('-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "'+$target+'\ely-print-agent.ps1"')
$settings=New-ScheduledTaskSettingsSet -RestartCount 999 -RestartInterval (New-TimeSpan -Minutes 1) -ExecutionTimeLimit ([TimeSpan]::Zero) -StartWhenAvailable -MultipleInstances IgnoreNew -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
Register-ScheduledTask -TaskName 'ELY Print Connector' -Action $action -Trigger (New-ScheduledTaskTrigger -AtStartup) -User 'SYSTEM' -RunLevel Highest -Settings $settings -Force | Out-Null
Start-ScheduledTask -TaskName 'ELY Print Connector'
Write-Host 'Installed. Connector runs at boot without Windows login. Return to ELY and test the connection. Printers must be installed for the computer, not only one user.'
