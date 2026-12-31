; Extra steps for the Windows installer (Tauri NSIS hooks).
;
; Tauri's uninstaller already asks "Delete the application data", and its
; installer asks whether to uninstall an older version first. But Relearn keeps
; its topics and settings in %APPDATA%\Relearn (see data_dir() in
; src/storage.rs), not in the bundle-id folder Tauri removes. When the user
; ticks that box, and this is not an update, remove Relearn's folder too.

; Relearn adds itself to the programs that start at sign-in when it runs. After
; a new install, or uninstalling first, that would leave no entry until the user
; opens it, so the installer adds the same one. When installing over a copy, the
; entry (or its absence) is the user's choice, so it is left alone. If the user
; had turned this setting off and kept their data, Relearn removes the entry
; again the first time it runs.
Var RelearnIsNew

!macro NSIS_HOOK_PREINSTALL
  StrCpy $RelearnIsNew 1
  ${If} ${FileExists} "$INSTDIR\${MAINBINARYNAME}.exe"
    StrCpy $RelearnIsNew 0
  ${EndIf}
!macroend

!macro NSIS_HOOK_POSTINSTALL
  ${If} $RelearnIsNew = 1
    WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "${PRODUCTNAME}" '"$INSTDIR\${MAINBINARYNAME}.exe" --hidden'
  ${EndIf}
!macroend

!macro NSIS_HOOK_POSTUNINSTALL
  ${If} $DeleteAppDataCheckboxState = 1
  ${AndIf} $UpdateMode <> 1
    SetShellVarContext current
    RmDir /r "$APPDATA\Relearn"
  ${EndIf}
!macroend
