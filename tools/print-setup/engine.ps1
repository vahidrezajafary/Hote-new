param([ValidateSet('inspect','install','repair','account','remove')][string]$Action='inspect')
$ErrorActionPreference='Stop'
[Console]::InputEncoding=New-Object Text.UTF8Encoding($false)
[Console]::OutputEncoding=New-Object Text.UTF8Encoding($false)
[Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12
Add-Type -AssemblyName System.Security
$Root=Join-Path $env:ProgramData 'ELYPrint'
$TaskName='ELY Print Connector'
function Read-Config { if(Test-Path -LiteralPath (Join-Path $Root 'config.json')){Get-Content -LiteralPath (Join-Path $Root 'config.json') -Raw | ConvertFrom-Json}else{$null} }
function Protect-Root($execution=$null) {
 if((Test-Path -LiteralPath $Root) -and ((Get-Item -LiteralPath $Root).Attributes -band [IO.FileAttributes]::ReparsePoint)){throw 'unsafe_directory'}
 New-Item -ItemType Directory -Force -Path $Root | Out-Null
 foreach($relative in @('fonts','state','journal','config.json','config.next.json','config.previous.json','ely-print-agent.ps1','ELY Print Setup.exe','fonts/IRANSansX-Regular.ttf','fonts/IRANSansX-Bold.ttf')){
  $path=Join-Path $Root $relative
  if((Test-Path -LiteralPath $path) -and ((Get-Item -LiteralPath $path).Attributes -band [IO.FileAttributes]::ReparsePoint)){throw 'unsafe_directory'}
 }
 $acl=New-Object Security.AccessControl.DirectorySecurity
 $acl.SetAccessRuleProtection($true,$false)
 foreach($sid in @('S-1-5-18','S-1-5-32-544')){
  $identity=New-Object Security.Principal.SecurityIdentifier($sid)
  $rule=New-Object Security.AccessControl.FileSystemAccessRule($identity,'FullControl','ContainerInherit,ObjectInherit','None','Allow')
  $acl.AddAccessRule($rule)
 }
 if($execution -and $execution.mode -eq 'account'){
  $identity=New-Object Security.Principal.SecurityIdentifier($execution.sid)
  $acl.AddAccessRule((New-Object Security.AccessControl.FileSystemAccessRule($identity,'ReadAndExecute','ContainerInherit,ObjectInherit','None','Allow')))
 }
 try{[IO.Directory]::SetAccessControl($Root,$acl)}catch{throw 'permissions_failed'}
 $state=Join-Path $Root 'state';New-Item -ItemType Directory -Force -Path $state | Out-Null
 if(@(Get-ChildItem -LiteralPath $state -Recurse -Force | Where-Object {$_.Attributes -band [IO.FileAttributes]::ReparsePoint}).Count){throw 'unsafe_directory'}
 $stateAcl=New-Object Security.AccessControl.DirectorySecurity;$stateAcl.SetAccessRuleProtection($true,$false)
 foreach($sid in @('S-1-5-18','S-1-5-32-544')){$stateAcl.AddAccessRule((New-Object Security.AccessControl.FileSystemAccessRule((New-Object Security.Principal.SecurityIdentifier($sid)),'FullControl','ContainerInherit,ObjectInherit','None','Allow')))}
 # The worker can write only state, never scripts or the elevated installer.
 if($execution -and $execution.mode -eq 'account'){$stateAcl.AddAccessRule((New-Object Security.AccessControl.FileSystemAccessRule((New-Object Security.Principal.SecurityIdentifier($execution.sid)),'Modify','ContainerInherit,ObjectInherit','None','Allow')))}
 [IO.Directory]::SetAccessControl($state,$stateAcl)
}
function Get-Execution($cfg){
 if($cfg -and $cfg.execution){return $cfg.execution}
 return @{mode='system';user='SYSTEM';sid='S-1-5-18'}
}
function Resolve-Execution($request,$cfg){
 if(-not $request -or -not $request.execution){return (Get-Execution $cfg)}
 if($request.execution.mode -eq 'system'){return @{mode='system';user='SYSTEM';sid='S-1-5-18'}}
 if($request.execution.mode -ne 'account'){throw 'invalid_account'}
 $name=([string]$request.execution.user).Trim()
 if($name.StartsWith('.\')){$name=$env:COMPUTERNAME+$name.Substring(1)}
 if(-not $name -or $name.Length -gt 256){throw 'invalid_account'}
 try{$account=New-Object Security.Principal.NTAccount($name);$sid=$account.Translate([Security.Principal.SecurityIdentifier]);$canonical=$sid.Translate([Security.Principal.NTAccount]).Value}catch{throw 'invalid_account'}
 if($sid.Value -in @('S-1-5-18','S-1-5-19','S-1-5-20') -or -not $sid.IsAccountSid()){throw 'invalid_account'}
 return @{mode='account';user=$canonical;sid=$sid.Value}
}
function Check-Credentials($execution,[string]$password){
 if($execution.mode -ne 'account'){return}
 if(-not $password){throw 'credentials_required'}
 if(-not ('ELYAccountLogon' -as [type])){Add-Type @'
using System;
using System.Runtime.InteropServices;
public static class ELYAccountLogon {
 [DllImport("advapi32.dll", CharSet=CharSet.Unicode, SetLastError=true)]
 public static extern bool LogonUser(string user,string domain,string password,int type,int provider,out IntPtr token);
 [DllImport("kernel32.dll")] public static extern bool CloseHandle(IntPtr handle);
}
'@}
 $parts=$execution.user.Split('\',2);$token=[IntPtr]::Zero
 try{if(-not [ELYAccountLogon]::LogonUser($parts[1],$parts[0],$password,3,0,[ref]$token)){throw 'account_logon_failed'}}finally{if($token -ne [IntPtr]::Zero){[void][ELYAccountLogon]::CloseHandle($token)}}
}
function Move-LegacyState($cfg){
 if($cfg -and $cfg.stateVersion -eq 1){return}
 $old=Join-Path $Root 'journal';$dest=Join-Path $Root 'state/journal'
 if(Test-Path -LiteralPath $old){
  if(@(Get-ChildItem -LiteralPath $old -Recurse -Force | Where-Object {$_.Attributes -band [IO.FileAttributes]::ReparsePoint}).Count){throw 'unsafe_directory'}
  foreach($f in Get-ChildItem -LiteralPath $old -Recurse -File){$target=Join-Path $dest $f.FullName.Substring($old.Length+1);if(-not(Test-Path -LiteralPath $target)){New-Item -ItemType Directory -Force -Path ([IO.Path]::GetDirectoryName($target)) | Out-Null;Copy-Item -LiteralPath $f.FullName -Destination $target}}
 }
}
function Save-ExecutionConfig($cfg,$execution){Save-Config @{url=$cfg.url;agentId=$cfg.agentId;keyProtected=$cfg.keyProtected;stateVersion=1;execution=$execution}}
function Check-Origin([string]$value){
 $u=$null
 if(-not [uri]::TryCreate($value,[UriKind]::Absolute,[ref]$u) -or $u.UserInfo -or $u.Query -or $u.Fragment -or $u.AbsolutePath -ne '/' -or ($u.Scheme -ne 'https' -and -not($u.Scheme -eq 'http' -and $u.IsLoopback))){throw 'invalid_server'}
 return $u.AbsoluteUri.TrimEnd('/')
}
function Save-Config($config){
 $path=Join-Path $Root 'config.json';$temp=Join-Path $Root 'config.next.json'
 $config | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath $temp -Encoding UTF8
 if(Test-Path -LiteralPath $path){[IO.File]::Replace($temp,$path,(Join-Path $Root 'config.previous.json'))}else{[IO.File]::Move($temp,$path)}
}
function Install-Launcher {
 $source=Join-Path $PSScriptRoot 'ELY Print Setup.exe';$dest=Join-Path $Root 'ELY Print Setup.exe'
 if(Test-Path -LiteralPath $source){try{Copy-Item -LiteralPath $source -Destination $dest -Force}catch{if(-not(Test-Path -LiteralPath $dest)){throw}}}
 if(Test-Path -LiteralPath $dest){
  $shell=New-Object -ComObject WScript.Shell
  $shortcut=$shell.CreateShortcut((Join-Path ([Environment]::GetFolderPath('CommonPrograms')) 'ELY Print Setup.lnk'))
  $shortcut.TargetPath=$dest;$shortcut.WorkingDirectory=$Root;$shortcut.Description='ELY printer connection and repair';$shortcut.Save()
 }
}
function Stop-Connector {
 Stop-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue
 $limit=[DateTime]::UtcNow.AddSeconds(10)
 do{$task=Get-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue;if(-not $task -or [string]$task.State -ne 'Running'){return};Start-Sleep -Milliseconds 200}while([DateTime]::UtcNow -lt $limit)
 throw 'worker_stop_failed'
}
function Register-Connector($execution=$null,[string]$password='',[switch]$RegisterOnly) {
 if(-not $execution){$execution=Get-Execution (Read-Config)}
 if($execution.mode -eq 'account' -and -not $password){
  $existing=Get-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue
  try{$existingSid=(New-Object Security.Principal.NTAccount($existing.Principal.UserId)).Translate([Security.Principal.SecurityIdentifier]).Value}catch{$existingSid=''}
  if(-not $existing -or $existingSid -ne $execution.sid -or [string]$existing.Principal.LogonType -ne 'Password'){throw 'credentials_required'}
  # Reuse the task and Windows-held credentials. Repair changes only bundled assets.
  Enable-ScheduledTask -TaskName $TaskName | Out-Null
  if(-not $RegisterOnly){Start-ScheduledTask -TaskName $TaskName}
  return
 }
 $ps=Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
 $args='-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "'+(Join-Path $Root 'ely-print-agent.ps1')+'"'
 $taskAction=New-ScheduledTaskAction -Execute $ps -Argument $args
 $settings=New-ScheduledTaskSettingsSet -RestartCount 999 -RestartInterval (New-TimeSpan -Minutes 1) -ExecutionTimeLimit ([TimeSpan]::Zero) -StartWhenAvailable -MultipleInstances IgnoreNew -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
 try{
  if($execution.mode -eq 'account'){
   Register-ScheduledTask -TaskName $TaskName -Action $taskAction -Trigger (New-ScheduledTaskTrigger -AtStartup) -User $execution.user -Password $password -RunLevel Limited -Settings $settings -Force | Out-Null
  }else{Register-ScheduledTask -TaskName $TaskName -Action $taskAction -Trigger (New-ScheduledTaskTrigger -AtStartup) -User 'SYSTEM' -RunLevel Highest -Settings $settings -Force | Out-Null}
 }catch{throw 'task_registration_failed'}
 if(-not $RegisterOnly){Start-ScheduledTask -TaskName $TaskName}
}
function Inspect-Connector {
 $cfg=Read-Config;$task=Get-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue
 $health=$null
 $state=if($cfg.stateVersion -eq 1){Join-Path $Root 'state'}else{$Root}
 try{$health=Get-Content -LiteralPath (Join-Path $state 'health.json') -Raw | ConvertFrom-Json}catch{}
 $online=$false
 if($cfg -and $health -and $health.agentId -eq $cfg.agentId){try{$online=$health.connected -and (([DateTime]::UtcNow-([DateTime]::Parse($health.at).ToUniversalTime())).TotalSeconds -lt 30)}catch{}}
 $execution=Get-Execution $cfg
 $identityMatch=($health -and $health.identitySid -eq $execution.sid)
 return @{ok=$true;installed=($null -ne $cfg);startup=($null -ne $task -and $task.State -ne 'Disabled');running=($null -ne $task -and $task.State -eq 'Running');online=[bool]$online;identityVerified=[bool]($online -and $identityMatch);identity=if($online){$health.identity}else{''};execution=$execution;url=if($cfg){$cfg.url}else{''};printers=if($online){@($health.printers)}else{@()};spooler=[string](Get-Service Spooler -ErrorAction SilentlyContinue).Status;error=if($health -and -not $online){$health.error}else{''}}
}
function Install-Connector($request){
 if([Environment]::OSVersion.Version.Major -lt 10){throw 'windows_version'}
 $server=Check-Origin ([string]$request.url)
 if(-not $request.code -or $request.code -notmatch '^[A-Za-z0-9_-]{24,100}$'){throw 'invalid_code'}
 $cfg=Read-Config
 $execution=Resolve-Execution $request $cfg
 $password=[string]$request.password
 if($execution.mode -eq 'account'){Check-Credentials $execution $password}
 if($cfg -and $cfg.url.TrimEnd('/') -ne $server -and -not $request.replace){throw 'different_server'}
 if(-not(Get-Command Get-Printer -ErrorAction SilentlyContinue)){throw 'print_management_missing'}
 $spooler=Get-Service Spooler -ErrorAction Stop
 if($spooler.Status -ne 'Running'){Start-Service Spooler -ErrorAction Stop}
 # Validate all bundled assets before consuming a pairing code.
 foreach($name in @('ely-print-agent.ps1','IRANSansX-Regular.ttf','IRANSansX-Bold.ttf')){if(-not(Test-Path -LiteralPath (Join-Path $PSScriptRoot $name))){throw 'bundle_incomplete'}}
 $tokens=$null;$errors=$null;[void][Management.Automation.Language.Parser]::ParseFile((Join-Path $PSScriptRoot 'ely-print-agent.ps1'),[ref]$tokens,[ref]$errors)
 if($errors.Count){throw 'bundle_incomplete'}
 Protect-Root (Get-Execution $cfg)
 try{
  $body=@{action='pair';platform='windows';code=$request.code} | ConvertTo-Json
  $paired=Invoke-RestMethod -Method Post -Uri ($server+'/api/public/print-agent') -Body ([Text.Encoding]::UTF8.GetBytes($body)) -ContentType 'application/json' -TimeoutSec 20
 }catch{
  if($_.Exception.Response -and [int]$_.Exception.Response.StatusCode -eq 403){throw 'pairing_expired_or_used'}
  throw 'server_unreachable'
 }
 if(-not $paired.key -or -not $paired.agentId){throw 'invalid_server_response'}
 $id=[guid]$paired.agentId
 $encrypted=[Convert]::ToBase64String([Security.Cryptography.ProtectedData]::Protect([Text.Encoding]::UTF8.GetBytes($paired.key),$null,[Security.Cryptography.DataProtectionScope]::LocalMachine))
 Stop-Connector
 Move-LegacyState $cfg
 Remove-Item -LiteralPath (Join-Path $Root 'state/health.json') -ErrorAction SilentlyContinue
 # Persist the replacement key immediately. Repair can finish even if task creation is interrupted.
 Save-Config @{url=$server;agentId=$id.ToString();keyProtected=$encrypted;stateVersion=1;execution=$execution}
 Protect-Root $execution
 Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'ely-print-agent.ps1') -Destination (Join-Path $Root 'ely-print-agent.ps1') -Force
 New-Item -ItemType Directory -Force -Path (Join-Path $Root 'fonts') | Out-Null
 foreach($weight in @('Regular','Bold')){Copy-Item -LiteralPath (Join-Path $PSScriptRoot ('IRANSansX-'+$weight+'.ttf')) -Destination (Join-Path $Root ('fonts\IRANSansX-'+$weight+'.ttf')) -Force}
 Register-Connector $execution $password
 Install-Launcher
 $limit=[DateTime]::UtcNow.AddSeconds(25)
 do{Start-Sleep -Milliseconds 800;$status=Inspect-Connector;if($status.online){return $status}}while([DateTime]::UtcNow -lt $limit)
 return (Inspect-Connector)
}
function Repair-Connector {
 $cfg=Read-Config
 if(-not $cfg){throw 'not_installed'}
 $execution=Get-Execution $cfg
 Protect-Root $execution
 if((Get-Service Spooler).Status -ne 'Running'){Start-Service Spooler}
 Stop-Connector
 Move-LegacyState $cfg
 Save-ExecutionConfig $cfg $execution
 Remove-Item -LiteralPath (Join-Path $Root 'state/health.json') -ErrorAction SilentlyContinue
 Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'ely-print-agent.ps1') -Destination (Join-Path $Root 'ely-print-agent.ps1') -Force
 New-Item -ItemType Directory -Force -Path (Join-Path $Root 'fonts') | Out-Null
 foreach($weight in @('Regular','Bold')){Copy-Item -LiteralPath (Join-Path $PSScriptRoot ('IRANSansX-'+$weight+'.ttf')) -Destination (Join-Path $Root ('fonts\IRANSansX-'+$weight+'.ttf')) -Force}
 Register-Connector $execution
 Install-Launcher
 $limit=[DateTime]::UtcNow.AddSeconds(25)
 do{Start-Sleep -Milliseconds 800;$status=Inspect-Connector;if($status.online){return $status}}while([DateTime]::UtcNow -lt $limit)
 return (Inspect-Connector)
}
function Change-Account($request){
 $cfg=Read-Config;if(-not $cfg){throw 'not_installed'}
 $execution=Resolve-Execution $request $cfg
 Check-Credentials $execution ([string]$request.password)
 Stop-Connector
 try{Register-Connector $execution ([string]$request.password) -RegisterOnly}catch{Start-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue;throw}
 Protect-Root $execution
 Move-LegacyState $cfg
 Save-ExecutionConfig $cfg $execution
 return (Repair-Connector)
}
function Invoke-Setup {
 $setupLock=$null;$ownsLock=$false
 try{
  if($Action -ne 'inspect'){
   $setupLock=New-Object Threading.Mutex($false,'Global\ELYPrintSetupMutation')
   try{$ownsLock=$setupLock.WaitOne(0)}catch [Threading.AbandonedMutexException]{$ownsLock=$true}
   if(-not $ownsLock){throw 'setup_in_progress'}
  }
  $result=switch($Action){
   'inspect' {Inspect-Connector}
   'install' {$request=[Console]::In.ReadToEnd() | ConvertFrom-Json;Install-Connector $request}
   'repair' {Repair-Connector}
   'account' {$request=[Console]::In.ReadToEnd() | ConvertFrom-Json;Change-Account $request}
   'remove' {Stop-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue;Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false -ErrorAction SilentlyContinue;@{ok=$true;removed=$true}}
  }
  $result | ConvertTo-Json -Depth 8 -Compress
 }catch{
  $known=@('setup_in_progress','unsafe_directory','permissions_failed','invalid_server','invalid_code','different_server','windows_version','print_management_missing','bundle_incomplete','pairing_expired_or_used','server_unreachable','invalid_server_response','not_installed','worker_stop_failed','invalid_account','credentials_required','account_logon_failed','task_registration_failed')
  $message=$_.Exception.Message;$code=if($known -contains $message){$message}else{'setup_failed'}
  @{ok=$false;error=$code} | ConvertTo-Json -Compress
  exit 1
 }finally{if($ownsLock){$setupLock.ReleaseMutex()};if($setupLock){$setupLock.Dispose()}}
}
if($MyInvocation.InvocationName -ne '.'){Invoke-Setup}
