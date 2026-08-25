' ============================================================
'  FraudNet ZW — Desktop Shortcut Creator
'  Run this once to place a shortcut on the Desktop.
'  Automatically resolves the Desktop path (OneDrive-safe).
' ============================================================

Dim WshShell, oShortcut, sDesktop, sLauncherPath, sIconPath, oFSO

Set WshShell  = CreateObject("WScript.Shell")
Set oFSO      = CreateObject("Scripting.FileSystemObject")

' Resolve Desktop path (works with OneDrive-redirected Desktop)
sDesktop      = WshShell.SpecialFolders("Desktop")

' Absolute paths (update if you move the project)
sLauncherPath = "C:\Users\simba\Downloads\FraudNet_Zw\fraudnetzw\Launch-FraudNetZW.bat"
sIconPath     = "C:\Users\simba\Downloads\FraudNet_Zw\fraudnetzw\fraudnetzw.ico"

' Validate files exist
If Not oFSO.FileExists(sLauncherPath) Then
    MsgBox "Launcher not found at:" & vbCrLf & sLauncherPath, vbCritical, "FraudNet ZW Setup Error"
    WScript.Quit
End If

' Create the shortcut file on Desktop
Set oShortcut                  = WshShell.CreateShortcut(sDesktop & "\FraudNet ZW.lnk")
oShortcut.TargetPath           = sLauncherPath
oShortcut.Arguments            = ""
oShortcut.WorkingDirectory     = "C:\Users\simba\Downloads\FraudNet_Zw\fraudnetzw"
oShortcut.Description          = "Launch FraudNet ZW — Intelligent Fraud Detection System"
oShortcut.WindowStyle          = 1
If oFSO.FileExists(sIconPath) Then
    oShortcut.IconLocation     = sIconPath & ",0"
End If
oShortcut.Save

MsgBox "FraudNet ZW shortcut created on your Desktop!" & vbCrLf & vbCrLf & _
       "Double-click the ""FraudNet ZW"" icon to launch the system.", _
       vbInformation, "FraudNet ZW — Setup Complete"

Set oShortcut = Nothing
Set oFSO      = Nothing
Set WshShell  = Nothing
