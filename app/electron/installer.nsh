; 2026-12-09 사용자 요청: 자동 업데이트 뒤에도 바로가기가 사라지면 안 돼요.
; electron-builder는 업데이트(--updated) 때 없어진 바탕화면 바로가기를 다시 만들지 않아요(keepShortcuts).
; 설치·업데이트가 끝날 때마다 바탕화면·시작 메뉴 바로가기가 없으면 만들어요.
!macro customInstall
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
