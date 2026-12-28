; The look of Requeue's installer: a small dark window, the logo that fills with light, and one button.

!define W 520
!define H 400
!define TEXTW 472
!define DARK 0B0C0D
!define INK F4F5F2
!define DIM A5AAAD

Var Dpi
Var Page
Var Logo
Var Title
Var Under
Var Press
Var Extra
Var Font1
Var Font2
Var Picture
Var OldPicture
Var WasPassive

; A length in the design, in pixels of this screen
!macro Px out n
  IntOp ${out} ${n} * $Dpi
  IntOp ${out} ${out} / 96
!macroend

!macro Art size
  File "/oname=$PLUGINSDIR\install.bmp" "${TAURIDIR}\nsis\art\${size}\install.bmp"
  File "/oname=$PLUGINSDIR\update.bmp" "${TAURIDIR}\nsis\art\${size}\update.bmp"
  File "/oname=$PLUGINSDIR\open.bmp" "${TAURIDIR}\nsis\art\${size}\open.bmp"
  !insertmacro ArtLogo ${size} 0
  !insertmacro ArtLogo ${size} 1
  !insertmacro ArtLogo ${size} 2
  !insertmacro ArtLogo ${size} 3
  !insertmacro ArtLogo ${size} 4
  !insertmacro ArtLogo ${size} 5
  !insertmacro ArtLogo ${size} 6
  !insertmacro ArtLogo ${size} 7
  !insertmacro ArtLogo ${size} 8
!macroend
!macro ArtLogo size n
  File "/oname=$PLUGINSDIR\logo${n}.bmp" "${TAURIDIR}\nsis\art\${size}\logo${n}.bmp"
!macroend

; Puts a picture in a control, at the size this screen needs
!macro Show control file w h
  !insertmacro Px $R1 ${w}
  !insertmacro Px $R2 ${h}
  System::Call 'user32::LoadImage(p 0, t "$PLUGINSDIR\${file}", i ${IMAGE_BITMAP}, i R1, i R2, i ${LR_LOADFROMFILE}) p .s'
  Pop $Picture
  SendMessage ${control} ${STM_SETIMAGE} ${IMAGE_BITMAP} $Picture $OldPicture
  ${If} $OldPicture P<> 0
    System::Call 'gdi32::DeleteObject(p $OldPicture)'
  ${EndIf}
!macroend

; How full the logo is, out of 8. The files are few and quick, so each step waits a moment to be seen
!macro Fill n text
  SetDetailsPrint none
  ${IfNot} ${Silent}
    ${NSD_SetText} $Under "${text}"
    !insertmacro Show $Logo "logo${n}.bmp" 160 160
    Sleep 130
  ${EndIf}
!macroend

!macro Leave id
  GetDlgItem $R0 $HWNDPARENT ${id}
  ShowWindow $R0 ${SW_HIDE}
  System::Call 'user32::SetWindowPos(p R0, p 0, i -4000, i 0, i 1, i 1, i 0x14)'
!macroend
!macro Away id
  GetDlgItem $R0 $HWNDPARENT ${id}
  System::Call 'user32::SetWindowPos(p R0, p 0, i -4000, i 0, i 0, i 0, i 0x15)'
!macroend
!macro Gone id
  GetDlgItem $R0 $Page ${id}
  ShowWindow $R0 ${SW_HIDE}
  System::Call 'user32::SetWindowPos(p R0, p 0, i -4000, i 0, i 1, i 1, i 0x14)'
!macroend

