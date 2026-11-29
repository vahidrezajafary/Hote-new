param([switch]$QA)
$ErrorActionPreference='Stop'
$root=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../..'))
$csc=Join-Path $env:SystemRoot 'Microsoft.NET/Framework64/v4.0.30319/csc.exe'
$dest=if($QA){Join-Path $root '../../../print-setup-qa.exe'}else{Join-Path $root 'public/print-agent/ELY-Print-Setup.exe'}
$compilerArgs=@('/nologo','/target:winexe','/platform:anycpu','/optimize+','/reference:System.Windows.Forms.dll','/reference:System.Drawing.dll','/reference:System.Web.Extensions.dll','/reference:System.Security.dll',('/out:'+$dest))
if($QA){$compilerArgs+='/define:QA'}else{$compilerArgs+=('/win32manifest:'+(Join-Path $PSScriptRoot 'app.manifest'))}
foreach($file in @(@('engine.ps1',(Join-Path $PSScriptRoot 'engine.ps1')),@('ely-print-agent.ps1',(Join-Path $root 'public/print-agent/ely-print-agent.ps1')),@('IRANSansX-Regular.ttf',(Join-Path $root 'public/fonts/IRANSansX-Regular.ttf')),@('IRANSansX-Bold.ttf',(Join-Path $root 'public/fonts/IRANSansX-Bold.ttf')))){$compilerArgs+=('/resource:'+$file[1]+','+$file[0])}
& $csc @compilerArgs (Join-Path $PSScriptRoot 'Setup.cs') (Join-Path $PSScriptRoot 'Layout.cs')
if($LASTEXITCODE -ne 0){throw 'Windows setup compilation failed'}
Get-FileHash -Algorithm SHA256 -LiteralPath $dest
