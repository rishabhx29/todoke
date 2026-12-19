; Todoke NSIS hooks.
; currentUser installs are not elevated, so firewall changes are best-effort.
; If Windows refuses, the first listen still raises the normal allow prompt.

!macro NSIS_HOOK_PREINSTALL
!macroend

!macro NSIS_HOOK_POSTINSTALL
  DetailPrint "Allowing Todoke through Windows Firewall on private networks..."
  nsExec::ExecToLog 'netsh advfirewall firewall delete rule name="Todoke"'
  Pop $0
  nsExec::ExecToLog 'netsh advfirewall firewall add rule name="Todoke" dir=in action=allow program="$INSTDIR\Todoke.exe" enable=yes profile=private,domain'
  Pop $0
!macroend

!macro NSIS_HOOK_PREUNINSTALL
  nsExec::ExecToLog 'netsh advfirewall firewall delete rule name="Todoke"'
  Pop $0
!macroend

!macro NSIS_HOOK_POSTUNINSTALL
!macroend