Function StyleWindow
  System::Call 'user32::GetDpiForWindow(p $HWNDPARENT) i .s'
  Pop $Dpi
  ${If} $Dpi < 96
  ${OrIf} $Dpi > 960
    StrCpy $Dpi 96
  ${EndIf}
  InitPluginsDir
  ${If} $Dpi <= 96
    !insertmacro Art 100
  ${ElseIf} $Dpi <= 120
    !insertmacro Art 125
  ${ElseIf} $Dpi <= 144
    !insertmacro Art 150
  ${ElseIf} $Dpi <= 168
    !insertmacro Art 175
  ${Else}
    !insertmacro Art 200
  ${EndIf}
  !insertmacro Px $R1 27
  !insertmacro Px $R2 15
  IntOp $R1 0 - $R1
  IntOp $R2 0 - $R2
  System::Call 'gdi32::CreateFont(i R1, i 0, i 0, i 0, i 600, i 0, i 0, i 0, i 1, i 0, i 0, i 5, i 0, t "Segoe UI") p .s'
  Pop $Font1
  System::Call 'gdi32::CreateFont(i R2, i 0, i 0, i 0, i 400, i 0, i 0, i 0, i 1, i 0, i 0, i 5, i 0, t "Segoe UI") p .s'
  Pop $Font2

  ; a dark title bar, on the versions of Windows that have one
  System::Call 'dwmapi::DwmSetWindowAttribute(p $HWNDPARENT, i 20, *i 1, i 4)'
  System::Call 'dwmapi::DwmSetWindowAttribute(p $HWNDPARENT, i 35, *i 0x0D0C0B, i 4)'
  SetCtlColors $HWNDPARENT ${INK} ${DARK}
  SendMessage $HWNDPARENT ${WM_SETTEXT} 0 "STR:${PRODUCTNAME}"

  ; everything of the classic wizard leaves, and its buttons wait out of sight so that Enter and Escape still work
  !insertmacro Leave 1028
  !insertmacro Leave 1034
  !insertmacro Leave 1035
  !insertmacro Leave 1036
  !insertmacro Leave 1037
  !insertmacro Leave 1038
  !insertmacro Leave 1039
  !insertmacro Leave 1045
  !insertmacro Leave 1046
  !insertmacro Leave 1256
  !insertmacro Away 1
  !insertmacro Away 2
  !insertmacro Away 3

  ; the window: the design's size, in the middle of the screen
  !insertmacro Px $R1 ${W}
  !insertmacro Px $R2 ${H}
  GetDlgItem $R0 $HWNDPARENT 1018
  System::Call 'user32::SetWindowPos(p R0, p 0, i 0, i 0, i R1, i R2, i 0x14)'
  System::Call 'user32::GetWindowLong(p $HWNDPARENT, i -16) i .R3'
  System::Call 'user32::GetWindowLong(p $HWNDPARENT, i -20) i .R4'
  System::Call '*(i 0, i 0, i R1, i R2) p .R5'
  System::Call 'user32::AdjustWindowRectEx(p R5, i R3, i 0, i R4)'
  System::Call '*$R5(i .R1, i .R2, i .R3, i .R4)'
  System::Free $R5
  IntOp $R1 $R3 - $R1
  IntOp $R2 $R4 - $R2
  System::Call 'user32::GetSystemMetrics(i 0) i .R3'
  System::Call 'user32::GetSystemMetrics(i 1) i .R4'
  IntOp $R3 $R3 - $R1
  IntOp $R3 $R3 / 2
  IntOp $R4 $R4 - $R2
  IntOp $R4 $R4 / 2
  System::Call 'user32::SetWindowPos(p $HWNDPARENT, p 0, i R3, i R4, i R1, i R2, i 0x14)'
FunctionEnd

; A line of text across the window
!macro Line out y h font color text
  !insertmacro Px $R1 ${y}
  !insertmacro Px $R2 ${h}
  !insertmacro Px $R3 24
  !insertmacro Px $R4 ${TEXTW}
  ${NSD_CreateLabel} $R3 $R1 $R4 $R2 "${text}"
  Pop ${out}
  ${NSD_AddStyle} ${out} ${SS_CENTER}|${SS_NOPREFIX}
  SetCtlColors ${out} ${color} ${DARK}
  SendMessage ${out} ${WM_SETFONT} ${font} 1
!macroend

!macro Begin logo
  nsDialogs::Create 1018
  Pop $Page
  SetCtlColors $Page ${INK} ${DARK}
  !insertmacro Px $R1 180
  !insertmacro Px $R2 30
  !insertmacro Px $R3 160
  ${NSD_CreateBitmap} $R1 $R2 $R3 $R3 ""
  Pop $Logo
  !insertmacro Show $Logo ${logo} 160 160
!macroend
!macro Button file name do
  !insertmacro Px $R1 160
  !insertmacro Px $R2 296
  !insertmacro Px $R3 200
  !insertmacro Px $R4 46
  ${NSD_CreateBitmap} $R1 $R2 $R3 $R4 "${name}"
  Pop $Press
  !insertmacro Show $Press ${file} 200 46
  ${NSD_OnClick} $Press ${do}
!macroend

Function StartPage
  ${If} $PassiveMode = 1
    Abort
  ${EndIf}
  ReadRegStr $ExistingVersion HKCU "${UNINSTKEY}" "DisplayVersion"
  !insertmacro Begin "logo8.bmp"
  ${If} $ExistingVersion == ""
    !insertmacro Line $Title 200 38 $Font1 ${INK} "Install ${PRODUCTNAME}"
    !insertmacro Line $Under 242 44 $Font2 ${DIM} "All your games in one library. Version ${VERSION}"
    !insertmacro Button "install.bmp" "Install" GoOn
    !insertmacro Line $Extra 358 24 $Font2 ${DIM} "Choose another folder"
    ${NSD_OnClick} $Extra PickFolder
  ${Else}
    !insertmacro Line $Title 200 38 $Font1 ${INK} "Update ${PRODUCTNAME}"
    ${If} $ExistingVersion == "${VERSION}"
      !insertmacro Line $Under 242 44 $Font2 ${DIM} "Version ${VERSION} is already here. This puts its files back.$\nYour library stays as it is."
    ${Else}
      !insertmacro Line $Under 242 44 $Font2 ${DIM} "From $ExistingVersion to ${VERSION}.$\nYour library, ratings and settings stay as they are."
    ${EndIf}
    !insertmacro Button "update.bmp" "Update" GoOn
  ${EndIf}
  nsDialogs::Show
