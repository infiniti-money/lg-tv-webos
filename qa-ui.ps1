Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
$f = New-Object Windows.Forms.Form
$f.Text = 'Infiniti Auto QA - Evidence Collector'
$f.Size = New-Object Drawing.Size(850,650)
$f.StartPosition = 'CenterScreen'
$ip = New-Object Windows.Forms.TextBox
$ip.SetBounds(15,15,200,28)
$ip.Text = '192.168.2.154'
$f.Controls.Add($ip)
$out = New-Object Windows.Forms.TextBox
$out.Multiline = $true
$out.ReadOnly = $true
$out.ScrollBars = 'Both'
$out.SetBounds(15,65,800,530)
$out.Anchor = 'Top,Bottom,Left,Right'
$f.Controls.Add($out)
$list = New-Object Windows.Forms.Button
$list.Text = 'QA sequence'
$list.SetBounds(225,12,130,32)
$f.Controls.Add($list)
$list.Add_Click({$out.Text = Get-Content -Raw -Encoding UTF8 (Join-Path $PSScriptRoot 'qa/QA-SEQUENCE.md')})
$collect = New-Object Windows.Forms.Button
$collect.Text = 'Collect evidence'
$collect.SetBounds(365,12,150,32)
$f.Controls.Add($collect)
$collect.Add_Click({
 if ($ip.Text -notmatch '^\d{1,3}(\.\d{1,3}){3}$') { $out.Text='Invalid IP'; return }
 $bash = Join-Path $env:ProgramFiles 'Git/bin/bash.exe'
 if (!(Test-Path $bash)) { $out.Text='Git Bash not found'; return }
 $p = New-Object Diagnostics.ProcessStartInfo
 $p.FileName = $bash
 $p.WorkingDirectory = $PSScriptRoot
 $p.Arguments = 'qa.sh --collect ' + $ip.Text
 $p.UseShellExecute = $true
 [Diagnostics.Process]::Start($p) | Out-Null
 $out.Text = 'Evidence collection opened in Git Bash. SSH key and verified host key required. Reports: qa-local. No PASS inferred.'
})
$list.PerformClick()
[void]$f.ShowDialog()
