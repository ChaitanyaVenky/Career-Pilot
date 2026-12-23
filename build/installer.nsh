!macro customUnInstall
  MessageBox MB_YESNO|MB_ICONQUESTION "Do you also want to delete your saved Career Pilot data (resumes, tailored cover letters, jobs, and settings in %APPDATA%\careerpilot\data)?" IDYES remove_data IDNO keep_data
  remove_data:
    RMDir /r "$APPDATA\careerpilot\data"
  keep_data:
!macroend
