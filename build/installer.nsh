# Eigen schermen voor de installer van tick. (electron-builder pakt build/installer.nsh vanzelf mee).
# Eén knop, het pad met lichtjes als voortgang, en daarna meteen openen. Beelden: scripts/installer/art.mjs.
# Stille installaties (updates) zien hier niets van. Het verwijderscherm blijft standaard, met een eigen zijbeeld.
!ifndef BUILD_UNINSTALLER

!include nsDialogs.nsh
!include WinMessages.nsh
!include LogicLib.nsh
!include FileFunc.nsh

Var tkTaal   # nl of en
Var tkDpi
Var tkW
Var tkH
Var tkMap    # gekozen map ("" = standaard)
Var tkMapLabel
Var tkGdip
Var tkBeeld # de achtergrond van de pagina

# --- hulpjes ---------------------------------------------------------------
!macro tkPx UIT PX
  System::Call 'kernel32::MulDiv(i ${PX}, i $tkDpi, i 96)i.s'
  Pop ${UIT}
!macroend
!define tkPx '!insertmacro tkPx'

# Laadt een PNG uit $PLUGINSDIR op de juiste maat. Stack: naam, breedte, hoogte → HBITMAP
Function tkPng
  Exch $2 # hoogte
  Exch
  Exch $1 # breedte
  Exch 2
  Exch $0 # naam
  Push $3
  Push $4
  Push $5
  Push $6
  System::Call 'gdiplus::GdipCreateBitmapFromFile(w "$PLUGINSDIR\$0.png", *p .r3)'
  System::Call 'gdiplus::GdipCreateBitmapFromScan0(i r1, i r2, i 0, i 0x26200A, p 0, *p .r4)'
  System::Call 'gdiplus::GdipGetImageGraphicsContext(p r4, *p .r5)'
  System::Call 'gdiplus::GdipSetInterpolationMode(p r5, i 7)'
  System::Call 'gdiplus::GdipSetPixelOffsetMode(p r5, i 2)'
  System::Call 'gdiplus::GdipDrawImageRectI(p r5, p r3, i 0, i 0, i r1, i r2)'
  System::Call 'gdiplus::GdipCreateHBITMAPFromBitmap(p r4, *p .r6, i 0xFF101D33)'
  System::Call 'gdiplus::GdipDeleteGraphics(p r5)'
  System::Call 'gdiplus::GdipDisposeImage(p r4)'
  System::Call 'gdiplus::GdipDisposeImage(p r3)'
  StrCpy $0 $6
  Pop $6
  Pop $5
  Pop $4
  Pop $3
  Exch $0
  Exch 2
  Pop $1
  Pop $2
FunctionEnd

# Het venster: vaste maat, donkere titelbalk, en alleen onze eigen knoppen
Function tkVenster
  Push $0
  Push $1
  Push $2
  Push $3
  Push $4
  ${If} $tkW == ""
    System::Call 'user32::GetDC(p 0)p.r0'
    System::Call 'gdi32::GetDeviceCaps(p r0, i 88)i.r1'
    System::Call 'user32::ReleaseDC(p 0, p r0)'
    StrCpy $tkDpi $1
    ${If} $tkDpi < 96
      StrCpy $tkDpi 96
    ${EndIf}
    ${tkPx} $tkW 760
    ${tkPx} $tkH 480
    # Een heel klein scherm: dan past de gewone maat nog wel
    System::Call 'user32::GetSystemMetrics(i 1)i.r2'
    IntOp $3 $tkH + 80
    ${If} $3 > $2
      StrCpy $tkDpi 96
      StrCpy $tkW 760
      StrCpy $tkH 480
    ${EndIf}
    # Buitenmaat = binnenmaat + titelbalk en randen; midden op het scherm
    System::Call '*(i 0, i 0, i $tkW, i $tkH)p.r0'
    System::Call 'user32::GetWindowLong(p $HWNDPARENT, i -16)i.r1'
    System::Call 'user32::AdjustWindowRect(p r0, i r1, i 0)'
    System::Call '*$0(i .r1, i .r2, i .r3, i .r4)'
    System::Free $0
    IntOp $3 $3 - $1
    IntOp $4 $4 - $2
    System::Call 'user32::GetSystemMetrics(i 0)i.r1'
    System::Call 'user32::GetSystemMetrics(i 1)i.r2'
    IntOp $1 $1 - $3
    IntOp $1 $1 / 2
    IntOp $2 $2 - $4
    IntOp $2 $2 / 2
    System::Call 'user32::SetWindowPos(p $HWNDPARENT, p 0, i r1, i r2, i r3, i r4, i 0x14)'
    System::Call 'dwmapi::DwmSetWindowAttribute(p $HWNDPARENT, i 20, *i 1, i 4)' # donkere titelbalk
    System::Call 'dwmapi::DwmSetWindowAttribute(p $HWNDPARENT, i 35, *i 0x331D10, i 4)' # Windows 11: kleur van de lucht
  ${EndIf}
  SendMessage $HWNDPARENT ${WM_SETTEXT} 0 "STR:tick."
  # Alles van het standaardvenster weg, behalve de pagina zelf
  FindWindow $1 "#32770" "" $HWNDPARENT
  System::Call 'user32::GetWindow(p $HWNDPARENT, i 5)p.r0'
  ${While} $0 <> 0
    ${If} $0 <> $1
      ShowWindow $0 ${SW_HIDE}
    ${EndIf}
    System::Call 'user32::GetWindow(p r0, i 2)p.r0'
  ${EndWhile}
  Pop $4
  Pop $3
  Pop $2
  Pop $1
  Pop $0
