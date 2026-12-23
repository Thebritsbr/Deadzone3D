[Setup]
AppId={{B41C7D92-6E38-4F15-A2D0-9C8E5F3A1D47}}
AppName=Deadzone3D
AppPublisher=Lume Studio INC
AppVersion=1.2.14
AppComments=Deadzone3D - full 3D edition
AppCopyright=Lume Studio INC
SetupIconFile=..\assets\icon.ico
DefaultDirName={localappdata}\Deadzone3D
DefaultGroupName=Deadzone3D
DisableWelcomePage=yes
DisableDirPage=no
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
OutputDir=..\dist
OutputBaseFilename=DeadzoneSetup_v1.2.14-atualizado
Compression=lzma2
SolidCompression=yes
WizardStyle=modern

[Messages]
WizardPreparing=Preparing Deadzone3D installation...

[Languages]
Name: english; MessagesFile: compiler:Default.isl

[Files]
Source: "..\dist\win-unpacked\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{group}\Deadzone3D"; Filename: "{app}\Deadzone3D.exe"; WorkingDir: "{app}"; IconFilename: "{app}\Deadzone3D.exe"
Name: "{userdesktop}\Deadzone3D"; Filename: "{app}\Deadzone3D.exe"; WorkingDir: "{app}"; IconFilename: "{app}\Deadzone3D.exe"

[Run]
Filename: "{app}\Deadzone3D.exe"; Description: "Launch Deadzone3D"; Flags: postinstall nowait
