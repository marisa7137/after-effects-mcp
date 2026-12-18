// install-bridge.js
// Script to install the After Effects MCP Bridge to the ScriptUI Panels folder
import { execSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';

// ES Modules replacement for __dirname
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load local .env file if present (without overriding existing process.env values)
function loadEnvFile(envPath) {
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex === -1) continue;
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (key && process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

loadEnvFile(path.join(__dirname, '.env'));

// Detect platform
const isMac = process.platform === 'darwin';
const isWindows = process.platform === 'win32';

// Possible After Effects installation paths (common locations)
const possiblePaths = isMac
  ? [
      '/Applications/Adobe After Effects 2026',
      '/Applications/Adobe After Effects 2025',
      '/Applications/Adobe After Effects 2024',
      '/Applications/Adobe After Effects 2023',
      '/Applications/Adobe After Effects 2022',
      '/Applications/Adobe After Effects 2021'
    ]
  : [
      'C:\\Program Files\\Adobe\\Adobe After Effects 2026',
      'C:\\Program Files\\Adobe\\Adobe After Effects 2025',
      'C:\\Program Files\\Adobe\\Adobe After Effects 2024',
      'C:\\Program Files\\Adobe\\Adobe After Effects 2023',
      'C:\\Program Files\\Adobe\\Adobe After Effects 2022',
      'C:\\Program Files\\Adobe\\Adobe After Effects 2021'
    ];

// Find valid After Effects installation (prefer AE_INSTALL_DIR env var if set)
let afterEffectsPath = null;
const envPath = process.env.AE_INSTALL_DIR || process.env.AFTER_EFFECTS_PATH;
if (envPath) {
  if (fs.existsSync(envPath)) {
    afterEffectsPath = envPath;
    console.log(`Using After Effects directory from environment: ${afterEffectsPath}`);
  } else {
    console.error(`Error: AE_INSTALL_DIR path does not exist: ${envPath}`);
    process.exit(1);
  }
} else {
  for (const testPath of possiblePaths) {
    if (fs.existsSync(testPath)) {
      afterEffectsPath = testPath;
      break;
    }
  }
}

if (!afterEffectsPath) {
  console.error('Error: Could not find After Effects installation.');
  console.error('Please manually copy the bridge script to your After Effects ScriptUI Panels folder.');
  console.error('Source: build/scripts/mcp-bridge-auto.jsx');
  if (isMac) {
    console.error('Target: /Applications/Adobe After Effects [VERSION]/Scripts/ScriptUI Panels/');
  } else {
    console.error('Target: C:\\Program Files\\Adobe\\Adobe After Effects [VERSION]\\Support Files\\Scripts\\ScriptUI Panels\\');
  }
  process.exit(1);
}

// Define source and destination paths
const sourceScript = path.join(__dirname, 'build', 'scripts', 'mcp-bridge-auto.jsx');
const destinationFolder = isMac
  ? path.join(afterEffectsPath, 'Scripts', 'ScriptUI Panels')
  : path.join(afterEffectsPath, 'Support Files', 'Scripts', 'ScriptUI Panels');
const destinationScript = path.join(destinationFolder, 'mcp-bridge-auto.jsx');

// Ensure source script exists
if (!fs.existsSync(sourceScript)) {
  console.error(`Error: Source script not found at ${sourceScript}`);
  console.error('Please run "npm run build" first to generate the script.');
  process.exit(1);
}

// Create destination folder if it doesn't exist
if (!fs.existsSync(destinationFolder)) {
  try {
    fs.mkdirSync(destinationFolder, { recursive: true });
  } catch (error) {
    console.error(`Error creating destination folder: ${error.message}`);
    console.error('You may need administrative privileges to install the script.');
    process.exit(1);
  }
}

// Warn if src script is newer than build script
const srcScript = path.join(__dirname, 'src', 'scripts', 'mcp-bridge-auto.jsx');
if (fs.existsSync(srcScript) && fs.statSync(srcScript).mtimeMs > fs.statSync(sourceScript).mtimeMs) {
  console.warn('Warning: src/scripts/mcp-bridge-auto.jsx is newer than build/scripts/mcp-bridge-auto.jsx.');
  console.warn('Run "npm run build" first if you want your latest source edits installed.');
}

// Copy the script
try {
  console.log(`Installing bridge script to ${destinationScript}...`);

  if (isMac) {
    // On Mac, try direct copy first, then sudo if needed
    try {
      fs.copyFileSync(sourceScript, destinationScript);
    } catch {
      // If direct copy fails, try with sudo
      execSync(`sudo cp "${sourceScript}" "${destinationScript}"`, { stdio: 'inherit' });
    }
  } else {
    // On Windows, try direct copy first (avoids UAC if the folder is writable)
    try {
      fs.copyFileSync(sourceScript, destinationScript);
    } catch {
      // Fall back to elevated PowerShell using -EncodedCommand so spaces and (x86) never break quoting
      const psCopy = `Copy-Item -LiteralPath '${sourceScript.replace(/'/g, "''")}' -Destination '${destinationScript.replace(/'/g, "''")}' -Force`;
      const encoded = Buffer.from(psCopy, 'utf16le').toString('base64');
      const elevateScript = `$p = Start-Process PowerShell -Verb RunAs -Wait -PassThru -ArgumentList '-NoProfile','-EncodedCommand','${encoded}'; exit $p.ExitCode`;
      const encodedElevate = Buffer.from(elevateScript, 'utf16le').toString('base64');
      execSync(`powershell -NoProfile -EncodedCommand ${encodedElevate}`, { stdio: 'inherit' });
    }
  }

  console.log('Bridge script installed successfully!');
  console.log('\nImportant next steps:');
  console.log('1. Open After Effects');
  if (isMac) {
    console.log('2. Go to After Effects > Settings > Scripting & Expressions');
  } else {
    console.log('2. Go to Edit > Preferences > Scripting & Expressions');
  }
  console.log('3. Enable "Allow Scripts to Write Files and Access Network"');
  console.log('4. Restart After Effects');
  console.log('5. Open the bridge panel: Window > mcp-bridge-auto.jsx');
} catch (error) {
  console.error(`Error installing script: ${error.message}`);
  console.error('\nPlease try manual installation:');
  console.error(`1. Copy: ${sourceScript}`);
  console.error(`2. To: ${destinationScript}`);
  if (isMac) {
    console.error('3. You may need to run with sudo or copy manually via Finder');
  } else {
    console.error('3. You may need to run as administrator or use File Explorer with admin rights');
  }
  process.exit(1);
} 