' Lanceur invisible : execute demarrer.ps1 sans aucune fenetre.
Option Explicit
Dim fso, shell, dir, cmd
dir = CreateObject("Scripting.FileSystemObject").GetParentFolderName(WScript.ScriptFullName)
Set shell = CreateObject("WScript.Shell")
cmd = "powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File """ & dir & "\demarrer.ps1"""
shell.Run cmd, 0, False
