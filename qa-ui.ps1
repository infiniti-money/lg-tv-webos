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
$root.RowCount = 4
foreach($h in @(72,54,34)){ [void]$root.RowStyles.Add((New-Object Windows.Forms.RowStyle('Absolute',$h))) }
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
$root.Controls.Add($out,0,3)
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
