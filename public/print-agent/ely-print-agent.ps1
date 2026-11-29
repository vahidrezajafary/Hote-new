# ELY Print Connector v2. Native Windows printing; outbound authenticated HTTPS.
param([string]$ConfigDirectory = "$env:ProgramData\ELYPrint", [string]$TestOutput = "")
$ErrorActionPreference = "Stop"
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
Add-Type -AssemblyName System.Drawing
$Dir = [IO.Path]::GetFullPath($ConfigDirectory)
$Config = Get-Content -LiteralPath (Join-Path $Dir "config.json") -Raw | ConvertFrom-Json
if ($Config.keyProtected) { Add-Type -AssemblyName System.Security; $key = [Text.Encoding]::UTF8.GetString([Security.Cryptography.ProtectedData]::Unprotect([Convert]::FromBase64String($Config.keyProtected),$null,[Security.Cryptography.DataProtectionScope]::LocalMachine)) } else { $key = [string]$Config.key }
$Endpoint = $Config.url.TrimEnd('/') + "/api/public/print-agent"
$serverUri = [uri]$Config.url
if ($serverUri.Scheme -ne 'https' -and -not ($serverUri.Scheme -eq 'http' -and $serverUri.IsLoopback)) { throw "Trusted HTTPS is required" }
$StateDir = if ($Config.stateVersion -eq 1) { Join-Path $Dir 'state' } else { $Dir }
$journal = Join-Path (Join-Path $StateDir "journal") (([guid]$Config.agentId).ToString())
New-Item -ItemType Directory -Force -Path $journal | Out-Null
$hash = [BitConverter]::ToString([Security.Cryptography.SHA256]::Create().ComputeHash([Text.Encoding]::UTF8.GetBytes($Dir))).Replace('-','')
$mutex = New-Object Threading.Mutex($false, "Global\ELYPrint-$hash")
if (-not $mutex.WaitOne(0)) { exit 0 }
function Log($kind) {
  $path = Join-Path $StateDir "agent.log"
  if ((Test-Path $path) -and (Get-Item $path).Length -gt 2MB) { Move-Item -LiteralPath $path -Destination ($path+'.old') -Force }
  @{time=[DateTime]::UtcNow.ToString('o');event=$kind} | ConvertTo-Json -Compress | Add-Content -LiteralPath $path -Encoding UTF8
}
function Call-Server($body) {
  $bytes=[Text.Encoding]::UTF8.GetBytes(($body | ConvertTo-Json -Depth 10 -Compress))
  $r=Invoke-WebRequest -UseBasicParsing -Method Post -Uri $Endpoint -Body $bytes -ContentType 'application/json; charset=utf-8' -Headers @{Authorization="Bearer $key"} -TimeoutSec 15
  return [Text.Encoding]::UTF8.GetString($r.RawContentStream.ToArray()) | ConvertFrom-Json
}
function Save-Result($path,$record) {
  $tmp=$path+'.tmp'
  $record | ConvertTo-Json -Depth 10 | Set-Content -LiteralPath $tmp -Encoding UTF8
  Move-Item -LiteralPath $tmp -Destination $path -Force
}
function Save-Health([bool]$connected,[string[]]$names,[string]$errorCode='') {
  $identity=[Security.Principal.WindowsIdentity]::GetCurrent()
  $health=@{agentId=[string]$Config.agentId;at=[DateTime]::UtcNow.ToString('o');connected=$connected;printers=@($names);error=$errorCode;version='2.2.0';identity=$identity.Name;identitySid=$identity.User.Value}
  Save-Result (Join-Path $StateDir 'health.json') $health
}
function Flush-Results {
  foreach ($f in Get-ChildItem -LiteralPath $journal -Filter '*.pending.json') {
    $r=Get-Content -LiteralPath $f.FullName -Raw | ConvertFrom-Json
    Call-Server $r | Out-Null
    Move-Item -LiteralPath $f.FullName -Destination ($f.FullName.Replace('.pending.json','.done.json')) -Force
  }
}
function Initialize-ReceiptFonts([string]$FontDirectory = "") {
  if ($script:ReceiptFonts) { return }
  if (-not $FontDirectory) {
    $FontDirectory = Join-Path $PSScriptRoot "../fonts"
    if (-not (Test-Path (Join-Path $FontDirectory "IRANSansX-Regular.ttf"))) {
      $FontDirectory = Join-Path $Dir "fonts"
      New-Item -ItemType Directory -Force -Path $FontDirectory | Out-Null
      foreach ($weight in @("Regular", "Bold")) {
        $target = Join-Path $FontDirectory "IRANSansX-$weight.ttf"
        if (-not (Test-Path $target)) {
          Invoke-WebRequest -UseBasicParsing -TimeoutSec 20 -Uri ($Config.url.TrimEnd('/') + "/fonts/IRANSansX-$weight.ttf") -OutFile $target
        }
      }
    }
  }
  $script:ReceiptFonts = New-Object System.Drawing.Text.PrivateFontCollection
  foreach ($weight in @("Regular", "Bold")) { $script:ReceiptFonts.AddFontFile((Join-Path $FontDirectory "IRANSansX-$weight.ttf")) }
}
function New-ReceiptFont([float]$Size, [System.Drawing.FontStyle]$Style = [System.Drawing.FontStyle]::Regular) {
  Initialize-ReceiptFonts
  return New-Object System.Drawing.Font($script:ReceiptFonts.Families[0], $Size, $Style)
}