FunctionEnd

# Een nsDialogs-pagina zo groot als het venster, met een beeld als achtergrond. Stack: naam van het beeld
Function tkPagina
  Exch $9
  Push $0
  Push $1
  nsDialogs::Create 1018
  Pop $0
  Call tkVenster
  System::Call 'user32::SetWindowPos(p r0, p 0, i 0, i 0, i $tkW, i $tkH, i 0x14)'
  nsDialogs::CreateControl STATIC ${WS_VISIBLE}|${WS_CHILD}|${WS_CLIPSIBLINGS}|${SS_BITMAP} 0 0 0 $tkW $tkH ""
  Pop $1
  Push "$9-$tkTaal"
  Push $tkW
  Push $tkH
  Call tkPng
  Pop $0
  SendMessage $1 ${STM_SETIMAGE} ${IMAGE_BITMAP} $0
  StrCpy $tkBeeld $1
  Pop $1
  Pop $0
  Pop $9
FunctionEnd

# Een echte Windows-knop met ons plaatje erop. De rand van Windows valt buiten de uitsnede.
!macro tkKnop UIT PLAATJE TEKST X Y B H ROND
  ${tkPx} $R1 ${X}
  ${tkPx} $R2 ${Y}
  ${tkPx} $R3 ${B}
  ${tkPx} $R4 ${H}
  Push "${PLAATJE}-$tkTaal"
  Push $R3
  Push $R4
  Call tkPng
  Pop $R5
  IntOp $R6 $R1 - 6
  IntOp $R7 $R2 - 6
  IntOp $R8 $R3 + 12
  IntOp $R9 $R4 + 12
  nsDialogs::CreateControl BUTTON ${WS_VISIBLE}|${WS_CHILD}|${WS_TABSTOP}|${WS_CLIPSIBLINGS}|${BS_BITMAP} 0 $R6 $R7 $R8 $R9 "${TEKST}"
  Pop ${UIT}
  SendMessage ${UIT} ${BM_SETIMAGE} ${IMAGE_BITMAP} $R5
  IntOp $R8 $R3 + 7
  IntOp $R9 $R4 + 7
  ${tkPx} $R1 ${ROND}
  System::Call 'gdi32::CreateRoundRectRgn(i 6, i 6, i R8, i R9, i R1, i R1)p.R2'
  System::Call 'user32::SetWindowRgn(p ${UIT}, p R2, i 1)'
!macroend

# Eén lichtje toevoegen aan de vorm van de voortgangsbalk. X en Y in het ontwerp; de balk begint op 380, 0
!macro tkLicht X Y
  ${tkPx} $2 ${X}
  ${tkPx} $3 ${Y}
  ${tkPx} $4 8
  ${tkPx} $5 10
  IntOp $2 $2 - $8
  IntOp $6 $2 - $4
  IntOp $7 $2 + $4
  IntOp $4 $3 - $5
  IntOp $5 $3 + $5
  System::Call '*(i r2, i r4, i r7, i r3, i r2, i r5, i r6, i r3)p.R0'
  System::Call 'gdi32::CreatePolygonRgn(p R0, i 4, i 1)p.R1'
  System::Free $R0
  System::Call 'gdi32::CombineRgn(p r9, p r9, p R1, i 2)'
  System::Call 'gdi32::DeleteObject(p R1)'
!macroend

