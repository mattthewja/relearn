; Extra steps for the Windows installer (Tauri NSIS hooks).
;
; Tauri's uninstaller already asks "Delete the application data", and its
; installer asks whether to uninstall an older version first. But Relearn keeps
; its topics and settings in %APPDATA%\Relearn (see data_dir() in
; src/storage.rs), not in the bundle-id folder Tauri removes. When the user
; ticks that box, and this is not an update, remove Relearn's folder too.

!macro NSIS_HOOK_POSTUNINSTALL
  ${If} $DeleteAppDataCheckboxState = 1
  ${AndIf} $UpdateMode <> 1
    SetShellVarContext current
    RmDir /r "$APPDATA\Relearn"
  ${EndIf}
!macroend