function Print-Receipt($job) {
  if ($job.blocks) { Print-Slip $job; return }
  Print-Lines $job
}

# Renders the structured slip: centered header, label/value rows, item table and total.
function Print-Slip($job) {
  $paper = [string]$job.paper
  $width = switch ($paper) { "58" { 189 } "A4" { 0 } default { 283 } }
  $s = switch ($paper) { "58" { 7.5 } "A4" { 11 } default { 9 } }
  $script:F = @{
    title  = New-ReceiptFont ($s + 5) ([System.Drawing.FontStyle]::Bold)
    banner = New-ReceiptFont ($s + 3) ([System.Drawing.FontStyle]::Bold)
    big    = New-ReceiptFont ($s + 2) ([System.Drawing.FontStyle]::Bold)
    sub    = New-ReceiptFont $s ([System.Drawing.FontStyle]::Bold)
    norm   = New-ReceiptFont $s
    small  = New-ReceiptFont ($s - 1)
    total  = New-ReceiptFont ($s + 2) ([System.Drawing.FontStyle]::Bold)
  }
  $doc = New-Object System.Drawing.Printing.PrintDocument
  $doc.DocumentName = "ELY order"
  $doc.PrinterSettings.PrinterName = [string]$job.printer
  if (-not $doc.PrinterSettings.IsValid) { throw "Printer not found: $($job.printer)" }
  $doc.PrinterSettings.Copies = [int]$job.copies
  $doc.DefaultPageSettings.Margins = New-Object System.Drawing.Printing.Margins(8, 8, 10, 10)
  if ($width -eq 0) { $doc.DefaultPageSettings.PaperSize = New-Object System.Drawing.Printing.PaperSize("A4", 827, 1169); $width = 500 }
  $script:isRtl = [string]$job.direction -ne "ltr"
  $script:blocks = @($job.blocks); $script:w = [float]$width

  $script:draw = {
    param($g, [float]$x0, [float]$y0, [bool]$paint)
    $W = $script:w; $y = $y0
    $rtl = New-Object System.Drawing.StringFormat
    if ($script:isRtl) { $rtl.FormatFlags = [System.Drawing.StringFormatFlags]::DirectionRightToLeft }
    $c = New-Object System.Drawing.StringFormat; if ($script:isRtl) { $c.FormatFlags = [System.Drawing.StringFormatFlags]::DirectionRightToLeft }; $c.Alignment = [System.Drawing.StringAlignment]::Center
    $l = New-Object System.Drawing.StringFormat; $l.Alignment = if ($script:isRtl) { [System.Drawing.StringAlignment]::Near } else { [System.Drawing.StringAlignment]::Far }
    $K = [System.Drawing.Brushes]::Black; $Wh = [System.Drawing.Brushes]::White
    $pen = New-Object System.Drawing.Pen([System.Drawing.Color]::Black, 1.2)
    $dash = New-Object System.Drawing.Pen([System.Drawing.Color]::Black, 0.8); $dash.DashStyle = [System.Drawing.Drawing2D.DashStyle]::Dash
    foreach ($b in $script:blocks) {
      $t = [string]$b.t
      switch ($t) {
        "rule" { $y += 4; if ($paint) { $g.DrawLine($pen, $x0, $y, $x0 + $W, $y) }; $y += 5 }
        "dash" { $y += 3; if ($paint) { $g.DrawLine($dash, $x0, $y, $x0 + $W, $y) }; $y += 4 }
        "banner" {
          $f = $script:F.banner; $h = $g.MeasureString([string]$b.a, $f, [int]$W, $c).Height + 6
          if ($paint) { $g.FillRectangle($K, $x0, $y, $W, $h); $g.DrawString([string]$b.a, $f, $Wh, (New-Object System.Drawing.RectangleF($x0, ($y + 3), $W, $h)), $c) }
          $y += $h + 4 }
        { $_ -in "title","big","sub","small" } {
          $f = $script:F[$t]; $h = $g.MeasureString([string]$b.a, $f, [int]$W, $c).Height
          if ($paint) { $g.DrawString([string]$b.a, $f, $K, (New-Object System.Drawing.RectangleF($x0, $y, $W, $h)), $c) }
          $y += $h + 1 }
        { $_ -in "kv","total" } {
          $f = if ($t -eq "total") { $script:F.total } else { $script:F.norm }; $fl = if ($t -eq "total") { $script:F.total } else { $script:F.sub }
          $h = [Math]::Max($g.MeasureString([string]$b.b, $f, [int]($W * 0.62), $l).Height, $g.MeasureString([string]$b.a, $fl, [int]($W * 0.38), $rtl).Height)
          if ($paint) {
            $g.DrawString([string]$b.a, $fl, $K, (New-Object System.Drawing.RectangleF($(if ($script:isRtl) { $x0 + $W * 0.62 } else { $x0 }), $y, ($W * 0.38), $h)), $rtl)
            $g.DrawString([string]$b.b, $f, $K, (New-Object System.Drawing.RectangleF($(if ($script:isRtl) { $x0 } else { $x0 + $W * 0.38 }), $y, ($W * 0.62), $h)), $l)
          }
          $y += $h + 2 }
        "item" {
          $f = $script:F.norm; $qw = $W * 0.14; $pw = $W * 0.28; $nw = $W - $qw - $pw
          $h = [Math]::Max($g.MeasureString([string]$b.a, $f, [int]$nw, $rtl).Height, $g.MeasureString([string]$b.b, $f, [int]$pw, $l).Height)
          if ($paint) {
            $g.DrawString([string]$b.c, $script:F.sub, $K, (New-Object System.Drawing.RectangleF($(if ($script:isRtl) { $x0 + $W - $qw } else { $x0 }), $y, $qw, $h)), $c)
            $g.DrawString([string]$b.a, $f, $K, (New-Object System.Drawing.RectangleF($(if ($script:isRtl) { $x0 + $pw } else { $x0 + $qw }), $y, $nw, $h)), $rtl)
            $g.DrawString([string]$b.b, $f, $K, (New-Object System.Drawing.RectangleF($(if ($script:isRtl) { $x0 } else { $x0 + $W - $pw }), $y, $pw, $h)), $l)
          }
          $y += $h + 3 }
      }
    }
    $pen.Dispose(); $dash.Dispose()
    return $y
  }
  $bmp = New-Object System.Drawing.Bitmap(10, 10); $bmp.SetResolution(100, 100); $mg = [System.Drawing.Graphics]::FromImage($bmp); $mg.PageUnit = [System.Drawing.GraphicsUnit]::Display
  $total = & $script:draw $mg 0 0 $false
  $script:pages = @(); $script:pageNo = 0
  if ($paper -eq "A4") {
    $all = $script:blocks; $group = @(); $used = 0
    foreach ($block in $all) {
      $script:blocks = @($block); $height = & $script:draw $mg 0 0 $false
      if ($used + $height -gt 1100 -and $group.Count -gt 0) { $script:pages += ,$group; $group = @(); $used = 0 }
      $group += $block; $used += $height
    }
    if ($group.Count) { $script:pages += ,$group }
    $script:blocks = $all
  }
  $mg.Dispose(); $bmp.Dispose()
  if ($paper -ne "A4") { $doc.DefaultPageSettings.PaperSize = New-Object System.Drawing.Printing.PaperSize("ELY", $(if ($paper -eq "58") { 228 } else { 315 }), [int]([Math]::Max(200, $total + 40))) }
  $doc.add_PrintPage({
    param($sender, $e)
    $e.Graphics.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
    $x = [float](($e.PageBounds.Width - $script:w) / 2)
    if ([string]$job.paper -eq "A4") { $x = [float]($e.MarginBounds.Left + ($e.MarginBounds.Width - $script:w) / 2) }
    if ([string]$job.paper -eq "A4") { $script:blocks = $script:pages[$script:pageNo] }
    & $script:draw $e.Graphics $x ([float]$e.MarginBounds.Top) $true | Out-Null
    $script:pageNo++
    $e.HasMorePages = ([string]$job.paper -eq "A4" -and $script:pageNo -lt $script:pages.Count)
  })
  $doc.Print()
  $doc.Dispose(); foreach ($f in $script:F.Values) { $f.Dispose() }
}