!macro customInit
  ${IfNot} ${Silent}
    ${If} $LANGUAGE == 1043
      StrCpy $tkTaal "nl"
    ${Else}
      StrCpy $tkTaal "en"
    ${EndIf}
    InitPluginsDir
    File "/oname=$PLUGINSDIR\start-nl.png" "${BUILD_RESOURCES_DIR}\installer\start-nl.png"
    File "/oname=$PLUGINSDIR\start-en.png" "${BUILD_RESOURCES_DIR}\installer\start-en.png"
    File "/oname=$PLUGINSDIR\bezig-nl.png" "${BUILD_RESOURCES_DIR}\installer\bezig-nl.png"
    File "/oname=$PLUGINSDIR\bezig-en.png" "${BUILD_RESOURCES_DIR}\installer\bezig-en.png"
    File "/oname=$PLUGINSDIR\klaar-nl.png" "${BUILD_RESOURCES_DIR}\installer\klaar-nl.png"
    File "/oname=$PLUGINSDIR\klaar-en.png" "${BUILD_RESOURCES_DIR}\installer\klaar-en.png"
    File "/oname=$PLUGINSDIR\knop-go-nl.png" "${BUILD_RESOURCES_DIR}\installer\knop-go-nl.png"
    File "/oname=$PLUGINSDIR\knop-go-en.png" "${BUILD_RESOURCES_DIR}\installer\knop-go-en.png"
    File "/oname=$PLUGINSDIR\knop-open-nl.png" "${BUILD_RESOURCES_DIR}\installer\knop-open-nl.png"
    File "/oname=$PLUGINSDIR\knop-open-en.png" "${BUILD_RESOURCES_DIR}\installer\knop-open-en.png"
    File "/oname=$PLUGINSDIR\knop-map-nl.png" "${BUILD_RESOURCES_DIR}\installer\knop-map-nl.png"
    File "/oname=$PLUGINSDIR\knop-map-en.png" "${BUILD_RESOURCES_DIR}\installer\knop-map-en.png"
    System::Call '*(i 1, p 0, i 0, i 0)p.r0'
    System::Call 'gdiplus::GdiplusStartup(*p .s, p r0, p 0)'
    Pop $tkGdip
    System::Free $0
  ${EndIf}
!macroend

# --- 1. klaar voor vertrek -------------------------------------------------
!macro customWelcomePage
  Page custom tkStart

  Function tkStart
    ${If} ${UAC_IsInnerInstance}
    ${OrIf} ${isUpdated}
      Abort
    ${EndIf}
    Push "start"
    Call tkPagina
    ${If} $tkTaal == "nl"
      StrCpy $8 "Installeer tick."
      StrCpy $7 "Andere map"
    ${Else}
      StrCpy $8 "Install tick."
      StrCpy $7 "Choose folder"
    ${EndIf}
    !insertmacro tkKnop $0 "knop-go" "$8" 42 392 200 50 8
    ${NSD_OnClick} $0 tkGa
    # Staat tick. er al, dan blijft hij in dezelfde map
    ${If} $hasPerMachineInstallation != "1"
    ${AndIf} $hasPerUserInstallation != "1"
      !insertmacro tkKnop $1 "knop-map" "$7" 252 392 130 50 1
      ${NSD_OnClick} $1 tkKies
    ${EndIf}
    ${tkPx} $2 42
    ${tkPx} $3 450
    ${tkPx} $4 290
    ${tkPx} $5 20
    nsDialogs::CreateControl STATIC ${WS_VISIBLE}|${WS_CHILD}|${WS_CLIPSIBLINGS}|0x8000 0 $2 $3 $4 $5 "$INSTDIR"
    Pop $tkMapLabel
    SetCtlColors $tkMapLabel 0xC4D0D9 0x142331
    ${NSD_SetFocus} $0
    # Nieuwe onderdelen komen onderop; het beeld moet daar weer onder
    System::Call 'user32::SetWindowPos(p $tkBeeld, p 1, i 0, i 0, i 0, i 0, i 0x13)'
    nsDialogs::Show
  FunctionEnd

  Function tkGa
    Pop $0
    SendMessage $HWNDPARENT 0x408 1 0
  FunctionEnd

  Function tkKies
    Pop $0
    ${If} $tkTaal == "nl"
      nsDialogs::SelectFolderDialog "In welke map wil je tick. installeren?" "$INSTDIR"
    ${Else}
      nsDialogs::SelectFolderDialog "Where do you want to install tick.?" "$INSTDIR"
    ${EndIf}
    Pop $0
    ${If} $0 != "error"
      # Altijd in een eigen map, zodat verwijderen nooit andere bestanden raakt
      ${GetFileName} "$0" $1
      ${If} $1 != "${APP_FILENAME}"
        StrCpy $1 $0 1 -1
        ${If} $1 == "\"
          StrCpy $0 "$0${APP_FILENAME}"
        ${Else}
          StrCpy $0 "$0\${APP_FILENAME}"
        ${EndIf}
      ${EndIf}
      StrCpy $tkMap $0
      SendMessage $tkMapLabel ${WM_SETTEXT} 0 "STR:$tkMap"
    ${EndIf}
  FunctionEnd
!macroend

# Geen keuzescherm "voor wie": bestaat er al een installatie voor iedereen, dan werkt hij die bij (Windows vraagt dan om toestemming).
# Anders alleen voor jou, en dan is er geen beheerder nodig.
!macro customInstallMode
  ${If} $hasPerMachineInstallation == "1"
    StrCpy $isForceMachineInstall "1"
  ${Else}
    StrCpy $isForceCurrentInstall "1"
  ${EndIf}
