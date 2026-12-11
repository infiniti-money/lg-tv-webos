Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
$ErrorActionPreference = 'Stop'
$f = New-Object Windows.Forms.Form
$f.Text = 'Infiniti | Trung tâm nghiệm thu Professional'
$f.Size = New-Object Drawing.Size(1050,760)
$f.MinimumSize = New-Object Drawing.Size(800,550)
$f.StartPosition = 'CenterScreen'
$f.Font = New-Object Drawing.Font('Segoe UI',10)
$f.AutoScaleMode = 'Dpi'
$root = New-Object Windows.Forms.TableLayoutPanel
$root.Dock = 'Fill'
$root.Padding = New-Object Windows.Forms.Padding(20)
$root.ColumnCount = 1
$root.RowCount = 6
foreach($h in @(72,54,34,48,180)){ [void]$root.RowStyles.Add((New-Object Windows.Forms.RowStyle('Absolute',$h))) }
[void]$root.RowStyles.Add((New-Object Windows.Forms.RowStyle('Percent',100)))
$f.Controls.Add($root)
$header = New-Object Windows.Forms.Label
$header.Text = "Infiniti Auto QA`r`nTrung tâm nghiệm thu thiết bị webOS"
$header.Font = New-Object Drawing.Font('Segoe UI',17)
$header.Dock = 'Fill'
$root.Controls.Add($header,0,0)
$bar = New-Object Windows.Forms.FlowLayoutPanel
$bar.Dock = 'Fill'
$root.Controls.Add($bar,0,1)
$ip = New-Object Windows.Forms.TextBox
$ip.Width = 150
$ip.AccessibleName = 'Địa chỉ IPv4 của TV'
$label = New-Object Windows.Forms.Label
$label.Text = 'IP của TV:'
$label.AutoSize = $true
$bar.Controls.Add($label)
$bar.Controls.Add($ip)
function New-Action($name,$width){
 $b = New-Object Windows.Forms.Button
 $b.Text = $name
 $b.Width = $width
 $b.Height = 34
 $b.FlatStyle = 'Flat'
 $b.FlatAppearance.BorderSize = 1
 $bar.Controls.Add($b)
 return $b
}
$list = New-Action 'Thứ tự nghiệm thu' 155
$collect = New-Action 'Thu thập bằng chứng' 170
$theme = New-Action 'Giao diện tối' 125
$status = New-Object Windows.Forms.Label
$status.Dock = 'Fill'
$status.Text = 'Sẵn sàng | Chưa có kết quả nghiệm thu'
$root.Controls.Add($status,0,2)
$out = New-Object Windows.Forms.TextBox
$out.Multiline = $true
$out.ReadOnly = $true
$out.ScrollBars = 'Both'
$out.WordWrap = $false
$out.Dock = 'Fill'
$out.Font = New-Object Drawing.Font('Consolas',10)
$root.Controls.Add($out,0,5)
$results = New-Object Windows.Forms.ListView
$results.View = 'Details'
$results.FullRowSelect = $true
$results.Dock = 'Fill'
[void]$results.Columns.Add('Kiểm tra chỉ đọc',300)
[void]$results.Columns.Add('Kết quả',180)
$names = [ordered]@{VERSION_READ='Đọc phiên bản';CONFIGD_READ='Đọc Configd';HOME_READ='Đọc trạng thái Home';NETWORK_ONLINE='Mạng online';RAM_READ='Đọc RAM';BOOT_READ='Đọc mã phiên khởi động'}
$items = @{}
foreach($id in $names.Keys){
 $item = New-Object Windows.Forms.ListViewItem($names[$id])
 [void]$item.SubItems.Add('Chưa kiểm tra')
 [void]$results.Items.Add($item)
 $items[$id]=$item
}
$root.Controls.Add($results,0,4)
$summary = New-Object Windows.Forms.TableLayoutPanel
$summary.Dock='Fill'
$summary.RowCount=2
$summary.ColumnCount=1
$counter = New-Object Windows.Forms.Label
$counter.Dock='Fill'
$summary.Controls.Add($counter,0,0)
$progress = New-Object Windows.Forms.ProgressBar
$progress.Dock='Fill'
$progress.Maximum=$items.Count
$summary.Controls.Add($progress,0,1)
$root.Controls.Add($summary,0,3)
$clock = New-Object Diagnostics.Stopwatch
function Update-Summary {
 $pass=0;$fail=0;$missing=0;$running=0
 foreach($item in $items.Values){
  switch($item.SubItems[1].Text){
   'PASS' {$pass++}
   'FAIL' {$fail++}
   'Thiếu bằng chứng' {$missing++}
   'Đang chạy' {$running++}
  }
 }
 $progress.Value=$pass+$fail+$missing
 $counter.Text=('PASS: {0} | FAIL: {1} | Thiếu bằng chứng: {2} | Đang chạy: {3} | Thời gian: {4}' -f $pass,$fail,$missing,$running,$clock.Elapsed.ToString('hh\:mm\:ss'))
}
Update-Summary

