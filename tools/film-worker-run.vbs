' Runs tools/film-worker.mjs with no window (Task Scheduler starts this every 5 minutes; see film-worker-install.cmd)
Set sh = CreateObject("WScript.Shell")
sh.CurrentDirectory = "C:\Dev\rjukan-light"
sh.Run """C:\Program Files\nodejs\node.exe"" tools\film-worker.mjs", 0, False
