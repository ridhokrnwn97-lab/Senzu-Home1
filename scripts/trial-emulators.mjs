// Starts the local Firebase emulators (Firestore 8187 + Auth 9099) for the demo project.
// Java is required by the Firestore emulator; it is resolved from JAVA_HOME, PATH, or
// %LOCALAPPDATA%\senzu-trial\jdk-* (portable JRE downloaded for this workspace).
import { spawn } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';

function findJava() {
  const home = process.env.JAVA_HOME;
  if (home && existsSync(path.join(home, 'bin', 'java.exe'))) return path.join(home, 'bin', 'java.exe');
  const portableRoot = path.join(process.env.LOCALAPPDATA || '', 'senzu-trial');
  if (existsSync(portableRoot)) {
    for (const dir of readdirSync(portableRoot)) {
      const candidate = path.join(portableRoot, dir, 'bin', 'java.exe');
      if (existsSync(candidate)) return candidate;
    }
  }
  return null;
}

const java = findJava();
if (!java) {
  console.error('[trial] java not found. Install a JRE 11+ or set JAVA_HOME. The Firestore emulator needs it.');
  process.exit(1);
}

const firebaseCli = path.join(process.cwd(), 'tests', 'payment', 'node_modules', 'firebase-tools', 'lib', 'bin', 'firebase.js');
if (!existsSync(firebaseCli)) {
  console.error('[trial] firebase-tools missing. Run: npm.cmd --prefix tests/payment install --ignore-scripts --package-lock=false');
  process.exit(1);
}

const javaBin = path.dirname(java);
const child = spawn(process.execPath, [firebaseCli, 'emulators:start', '--only', 'firestore,auth', '--config', 'firebase.trial.json', '--project', 'demo-senzu-trial'], {
  stdio: 'inherit',
  env: { ...process.env, JAVA_HOME: path.dirname(javaBin), PATH: `${javaBin};${process.env.PATH}` },
});
child.on('exit', code => process.exit(code ?? 0));