!macroend

# --- 2. onderweg -----------------------------------------------------------
!macro customPageAfterChangeDir
  !define MUI_PAGE_CUSTOMFUNCTION_PRE tkBezigPre
  !define MUI_PAGE_CUSTOMFUNCTION_SHOW tkBezig

  Function tkBezigPre
    ${If} $tkMap != ""
      StrCpy $INSTDIR $tkMap
    ${EndIf}
  FunctionEnd

  Function tkBezig
    Call tkVenster
    FindWindow $0 "#32770" "" $HWNDPARENT
    System::Call 'user32::SetWindowPos(p r0, p 0, i 0, i 0, i $tkW, i $tkH, i 0x14)'
    GetDlgItem $1 $0 1006
    ShowWindow $1 ${SW_HIDE}
    GetDlgItem $1 $0 1016
    ShowWindow $1 ${SW_HIDE}
    GetDlgItem $1 $0 1027
    ShowWindow $1 ${SW_HIDE}
    System::Call 'user32::CreateWindowEx(i 0, w "STATIC", w "", i ${WS_VISIBLE}|${WS_CHILD}|${WS_CLIPSIBLINGS}|${SS_BITMAP}, i 0, i 0, i $tkW, i $tkH, p r0, p 0, p 0, p 0)p.r1'
    Push "bezig-$tkTaal"
    Push $tkW
    Push $tkH
    Call tkPng
    Pop $2
    SendMessage $1 ${STM_SETIMAGE} ${IMAGE_BITMAP} $2
    System::Call 'user32::SetWindowPos(p r1, p 1, i 0, i 0, i 0, i 0, i 0x13)'
    # De echte voortgangsbalk van Windows, uitgesneden in de vorm van de lichtjes en het raam
    GetDlgItem $1 $0 1004
    System::Call 'uxtheme::SetWindowTheme(p r1, w " ", w " ")'
    System::Call 'user32::GetWindowLong(p r1, i -16)i.r2'
    IntOp $2 $2 | 0x04000001 # vloeiend, en niet over andere onderdelen heen
    System::Call 'user32::SetWindowLong(p r1, i -16, i r2)'
    System::Call 'user32::SetWindowLong(p r1, i -20, i 0)'
    SendMessage $1 0x409 0 0x6BC0FF
    SendMessage $1 0x2001 0 0x7B6951
    ${tkPx} $8 380
    ${tkPx} $6 311
    System::Call 'user32::SetWindowPos(p r1, p 0, i r8, i 0, i r6, i $tkH, i 0x20)'
    ${tkPx} $2 677
    ${tkPx} $3 108
    ${tkPx} $4 689
    ${tkPx} $5 126
    IntOp $2 $2 - $8
    IntOp $4 $4 - $8
    System::Call 'gdi32::CreateRectRgn(i r2, i r3, i r4, i r5)p.r9'
    !insertmacro tkLicht 388 461
    !insertmacro tkLicht 432 440
    !insertmacro tkLicht 476 426
    !insertmacro tkLicht 512 398
    !insertmacro tkLicht 552 361
    !insertmacro tkLicht 590 308
    !insertmacro tkLicht 624 274
    !insertmacro tkLicht 650 220
    System::Call 'user32::SetWindowRgn(p r1, p r9, i 1)'
  FunctionEnd
!macroend

# --- 3. klaar --------------------------------------------------------------
!macro customFinishPage
  Page custom tkKlaar

  Function StartApp
    ${If} ${isUpdated}
      StrCpy $1 "--updated"
    ${Else}
      StrCpy $1 ""
    ${EndIf}
    ${StdUtils.ExecShellAsUser} $0 "$launchLink" "open" "$1"
  FunctionEnd

  Function tkKlaar
    Push "klaar"
    Call tkPagina
    !insertmacro tkKnop $0 "knop-open" "Open tick." 42 392 200 50 8
    ${NSD_OnClick} $0 tkOpen
    # Het kruisje werkt hier gewoon: sluiten zonder te openen
    GetDlgItem $1 $HWNDPARENT 2
    EnableWindow $1 1
    ${NSD_SetFocus} $0
    # Nieuwe onderdelen komen onderop; het beeld moet daar weer onder
    System::Call 'user32::SetWindowPos(p $tkBeeld, p 1, i 0, i 0, i 0, i 0, i 0x13)'
    nsDialogs::Show
  FunctionEnd

  Function tkOpen
    Pop $0
    HideWindow
    Call StartApp
    SendMessage $HWNDPARENT 0x408 1 0
  FunctionEnd
!macroend

!macro customHeader
  ManifestDPIAware true
  AutoCloseWindow true
!macroend

!endif
