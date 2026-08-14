id="q2m8v7"
Set WshShell = CreateObject("WScript.Shell")

appPath = "C:\Users\Dell\Documents\abuqelemsis"

' Check if pnpm dev is already running
Set objWMI = GetObject("winmgmts:\\.\root\cimv2")
Set processes = objWMI.ExecQuery("Select * from Win32_Process Where Name='cmd.exe' OR Name='node.exe'")

running = False

For Each process In processes
    If InStr(LCase(process.CommandLine), "pnpm dev") > 0 Then
        running = True
        Exit For
    End If
Next

' Start only if not already running
If Not running Then
    WshShell.CurrentDirectory = appPath
    WshShell.Run "cmd /c pnpm dev", 0, False
End If

' Open browser after server starts
WScript.Sleep 5000
WshShell.Run "http://localhost:5173", 1, False