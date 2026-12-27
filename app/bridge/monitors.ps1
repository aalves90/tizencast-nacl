Add-Type -AssemblyName System.Windows.Forms
Add-Type -TypeDefinition @"
using System; using System.Runtime.InteropServices;
public class D {
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [StructLayout(LayoutKind.Sequential, CharSet=CharSet.Ansi)] public struct DM {
    [MarshalAs(UnmanagedType.ByValTStr, SizeConst=32)] public string dmDeviceName;
    public short dmSpecVersion, dmDriverVersion, dmSize, dmDriverExtra; public int dmFields;
    public int dmPositionX, dmPositionY; public int dmDisplayOrientation, dmDisplayFixedOutput;
    public short dmColor, dmDuplex, dmYResolution, dmTTOption, dmCollate;
    [MarshalAs(UnmanagedType.ByValTStr, SizeConst=32)] public string dmFormName;
    public short dmLogPixels; public int dmBitsPerPel, dmPelsWidth, dmPelsHeight, dmDisplayFlags, dmDisplayFrequency;
    public int dmICMMethod, dmICMIntent, dmMediaType, dmDitherType, dmReserved1, dmReserved2, dmPanningWidth, dmPanningHeight; }
  [DllImport("user32.dll", CharSet=CharSet.Ansi)] public static extern bool EnumDisplaySettings(string dev, int mode, ref DM dm);
  public static int Orient(string dev) { DM d = new DM(); d.dmSize = (short)Marshal.SizeOf(typeof(DM)); if (!EnumDisplaySettings(dev, -1, ref d)) return 0; return d.dmDisplayOrientation; }
}
"@
[D]::SetProcessDPIAware() | Out-Null
$i = 0; $o = @()
foreach ($sc in [System.Windows.Forms.Screen]::AllScreens) {
  $o += @{ i = $i; x = $sc.Bounds.X; y = $sc.Bounds.Y; w = $sc.Bounds.Width; h = $sc.Bounds.Height; primary = $sc.Primary; rot = [D]::Orient($sc.DeviceName) }
  $i++
}
ConvertTo-Json -Compress -InputObject $o
