Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public class TC {
  [StructLayout(LayoutKind.Sequential)] public struct KI { public ushort vk; public ushort sc; public uint fl; public uint time; public IntPtr extra; }
  [StructLayout(LayoutKind.Sequential)] public struct MI { public int dx; public int dy; public uint data; public uint fl; public uint time; public IntPtr extra; }
  [StructLayout(LayoutKind.Explicit)] public struct INP { [FieldOffset(0)] public uint type; [FieldOffset(8)] public KI ki; [FieldOffset(8)] public MI mi; }
  [DllImport("user32.dll", SetLastError=true)] public static extern uint SendInput(uint n, INP[] i, int size);
  [DllImport("user32.dll")] public static extern void mouse_event(uint f, int dx, int dy, int d, UIntPtr e);
  [DllImport("user32.dll")] public static extern uint MapVirtualKey(uint c, uint t);
  [DllImport("user32.dll")] public static extern void keybd_event(byte vk, byte sc, uint f, UIntPtr e);
  public static void Uni(char c) {
    INP[] a = new INP[2];
    a[0].type = 1; a[0].ki.sc = c; a[0].ki.fl = 4;
    a[1].type = 1; a[1].ki.sc = c; a[1].ki.fl = 4 | 2;
    SendInput(2, a, Marshal.SizeOf(typeof(INP)));
  }
}
"@

$down = @(2, 8, 32)
$up   = @(4, 16, 64)
while (($line = [Console]::In.ReadLine()) -ne $null) {
  $p = $line.Split(' ')
  try {
    switch ($p[0]) {
      'M' { [TC]::mouse_event(1, [int]$p[1], [int]$p[2], 0, [UIntPtr]::Zero) }
      'B' { $b = [int]$p[1]; $f = if ($p[2] -eq '1') { $down[$b] } else { $up[$b] }; [TC]::mouse_event($f, 0, 0, 0, [UIntPtr]::Zero) }
      'W' { [TC]::mouse_event(0x800, 0, 0, [int]$p[1], [UIntPtr]::Zero) }
      'K' { $f = 0; if ($p[2] -eq '0') { $f = 2 }; if ($p[3] -eq '1') { $f = $f -bor 1 }; [TC]::keybd_event([byte][int]$p[1], [byte][TC]::MapVirtualKey([uint32][int]$p[1], 0), $f, [UIntPtr]::Zero) }
      'T' { $s = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($p[1])); foreach ($c in $s.ToCharArray()) { [TC]::Uni($c) } }
    }
  } catch { }
}
