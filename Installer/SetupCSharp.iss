[Setup]
AppId={{7D4A9B21-5C8E-4A13-B6F0-2E1D8F4C9A55}}
AppName=Deadzone3D
AppPublisher=Lume Studio INC
AppVersion=1.2.10
AppComments=Deadzone3D C# edition with MonoGame 3D arena
SetupIconFile=..\CSharp\Assets\DeadzoneIcon.ico
DefaultDirName={localappdata}\Deadzone3D
DefaultGroupName=Deadzone3D
DisableWelcomePage=yes
DisableDirPage=no
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
OutputDir=..\dist
OutputBaseFilename=DeadzoneSetup_v1.2.10
Compression=lzma2
SolidCompression=yes
WizardStyle=modern

[Messages]
WizardPreparing=Preparing Deadzone3D installation...

[Languages]
Name: english; MessagesFile: compiler:Default.isl

[Files]
Source: "..\dist-csharp\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{group}\Deadzone3D"; Filename: "{app}\Deadzone3DApp.exe"; WorkingDir: "{app}"; IconFilename: "{app}\Deadzone3DApp.exe"
Name: "{userdesktop}\Deadzone3D"; Filename: "{app}\Deadzone3DApp.exe"; WorkingDir: "{app}"; IconFilename: "{app}\Deadzone3DApp.exe"

[Run]
Filename: "{app}\Deadzone3DApp.exe"; Description: "Launch Deadzone3D"; Flags: postinstall nowait
