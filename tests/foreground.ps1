param([int]$AppPid,[ValidateSet(117,120)][int]$FirstKey=120)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Windows.Forms
Add-Type @"
using System;
using System.Runtime.InteropServices;
public static class EftTest {
 [DllImport("user32.dll")] public static extern IntPtr WindowFromPoint(long point);
 [DllImport("user32.dll")] public static extern void mouse_event(int flag,int x,int y,int data,UIntPtr extra);
 [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
 [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
 [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h,int n);
 [DllImport("user32.dll")] public static extern void keybd_event(byte key,byte scan,int flags,UIntPtr extra);
}
"@
$app=Get-Process -Id $AppPid
if ($app.ProcessName -ne 'exile-farm-tracker' -or !$app.MainWindowHandle){throw 'EFT de teste ausente'}
$handle=$app.MainWindowHandle
$form=New-Object Windows.Forms.Form
$form.Text='EFT - teste local de atalhos'
$form.TopMost=$true
$inputBox=New-Object Windows.Forms.TextBox
$form.Controls.Add($inputBox)
function Confirm-TestFocus {
 [Windows.Forms.Application]::DoEvents()
 if([EftTest]::GetForegroundWindow() -ne $form.Handle){throw "Janela de teste sem foco. Alvo $($form.Handle), atual $([EftTest]::GetForegroundWindow()), tecla $key"}
}
function Invoke-TestChord([byte]$key){
 Confirm-TestFocus
 try{
  [EftTest]::keybd_event(17,0,0,[UIntPtr]::Zero)
  foreach($n in 1..4){
   Confirm-TestFocus
   [EftTest]::keybd_event($key,0,0,[UIntPtr]::Zero)
   Start-Sleep -Milliseconds 65
  }
 } finally {
  [EftTest]::keybd_event($key,0,2,[UIntPtr]::Zero)
  [EftTest]::keybd_event(17,0,2,[UIntPtr]::Zero)
 }
 Start-Sleep -Milliseconds 250
 Confirm-TestFocus
}
try{
 $form.Show()
 [void][EftTest]::ShowWindow($form.Handle,5)
 $form.Activate()
 [void][EftTest]::SetForegroundWindow($form.Handle)
 [void]$inputBox.Focus()
 [Windows.Forms.Application]::DoEvents()

 [void][EftTest]::ShowWindow($handle,6)
 [Windows.Forms.Application]::DoEvents()
 Start-Sleep -Milliseconds 250
 if([EftTest]::GetForegroundWindow() -ne $form.Handle){
 $pos=$inputBox.PointToScreen((New-Object Drawing.Point(8,8)))
 $previous=[Windows.Forms.Cursor]::Position
 try{
 [Windows.Forms.Cursor]::Position=$pos
 if([EftTest]::WindowFromPoint(([long]$pos.Y -shl 32) -bor ([long]$pos.X -band 4294967295)) -eq $inputBox.Handle -and [Windows.Forms.Cursor]::Position -eq $pos){
 [EftTest]::mouse_event(6,0,0,0,[UIntPtr]::Zero)
 }
 }finally{[Windows.Forms.Cursor]::Position=$previous}
 [Windows.Forms.Application]::DoEvents()
 }
 for ($attempt=0; $attempt -lt 15 -and [EftTest]::GetForegroundWindow() -ne $form.Handle; $attempt++) {
   Start-Sleep -Milliseconds 50
   [Windows.Forms.Application]::DoEvents()
 }
 Confirm-TestFocus
 Write-Output "Teste em primeiro plano, EFT minimizado"
 Invoke-TestChord $FirstKey
 Start-Sleep -Milliseconds 750
 Invoke-TestChord $FirstKey
 Invoke-TestChord ($FirstKey+1)
}finally{
 $form.Dispose()
 [void][EftTest]::ShowWindow($handle,9)
}
