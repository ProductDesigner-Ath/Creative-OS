// OS-local transport only. Script paths originate in the bridge's own journal.
export function launchSpec(scriptPath, {platform=process.platform, env=process.env}={}) {
  if(platform==='darwin') return {
    executable:'/usr/bin/osascript',
    args:['-e', `on run argv
set scriptText to read (POSIX file (item 1 of argv)) as «class utf8»
with timeout of 30 seconds
  tell application (item 2 of argv)
    «event miscdosc» scriptText
  end tell
end timeout
end run`, scriptPath, env.AE_APP || '/Applications/Adobe After Effects 2027/Adobe After Effects 2027.app'],
  };
  if(platform==='win32') return {
    executable:env.AE_EXE || 'C:\\Program Files\\Adobe\\Adobe After Effects 2026\\Support Files\\AfterFX.exe',
    args:['-r',scriptPath],
  };
  throw new Error('Direct AE dispatch supports macOS and Windows only.');
}
