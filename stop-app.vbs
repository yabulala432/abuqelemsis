Set objShell = CreateObject("WScript.Shell")

ports = Array(5173, 3000)

For Each port In ports

    cmd = "cmd /c for /f ""tokens=5"" %a in ('netstat -ano ^| findstr :" & port & " ^| findstr LISTENING') do taskkill /F /PID %a"

    objShell.Run cmd, 0, True

Next