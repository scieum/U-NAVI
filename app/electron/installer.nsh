; 2026-12-09 사용자 요청: 자동 업데이트 뒤에도 바로가기가 사라지면 안 돼요.
; electron-builder는 업데이트(--updated) 때 없어진 바탕화면 바로가기를 다시 만들지 않아요(keepShortcuts).
; 설치·업데이트가 끝날 때마다 바탕화면·시작 메뉴 바로가기가 없으면 만들어요.
!macro customInstall
  ; MUI shares modern-wizard.bmp between welcome and finish.
  IfSilent +2
  File "/oname=$PLUGINSDIR\modern-wizard.bmp" "${PROJECT_DIR}\build\open.bmp"
  ${ifNot} ${FileExists} "$DESKTOP\${SHORTCUT_NAME}.lnk"
    CreateShortCut "$DESKTOP\${SHORTCUT_NAME}.lnk" "$appExe" "" "$appExe" 0 "" "" "${APP_DESCRIPTION}"
    WinShell::SetLnkAUMI "$DESKTOP\${SHORTCUT_NAME}.lnk" "${APP_ID}"
  ${endIf}
  ${ifNot} ${FileExists} "$SMPROGRAMS\${SHORTCUT_NAME}.lnk"
    CreateShortCut "$SMPROGRAMS\${SHORTCUT_NAME}.lnk" "$appExe" "" "$appExe" 0 "" "" "${APP_DESCRIPTION}"
    WinShell::SetLnkAUMI "$SMPROGRAMS\${SHORTCUT_NAME}.lnk" "${APP_ID}"
  ${endIf}
  ; 이전 업데이트가 제품 이름으로 만든 중복 시작 메뉴 바로가기 정리
  !if "${PRODUCT_NAME}" != "${SHORTCUT_NAME}"
    Delete "$SMPROGRAMS\${PRODUCT_NAME}.lnk"
  !endif
!macroend

; Only the interactive installer uses the WPF companion. Keep MUI as fallback.
!macro customWelcomePage
  Function GilkongWelcome
    ${if} ${isUpdated}
    ${orIf} ${UAC_IsInnerInstance}
      Abort
    ${endIf}
    InitPluginsDir
    File "/oname=$PLUGINSDIR\GilkongSetup.exe" "${PROJECT_DIR}\build\GilkongSetup.exe"
    ClearErrors
    ExecWait '"$PLUGINSDIR\GilkongSetup.exe" welcome' $0
    ${ifNot} ${Errors}
      ${if} $0 == 10
        Abort
      ${elseIf} $0 == 11
        SetErrorLevel 1
        Quit
      ${endIf}
    ${endIf}
  FunctionEnd
  !define MUI_PAGE_CUSTOMFUNCTION_PRE GilkongWelcome
  !define MUI_WELCOMEPAGE_TITLE "U:NAVI 교사용 설치를 시작해요"
  !define MUI_WELCOMEPAGE_TEXT "학급 명단과 성적, 상담 기록을 이 PC에서 관리할 수 있어요.$\r$\n$\r$\n설치할 Windows 계정과 폴더를 확인한 뒤 설치를 진행해 주세요."
  !insertmacro MUI_PAGE_WELCOME
!macroend

!macro customPageAfterChangeDir
  ; MUI binds its progress control before calling SHOW.
  !define MUI_PAGE_CUSTOMFUNCTION_SHOW GilkongProgress
!macroend

!macro customFinishPage
  Function GilkongProgress
    ${ifNot} ${isUpdated}
      ${ifNot} ${FileExists} "$PLUGINSDIR\GilkongSetup.exe"
        InitPluginsDir
        File "/oname=$PLUGINSDIR\GilkongSetup.exe" "${PROJECT_DIR}\build\GilkongSetup.exe"
      ${endIf}
      Exec '"$PLUGINSDIR\GilkongSetup.exe" progress $HWNDPARENT $mui.InstFilesPage.ProgressBar'
    ${endIf}
  FunctionEnd

  Function GilkongFinish
    ${ifNot} ${isUpdated}
      HideWindow
      ClearErrors
      ExecWait '"$PLUGINSDIR\GilkongSetup.exe" finish' $0
      ${ifNot} ${Errors}
        ${if} $0 == 10
          Call StartApp
          Abort
        ${elseIf} $0 == 11
          Abort
        ${endIf}
      ${endIf}
      ShowWindow $HWNDPARENT ${SW_SHOW}
    ${endIf}
  FunctionEnd
  !define MUI_PAGE_CUSTOMFUNCTION_PRE GilkongFinish
  Function StartApp
    StrCpy $1 ""
    ${if} ${isUpdated}
      StrCpy $1 "--updated"
    ${endif}
    ${StdUtils.ExecShellAsUser} $0 "$launchLink" "open" "$1"
  FunctionEnd
  !define MUI_FINISHPAGE_RUN
  !define MUI_FINISHPAGE_RUN_FUNCTION StartApp
  !define MUI_FINISHPAGE_RUN_TEXT "U:NAVI 교사용 실행하기"
  !define MUI_FINISHPAGE_TITLE "설치를 마쳤어요"
  !define MUI_FINISHPAGE_TEXT "바탕 화면이나 시작 메뉴에서 U-NAVI 교사용을 열 수 있어요."
  !insertmacro MUI_PAGE_FINISH
!macroend
