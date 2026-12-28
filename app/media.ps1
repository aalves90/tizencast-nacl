# Fica esperando o botao de pausa da TV. Se o programa da frente e de video ou musica, pausa ou
# continua por aqui mesmo e responde 1; se nao e (um jogo), responde 0 e a TV manda Esc.
Add-Type -AssemblyName System.Runtime.WindowsRuntime
Add-Type -Namespace Tc -Name Win -MemberDefinition '[System.Runtime.InteropServices.DllImport("user32.dll")] public static extern System.IntPtr GetForegroundWindow(); [System.Runtime.InteropServices.DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(System.IntPtr h, out uint pid); [System.Runtime.InteropServices.DllImport("user32.dll")] public static extern void keybd_event(byte vk, byte scan, uint flags, System.UIntPtr extra);'
$manager = $null
try {
  $asTask = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' } | Select-Object -First 1
  $type = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType = WindowsRuntime]
  $task = $asTask.MakeGenericMethod($type).Invoke($null, @($type::RequestAsync()))
  [void]$task.Wait(5000)
  $manager = $task.Result
} catch {}
function Wait-Result($operation, $type) {
  $task = $asTask.MakeGenericMethod($type).Invoke($null, @($operation))
  [void]$task.Wait(1500)
  $task.Result
}
# players que nem sempre avisam o Windows, mas obedecem a tecla de midia
$players = 'vlc|mpc-hc|mpc-be|mpv|potplayer|wmplayer|Video\.UI|Microsoft\.Media\.Player|ApplicationFrameHost|spotify'
[Console]::Out.WriteLine('ready')
while ($null -ne [Console]::In.ReadLine()) {
  $answer = '0'
  try {
    $id = [uint32]0
    [void][Tc.Win]::GetWindowThreadProcessId([Tc.Win]::GetForegroundWindow(), [ref]$id)
    $name = (Get-Process -Id $id).ProcessName
    $found = $null
    if ($manager) {
      foreach ($session in $manager.GetSessions()) {
        $app = $session.SourceAppUserModelId
        # o Firefox se apresenta ao Windows por um codigo, nao pelo nome
        if ($app -like "*$name*" -or ($name -eq 'firefox' -and $app -cmatch '^[0-9A-F]{16}$')) { $found = $session }
      }
    }
    if ($found) {
      $before = $found.GetPlaybackInfo().PlaybackStatus
      $ok = Wait-Result ($found.TryTogglePlayPauseAsync()) ([bool])
      $answer = "1 $name estava $before, comando aceito: $ok"
    } elseif ($name -match $players) {
      [Tc.Win]::keybd_event(0xB3, 0, 1, [UIntPtr]::Zero)
      [Tc.Win]::keybd_event(0xB3, 0, 3, [UIntPtr]::Zero)
      $answer = "1 $name sem controle de midia, tecla de pausa"
    } else { $answer = "0 $name nao e video, Esc pela TV" }
  } catch { $answer = "? erro: $($_.Exception.Message)" }
  [Console]::Out.WriteLine($answer)
}