$script:proc=$null
$timer = New-Object Windows.Forms.Timer
$timer.Interval=200
$timer.Add_Tick({
 if(!$script:proc){return}
 foreach($stream in @('stdout','stderr')){
  $task=$script:reads[$stream]
  $count=0
  while($task -and $task.IsCompleted -and $count -lt 100){
   $count++
   if($task.IsFaulted -or $task.IsCanceled){$script:reads[$stream]=$null;break}
   $line=$task.Result
   if($null -eq $line){$script:reads[$stream]=$null;break}
   $out.AppendText($line+[Environment]::NewLine)
   if($stream -eq 'stdout' -and $line -match '^QA_BEGIN ([A-Z_]+)
$script:dark = $false
function Apply-Theme {
 if($script:dark){
  $bg = '#202020'; $surface = '#292929'; $fg = '#F5F5F5'; $accent = '#60CDFF'; $ink = '#102030'; $edge = '#555555'
 }else{
  $bg = '#F3F3F3'; $surface = '#FFFFFF'; $fg = '#202020'; $accent = '#0067C0'; $ink = '#FFFFFF'; $edge = '#B8B8B8'
 }
 foreach($c in @($f,$root,$bar,$header,$label,$status,$summary,$counter)){ $c.BackColor = [Drawing.ColorTranslator]::FromHtml($bg); $c.ForeColor = [Drawing.ColorTranslator]::FromHtml($fg) }
 foreach($c in @($ip,$out,$list,$theme,$results)){ $c.BackColor = [Drawing.ColorTranslator]::FromHtml($surface); $c.ForeColor = [Drawing.ColorTranslator]::FromHtml($fg) }
 foreach($b in @($list,$theme,$collect)){ $b.FlatAppearance.BorderColor = [Drawing.ColorTranslator]::FromHtml($edge) }
 $collect.BackColor = [Drawing.ColorTranslator]::FromHtml($accent)
 $collect.ForeColor = [Drawing.ColorTranslator]::FromHtml($ink)
 if($script:dark){$theme.Text='Giao diện sáng'}else{$theme.Text='Giao diện tối'}
}
$theme.Add_Click({$script:dark = !$script:dark; Apply-Theme})
$list.Add_Click({$out.Text = Get-Content -Raw -Encoding UTF8 (Join-Path $PSScriptRoot 'qa/QA-SEQUENCE.md')})
$collect.Add_Click({
 $addr = $null
 if($ip.Text -notmatch '^\d{1,3}(\.\d{1,3}){3}$' -or ![Net.IPAddress]::TryParse($ip.Text,[ref]$addr)){ $status.Text='Địa chỉ IPv4 không hợp lệ'; return }
 $bash = Join-Path $env:ProgramFiles 'Git/bin/bash.exe'
 if(!(Test-Path $bash)){ $status.Text='Không tìm thấy Git Bash'; return }
 try {
  $p = New-Object Diagnostics.ProcessStartInfo
  $p.FileName = $bash
  $p.WorkingDirectory = $PSScriptRoot
  $p.Arguments = 'qa.sh --collect ' + $addr.ToString()
  $p.UseShellExecute = $false
  $p.CreateNoWindow = $true
  $p.RedirectStandardOutput = $true
  $p.RedirectStandardError = $true
  $p.StandardOutputEncoding = [Text.Encoding]::UTF8
  $p.StandardErrorEncoding = [Text.Encoding]::UTF8
  $out.Clear()
  foreach($item in $items.Values){$item.SubItems[1].Text='Chưa kiểm tra'}
  $script:proc = [Diagnostics.Process]::Start($p)
  $script:reads = @{stdout=$script:proc.StandardOutput.ReadLineAsync();stderr=$script:proc.StandardError.ReadLineAsync()}
  $collect.Enabled=$false;$list.Enabled=$false;$ip.Enabled=$false
  $status.Text = 'Đang thu thập bằng chứng SSH...'
  $clock.Restart()
  Update-Summary
  $timer.Start()
 } catch { $status.Text = 'Không thể khởi chạy Git Bash'; $out.Text = $_.Exception.Message }
})
Apply-Theme
$list.PerformClick()
[void]$f.ShowDialog()
 -and $items.ContainsKey($Matches[1])){$items[$Matches[1]].SubItems[1].Text='Đang chạy'}
   if($stream -eq 'stdout' -and $line -match '^QA_RESULT ([A-Z_]+) (PASS|FAIL)
$script:dark = $false
function Apply-Theme {
 if($script:dark){
  $bg = '#202020'; $surface = '#292929'; $fg = '#F5F5F5'; $accent = '#60CDFF'; $ink = '#102030'; $edge = '#555555'
 }else{
  $bg = '#F3F3F3'; $surface = '#FFFFFF'; $fg = '#202020'; $accent = '#0067C0'; $ink = '#FFFFFF'; $edge = '#B8B8B8'
 }
 foreach($c in @($f,$root,$bar,$header,$label,$status)){ $c.BackColor = [Drawing.ColorTranslator]::FromHtml($bg); $c.ForeColor = [Drawing.ColorTranslator]::FromHtml($fg) }
 foreach($c in @($ip,$out,$list,$theme)){ $c.BackColor = [Drawing.ColorTranslator]::FromHtml($surface); $c.ForeColor = [Drawing.ColorTranslator]::FromHtml($fg) }
 foreach($b in @($list,$theme,$collect)){ $b.FlatAppearance.BorderColor = [Drawing.ColorTranslator]::FromHtml($edge) }
 $collect.BackColor = [Drawing.ColorTranslator]::FromHtml($accent)
 $collect.ForeColor = [Drawing.ColorTranslator]::FromHtml($ink)
 if($script:dark){$theme.Text='Giao diện sáng'}else{$theme.Text='Giao diện tối'}
}
$theme.Add_Click({$script:dark = !$script:dark; Apply-Theme})
$list.Add_Click({$out.Text = Get-Content -Raw -Encoding UTF8 (Join-Path $PSScriptRoot 'qa/QA-SEQUENCE.md')})
$collect.Add_Click({
 $addr = $null
 if($ip.Text -notmatch '^\d{1,3}(\.\d{1,3}){3}$' -or ![Net.IPAddress]::TryParse($ip.Text,[ref]$addr)){ $status.Text='Địa chỉ IPv4 không hợp lệ'; return }
 $bash = Join-Path $env:ProgramFiles 'Git/bin/bash.exe'
 if(!(Test-Path $bash)){ $status.Text='Không tìm thấy Git Bash'; return }
 try {
  $p = New-Object Diagnostics.ProcessStartInfo
  $p.FileName = $bash
  $p.WorkingDirectory = $PSScriptRoot
  $p.Arguments = 'qa.sh --collect ' + $addr.ToString()
  $p.UseShellExecute = $true
  [Diagnostics.Process]::Start($p) | Out-Null
  $status.Text = 'Đã mở Git Bash | Chưa có kết luận PASS/FAIL'
  $out.Text = 'Yêu cầu khóa SSH và khóa máy chủ đã xác minh. Báo cáo nằm trong qa-local.'
 } catch { $status.Text = 'Không thể khởi chạy Git Bash'; $out.Text = $_.Exception.Message }
})
Apply-Theme
$list.PerformClick()
[void]$f.ShowDialog()
 -and $items.ContainsKey($Matches[1])){$items[$Matches[1]].SubItems[1].Text=$Matches[2]}
   if($stream -eq 'stdout'){$task=$script:proc.StandardOutput.ReadLineAsync()}else{$task=$script:proc.StandardError.ReadLineAsync()}
   $script:reads[$stream]=$task
  }
 }
 if($script:proc.HasExited -and !$script:reads.stdout -and !$script:reads.stderr){
  $timer.Stop()
  $clock.Stop()
  foreach($item in $items.Values){if($item.SubItems[1].Text -notin @('PASS','FAIL')){$item.SubItems[1].Text='Thiếu bằng chứng'}}
  $status.Text='Kết thúc thu thập | Mã thoát: '+$script:proc.ExitCode+' | Chưa nghiệm thu chức năng đầy đủ'
  $script:proc.Dispose();$script:proc=$null
  $collect.Enabled=$true;$list.Enabled=$true;$ip.Enabled=$true
 }
 Update-Summary
})
$f.Add_FormClosing({param($sender,$e) if($script:proc){$e.Cancel=$true;$status.Text='Chờ kết thúc thu thập trước khi đóng cửa sổ'}})