function Print-Lines($job) {
  $paper = [string]$job.paper
  # Width in hundredths of an inch: 80mm roll ~ 72mm printable, 58mm roll ~ 48mm printable.
  $width = switch ($paper) { "58" { 189 } "A4" { 0 } default { 283 } }
  $size = switch ($paper) { "58" { 8 } "A4" { 11 } default { 9 } }
  $font = New-ReceiptFont $size
  $bold = New-ReceiptFont ($size + 2) ([System.Drawing.FontStyle]::Bold)
  $fmt = New-Object System.Drawing.StringFormat
  if ([string]$job.direction -ne "ltr") { $fmt.FormatFlags = [System.Drawing.StringFormatFlags]::DirectionRightToLeft }
  $center = New-Object System.Drawing.StringFormat
  $center.Alignment = [System.Drawing.StringAlignment]::Center

  $doc = New-Object System.Drawing.Printing.PrintDocument
  $doc.DocumentName = "ELY order"
  $doc.PrinterSettings.PrinterName = [string]$job.printer
  if (-not $doc.PrinterSettings.IsValid) { throw "Printer not found: $($job.printer)" }
  $doc.PrinterSettings.Copies = [int]$job.copies
  $doc.DefaultPageSettings.Margins = New-Object System.Drawing.Printing.Margins(8, 8, 8, 8)

  if ($width -eq 0) { $width = $doc.DefaultPageSettings.Bounds.Width - 80 }
  # Measure total height so roll printers get a page exactly as long as the receipt.
  $bmp = New-Object System.Drawing.Bitmap(10, 10); $bmp.SetResolution(100, 100); $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.PageUnit = [System.Drawing.GraphicsUnit]::Display
  $total = 20
  $i = 0
  foreach ($l in $job.lines) { $f = if ($i -lt 2) { $bold } else { $font }; $total += $g.MeasureString([string]$l, $f, $width, $fmt).Height + 2; $i++ }
  $g.Dispose(); $bmp.Dispose()
  if ($paper -ne "A4") {
    $doc.DefaultPageSettings.PaperSize = New-Object System.Drawing.Printing.PaperSize("ELY", $(if ($paper -eq "58") { 228 } else { 315 }), [int]([Math]::Max(200, $total + 40)))
  }

  $script:lines = @($job.lines); $script:w = $width
  $doc.add_PrintPage({
    param($sender, $e)
    $y = [float]$e.MarginBounds.Top; $x = [float](($e.PageBounds.Width - $script:w) / 2)
    $n = 0
    foreach ($l in $script:lines) {
      $text = [string]$l
      if ($n -lt 2) { $f = $bold; $sf = $center } else { $f = $font; $sf = $fmt }
      $h = $e.Graphics.MeasureString($text, $f, $script:w, $sf).Height
      $rect = New-Object System.Drawing.RectangleF($x, $y, $script:w, ($h + 2))
      $e.Graphics.DrawString($text, $f, [System.Drawing.Brushes]::Black, $rect, $sf)
      $y += $h + 2; $n++
    }
    $e.HasMorePages = $false
  })
  $doc.Print()
  $doc.Dispose(); $font.Dispose(); $bold.Dispose()
}


