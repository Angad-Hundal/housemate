const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const required = [
  ['EAS beta profile', 'eas.json', '"channel": "beta"'],
  ['Beta guide', 'BETA.md', 'Week 4 success target'],
  ['Permission tests', 'supabase/tests/permissions.sql', 'outsider'],
  ['Maestro smoke flow', '.maestro/beta-smoke.yaml', 'launchApp'],
  ['Privacy page', 'site/privacy.html', 'backup'],
  ['Deletion page', 'site/delete-account.html', 'Apple Account'],
];

let failed = false;
for (const [label, relativePath, expectedText] of required) {
  const fullPath = path.join(root, relativePath);
  if (!fs.existsSync(fullPath)) {
    console.error(`Missing: ${label} (${relativePath})`);
    failed = true;
    continue;
  }
  const content = fs.readFileSync(fullPath, 'utf8');
  if (!content.toLowerCase().includes(expectedText.toLowerCase())) {
    console.error(`Missing expected beta content in ${relativePath}: ${expectedText}`);
    failed = true;
  } else {
    console.log(`PASS ${label}`);
  }
}

if (failed) process.exit(1);