FunctionEnd

Function GoOn
  Pop $0
  SendMessage $HWNDPARENT 0x408 1 0
FunctionEnd

Function PickFolder
  Pop $0
  nsDialogs::SelectFolderDialog "Choose where ${PRODUCTNAME} goes" "$LOCALAPPDATA"
  Pop $0
  ${If} $0 != error
    StrCpy $INSTDIR "$0\${PRODUCTNAME}"
    ${NSD_SetText} $Extra "$INSTDIR"
  ${EndIf}
FunctionEnd

; The page that NSIS shows while it copies: its list and bar make room for the logo
Function WorkPage
  FindWindow $Page "#32770" "" $HWNDPARENT
  SetCtlColors $Page ${INK} ${DARK}
  !insertmacro Px $R1 ${W}
  !insertmacro Px $R2 ${H}
  System::Call 'user32::SetWindowPos(p $Page, p 0, i 0, i 0, i R1, i R2, i 0x14)'
  !insertmacro Gone 1004
  !insertmacro Gone 1016
  !insertmacro Gone 1027
  !insertmacro Px $R1 180
  !insertmacro Px $R2 30
  !insertmacro Px $R3 160
  System::Call 'user32::CreateWindowEx(i 0, t "STATIC", t "", i 0x5000000E, i R1, i R2, i R3, i R3, p $Page, p 0, p 0, p 0) p .s'
  Pop $Logo
  !insertmacro Show $Logo "logo0.bmp" 160 160
  !insertmacro Px $R1 24
  !insertmacro Px $R2 200
  !insertmacro Px $R3 ${TEXTW}
  !insertmacro Px $R4 38
  StrCpy $0 "Installing"
  ${If} $ExistingVersion != ""
    StrCpy $0 "Updating"
  ${EndIf}
  System::Call 'user32::CreateWindowEx(i 0, t "STATIC", t r0, i 0x50000081, i R1, i R2, i R3, i R4, p $Page, p 0, p 0, p 0) p .s'
  Pop $Title
  SetCtlColors $Title ${INK} ${DARK}
  SendMessage $Title ${WM_SETFONT} $Font1 1
  ; the line that names the current step
  GetDlgItem $Under $Page 1006
  !insertmacro Px $R2 244
  !insertmacro Px $R4 44
  System::Call 'user32::SetWindowPos(p $Under, p 0, i R1, i R2, i R3, i R4, i 0x14)'
  System::Call 'user32::SetWindowLong(p $Under, i -16, i 0x50000081)'
  SetCtlColors $Under ${DIM} ${DARK}
  SendMessage $Under ${WM_SETFONT} $Font2 1
FunctionEnd

; The step that failed says why in the line under the title
Function .onInstFailed
  ${NSD_SetText} $Title "It did not finish"
FunctionEnd

Function DonePage
  ${If} $PassiveMode = 1
    Abort
  ${EndIf}
  ; NSIS switches the window's X and its cancel button off while it copies, and leaves them off
  System::Call 'user32::GetSystemMenu(p $HWNDPARENT, i 0) p .R0'
  System::Call 'user32::EnableMenuItem(p R0, i 0xF060, i 0)'
  System::Call 'user32::DrawMenuBar(p $HWNDPARENT)'
  GetDlgItem $R0 $HWNDPARENT 2
  EnableWindow $R0 1
  !insertmacro Begin "logo8.bmp"
  !insertmacro Line $Title 200 38 $Font1 ${INK} "${PRODUCTNAME} is ready"
  !insertmacro Line $Under 242 44 $Font2 ${DIM} "Version ${VERSION}"
  !insertmacro Button "open.bmp" "Open ${PRODUCTNAME}" OpenIt
  ${IfNot} ${FileExists} "$DESKTOP\${PRODUCTNAME}.lnk"
    !insertmacro Line $Extra 358 24 $Font2 ${DIM} "Add a desktop shortcut"
    ${NSD_OnClick} $Extra AddShortcut
  ${EndIf}
  nsDialogs::Show
FunctionEnd

Function AddShortcut
  Pop $0
  Call CreateOrUpdateDesktopShortcut
  ${NSD_SetText} $Extra "The shortcut is on your desktop"
FunctionEnd

Function OpenIt
  Pop $0
  Call RunMainBinary
  ; the next page after the last one: the installer ends
  SendMessage $HWNDPARENT 0x408 1 0
FunctionEnd
