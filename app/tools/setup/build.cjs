const { execFileSync } = require('node:child_process');
const path = require('node:path');

// Windows desktop builds only. Keep the helper out of the installed app.
function build() {
  const framework = path.join(process.env.WINDIR, 'Microsoft.NET/Framework64/v4.0.30319');
  const refs = ['PresentationCore', 'PresentationFramework', 'WindowsBase']
    .map(name => '/reference:' + path.join(framework, 'WPF', name + '.dll'));
  const resources = ['hello', 'explore', 'open'].map(name => '/resource:public/assets/loading/' + name + '.png,' + name);
  execFileSync(path.join(framework, 'csc.exe'), [
    '/utf8output', '/nologo', '/target:winexe', '/codepage:65001', '/optimize+', '/reference:System.Xaml.dll',
    ...refs, ...resources, '/resource:tools/setup/Setup.xaml,layout',
    '/resource:public/assets/brand/unavi-logo-v1.svg,logo',
    '/resource:src/assets/icons/folder.svg,folder', '/resource:src/assets/icons/check.svg,check',
    '/out:build/GilkongSetup.exe', path.join(__dirname, 'Setup.cs')
  ], { cwd: path.resolve(__dirname, '../..'), stdio: 'inherit' });
}

module.exports = async context => {
  if (context.electronPlatformName === 'win32') build();
};
if (require.main === module) build();