$script:dark = $false
function Apply-Theme {
 if($script:dark){
  $bg = '#202020'; $surface = '#292929'; $fg = '#F5F5F5'; $accent = '#60CDFF'; $ink = '#102030'; $edge = '#555555'
 }else{
  $bg = '#F3F3F3'; $surface = '#FFFFFF'; $fg = '#202020'; $accent = '#0067C0'; $ink = '#FFFFFF'; $edge = '#B8B8B8'
 }
 foreach($c in @($f,$root,$bar,$header,$label,$status)){ $c.BackColor = [Drawing.ColorTranslator]::FromHtml($bg); $c.ForeColor = [Drawing.ColorTranslator]::FromHtml($fg) }
 foreach($c in @($ip,$out,$list,$theme)){ $c.BackColor = [Drawing.ColorTranslator]::FromHtml($surface); $c.ForeColor = [Drawing.ColorTranslator]::FromHtml($fg) }
 foreach($b in @($list,$theme,$collect)){ $b.FlatAppearance.BorderColor = [Drawing.ColorTranslator]::FromHtml($edge) }
 $collect.BackColor = [Drawing.ColorTranslator]::FromHtml($accent)
 $collect.ForeColor = [Drawing.ColorTranslator]::FromHtml($ink)
 if($script:dark){$theme.Text='Giao diện sáng'}else{$theme.Text='Giao diện tối'}
}
$theme.Add_Click({$script:dark = !$script:dark; Apply-Theme})
$list.Add_Click({$out.Text = Get-Content -Raw -Encoding UTF8 (Join-Path $PSScriptRoot 'qa/QA-SEQUENCE.md')})
$collect.Add_Click({
 $addr = $null
 if($ip.Text -notmatch '^\d{1,3}(\.\d{1,3}){3}$' -or ![Net.IPAddress]::TryParse($ip.Text,[ref]$addr)){ $status.Text='Địa chỉ IPv4 không hợp lệ'; return }
 $bash = Join-Path $env:ProgramFiles 'Git/bin/bash.exe'
 if(!(Test-Path $bash)){ $status.Text='Không tìm thấy Git Bash'; return }
 try {
  $p = New-Object Diagnostics.ProcessStartInfo
  $p.FileName = $bash
  $p.WorkingDirectory = $PSScriptRoot
  $p.Arguments = 'qa.sh --collect ' + $addr.ToString()
  $p.UseShellExecute = $true
  [Diagnostics.Process]::Start($p) | Out-Null
  $status.Text = 'Đã mở Git Bash | Chưa có kết luận PASS/FAIL'
  $out.Text = 'Yêu cầu khóa SSH và khóa máy chủ đã xác minh. Báo cáo nằm trong qa-local.'
 } catch { $status.Text = 'Không thể khởi chạy Git Bash'; $out.Text = $_.Exception.Message }
})
Apply-Theme
$list.PerformClick()
[void]$f.ShowDialog()
