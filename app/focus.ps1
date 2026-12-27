# Fica esperando perguntas do TizenCast. A cada linha responde 1 se o ponteiro esta sobre um campo
# de texto que esta com o foco, senao 0. Nao le o que esta escrito.
Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes, System.Windows.Forms, WindowsBase
Add-Type -Namespace Tc -Name Dpi -MemberDefinition '[System.Runtime.InteropServices.DllImport("user32.dll")] public static extern bool SetProcessDPIAware();'
[void][Tc.Dpi]::SetProcessDPIAware()
[Console]::Out.WriteLine('ready')
while ($null -ne [Console]::In.ReadLine()) {
  $answer = '0'
  try {
    $el = [System.Windows.Automation.AutomationElement]::FocusedElement
    $info = $el.Current
    $type = $info.ControlType.ProgrammaticName
    $value = $null
    $hasValue = $el.TryGetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern, [ref]$value)
    $readOnly = $hasValue -and $value.Current.IsReadOnly
    $editable = ($type -eq 'ControlType.Edit') -or ($hasValue -and $type -match 'Document|ComboBox|Group|Custom')
    $mouse = [System.Windows.Forms.Cursor]::Position
    $box = $info.BoundingRectangle
    if ($info.IsEnabled -and $editable -and -not $readOnly -and $box.Contains([double]$mouse.X, [double]$mouse.Y)) { $answer = '1' }
  } catch {}
  [Console]::Out.WriteLine($answer)
}