$online=$false; $latency=$null
try {
 while ($true) {
  try {
   Flush-Results
   # These interactive Windows drivers require a save dialog or signed-in user.
   # They cannot complete an unattended SYSTEM print job.
   $printers=@(Get-Printer | Where-Object { $_.DriverName -notmatch '^(Microsoft Print To PDF|Microsoft XPS Document Writer|Send to Microsoft OneNote|Microsoft Shared Fax Driver)' })
   $states=@($printers | ForEach-Object { @{name=$_.Name;state=[string]$_.PrinterStatus} })
   $names=@($printers | ForEach-Object { $_.Name })
   if ($TestOutput) { New-Item -ItemType Directory -Force -Path $TestOutput | Out-Null; $names=@('ELY Test Output'); $states=@(@{name='ELY Test Output';state='test-only'}) }
   $sw=[Diagnostics.Stopwatch]::StartNew()
   $response=Call-Server @{action='poll';protocol=2;printers=$names;states=$states;platform='windows';version='2.2.0';latencyMs=$latency}
   $sw.Stop();$latency=[Math]::Min(60000,[int]$sw.ElapsedMilliseconds)
   Save-Health $true $names
   if (-not $online) { Log 'connected'; $online=$true }
   if ($response.probe) { Call-Server @{action='probe';id=$response.probe} | Out-Null; Log 'probe_ok' }
   foreach ($job in $response.jobs) {
    $id=([guid]$job.id).ToString();$lease=([guid]$job.leaseId).ToString()
    $path=Join-Path $journal ($id+'.pending.json');$done=Join-Path $journal ($id+'.done.json')
    if (Test-Path $done) { $r=Get-Content -LiteralPath $done -Raw | ConvertFrom-Json; $r.leaseId=$lease; Call-Server $r | Out-Null; continue }
    if (Test-Path $path) { continue }
    $result=@{action='result';jobId=$id;leaseId=$lease;status='uncertain';error='agent_interrupted_before_confirmation';spoolId=''}
    Save-Result $path $result
    try {
     if ($names -notcontains $job.printer) { $result.status='failed';$result.error='printer_not_found' }
     else {
      if ($TestOutput) { $job | ConvertTo-Json -Depth 20 | Set-Content -LiteralPath (Join-Path $TestOutput ($id+'.json')) -Encoding UTF8; $result.spoolId='test-output' }
      else { Print-Receipt $job; $result.spoolId='windows-spooler' }
      $result.status='submitted';$result.error='';Log 'submitted'
     }
    } catch { $result.status='uncertain';$result.error='spool_submission_uncertain';Log 'submission_uncertain' }
    Save-Result $path $result
    Flush-Results
   }
  } catch { $failure='connection_unavailable'; if ($_.Exception.Response -and [int]$_.Exception.Response.StatusCode -eq 401) { $failure='access_revoked' }; try { Save-Health $false @() $failure } catch {}; if ($online) { Log 'disconnected'; $online=$false } }
  Start-Sleep -Seconds 3
 }
} finally { $mutex.ReleaseMutex();$mutex.Dispose() }
