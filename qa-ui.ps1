Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
$ErrorActionPreference = 'Stop'
$f = New-Object Windows.Forms.Form
$f.Text = 'Infiniti | Trung tâm nghiệm thu Professional'
$f.Size = New-Object Drawing.Size(1180,850)
$f.MinimumSize = New-Object Drawing.Size(900,680)
$f.StartPosition = 'CenterScreen'
$f.Font = New-Object Drawing.Font('Segoe UI',10)
$f.AutoScaleMode = 'Dpi'
$root = New-Object Windows.Forms.TableLayoutPanel
$root.Dock = 'Fill'
$root.Padding = New-Object Windows.Forms.Padding(20)
$root.ColumnCount = 1
$root.RowCount = 6
foreach($h in @(72,120,34,58,210)){ [void]$root.RowStyles.Add((New-Object Windows.Forms.RowStyle('Absolute',$h))) }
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
$impact = New-Action 'Git Diff / Kế thừa' 155
$save = New-Action 'Lưu nhật ký' 130
$open = New-Action 'Mở nhật ký cũ' 145
$folder = New-Action 'Thư mục bằng chứng' 170
$help = New-Action 'Sao lưu / Cứu hộ' 155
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
$results.GridLines=$true
$results.HideSelection=$false
$results.AccessibleName='Kết quả kiểm tra chỉ đọc, không phải nghiệm thu chức năng'
[void]$results.Columns.Add('Phạm vi',250)
foreach($item in $items.Values){[void]$item.SubItems.Add('Bằng chứng SSH')}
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
 foreach($item in $items.Values){
  $color=switch($item.SubItems[1].Text){'PASS' {if($script:dark){'#80D9A0'}else{'#107C41'}} 'FAIL' {if($script:dark){'#FF9999'}else{'#B42318'}} 'Thiếu bằng chứng' {if($script:dark){'#FFD080'}else{'#855500'}} default {if($script:dark){'#F5F5F5'}else{'#202020'}}}
  $item.ForeColor=[Drawing.ColorTranslator]::FromHtml($color)
 }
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
   if($stream -eq 'stdout' -and $line -match '^QA_BEGIN ([A-Z_]+)$' -and $items.ContainsKey($Matches[1])){$items[$Matches[1]].SubItems[1].Text='Đang chạy'}
   if($stream -eq 'stdout' -and $line -match '^QA_RESULT ([A-Z_]+) (PASS|FAIL)$' -and $items.ContainsKey($Matches[1])){$items[$Matches[1]].SubItems[1].Text=$Matches[2]}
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
  $collect.Enabled=$true;$list.Enabled=$true;$ip.Enabled=$true;$impact.Enabled=$true;$open.Enabled=$true;$help.Enabled=$true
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
 foreach($c in @($f,$root,$bar,$header,$label,$status,$summary,$counter)){ $c.BackColor = [Drawing.ColorTranslator]::FromHtml($bg); $c.ForeColor = [Drawing.ColorTranslator]::FromHtml($fg) }
 foreach($c in @($ip,$out,$list,$theme,$results,$impact,$save,$open,$folder,$help)){ $c.BackColor = [Drawing.ColorTranslator]::FromHtml($surface); $c.ForeColor = [Drawing.ColorTranslator]::FromHtml($fg) }
 foreach($b in @($list,$theme,$collect,$impact,$save,$open,$folder,$help)){ $b.FlatAppearance.BorderColor = [Drawing.ColorTranslator]::FromHtml($edge) }
 $collect.BackColor = [Drawing.ColorTranslator]::FromHtml($accent)
 $collect.ForeColor = [Drawing.ColorTranslator]::FromHtml($ink)
 if($script:dark){$theme.Text='Giao diện sáng'}else{$theme.Text='Giao diện tối'}
 Update-Summary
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
  $collect.Enabled=$false;$list.Enabled=$false;$ip.Enabled=$false;$impact.Enabled=$false;$open.Enabled=$false;$help.Enabled=$false
  $status.Text='Đang thu thập bằng chứng SSH'
  $clock.Restart()
  Update-Summary
  $timer.Start()
 } catch { $status.Text = 'Không thể khởi chạy Git Bash'; $out.Text = $_.Exception.Message }
})
$impact.Add_Click({
 if($script:proc){return}
 $dialog=New-Object Windows.Forms.OpenFileDialog
 $dialog.Filter='Hồ sơ nghiệm thu JSON (*.json)|*.json'
 try{
  if($dialog.ShowDialog() -ne 'OK'){return}
  $node=Get-Command node.exe -ErrorAction Stop
  Push-Location $PSScriptRoot
  try{
   $report=& $node.Source (Join-Path $PSScriptRoot 'qa/impact.js') $dialog.FileName 2>&1
   $code=$LASTEXITCODE
   $out.Text=($report | Out-String)
   if($code -eq 0){$status.Text='Đã phân tích ảnh hưởng | Ứng viên kế thừa chưa phải PASS'}else{$status.Text='Phân tích thất bại | Không kế thừa'}
  }finally{Pop-Location}
 }catch{$status.Text='Không thể phân tích Git Diff';$out.Text=$_.Exception.Message}
 finally{$dialog.Dispose()}
})

