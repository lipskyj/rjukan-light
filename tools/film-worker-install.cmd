@echo off
rem The Rjukan film worker: every 5 minutes, while this PC is on and Jonatan is signed in, rebuild the films the team edited
rem in the storyboard (tools/film-worker.mjs, log tools/film-worker.log, last run tools/film-worker.last).
rem To stop it: schtasks /Delete /TN "Rjukan film worker" /F
schtasks /Create /TN "Rjukan film worker" /SC MINUTE /MO 5 /TR "wscript.exe \"C:\Dev\rjukan-light\tools\film-worker-run.vbs\"" /F
rem Windows skips tasks on battery by default (this laptop is often on battery): run anyway, and catch up after sleep
powershell -NoProfile -Command "$s = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -ExecutionTimeLimit (New-TimeSpan -Minutes 40) -MultipleInstances IgnoreNew; Set-ScheduledTask -TaskName 'Rjukan film worker' -Settings $s | Out-Null"