$save.Add_Click({
 $dialog=New-Object Windows.Forms.SaveFileDialog
 $dialog.Filter='Nhật ký văn bản (*.txt)|*.txt'
 $dialog.FileName='infiniti-qa-'+(Get-Date -Format 'yyyyMMdd-HHmmss')+'.txt'
 try{
  if($dialog.ShowDialog() -eq 'OK'){
   [IO.File]::WriteAllText($dialog.FileName,$out.Text,(New-Object Text.UTF8Encoding($false)))
   $status.Text='Đã lưu bản sao nhật ký | Không thay đổi kết quả nghiệm thu'
  }
 }catch{$status.Text='Không thể lưu nhật ký: '+$_.Exception.Message}
 finally{$dialog.Dispose()}
})
$open.Add_Click({
 if($script:proc){return}
 $dialog=New-Object Windows.Forms.OpenFileDialog
 $dialog.Filter='Nhật ký văn bản (*.txt)|*.txt'
 try{
  if($dialog.ShowDialog() -eq 'OK'){
   if((Get-Item -LiteralPath $dialog.FileName).Length -gt 10485760){throw 'Nhật ký vượt giới hạn 10 MB'}
   $out.Text=[IO.File]::ReadAllText($dialog.FileName)
   foreach($item in $items.Values){$item.SubItems[1].Text='Chưa kiểm tra'}
   $clock.Reset()
   Update-Summary
   $status.Text='Đang xem nhật ký cũ | Không tự kế thừa PASS'
  }
 }catch{$status.Text='Không thể mở nhật ký: '+$_.Exception.Message}
 finally{$dialog.Dispose()}
})
$folder.Add_Click({
 try{
  $dir=Join-Path $PSScriptRoot 'qa-local'
  if(!(Test-Path -LiteralPath $dir)){[void](New-Item -ItemType Directory -Path $dir)}
  Invoke-Item -LiteralPath $dir
 }catch{$status.Text='Không thể mở thư mục bằng chứng'}
})
$help.Add_Click({
 if($script:proc){return}
 [void][Windows.Forms.MessageBox]::Show(
  $f,"Sao lưu và cứu hộ cần xác nhận riêng trên TV. Công cụ này chỉ thu thập bằng chứng SSH. Không tự khôi phục, cài đặt hoặc khởi động lại thiết bị.","An toàn thiết bị",[Windows.Forms.MessageBoxButtons]::OK,[Windows.Forms.MessageBoxIcon]::Information)
})
Apply-Theme
$list.PerformClick()
[void]$f.ShowDialog()
