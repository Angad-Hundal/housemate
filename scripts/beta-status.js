const fs = require('node:fs');

const reportPath = process.argv[2];
if (!reportPath) {
  console.error('Usage: node scripts/beta-status.js <beta-report.json>');
  process.exit(1);
}

const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
const householdCount = Number(report.householdCount || 0);
const activeHouseholds = Number(report.householdsWithTwoActiveMembers || 0);
const androidTesters = Number(report.androidTestersActive14Days || 0);
const openSecurityBugs = Number(report.openSecurityBugs || 0);
const openBalanceBugs = Number(report.openBalanceBugs || 0);

const targetMet = householdCount > 0 && activeHouseholds * 2 >= householdCount;
const androidGateMet = androidTesters >= 12;
const noBlockingBugs = openSecurityBugs === 0 && openBalanceBugs === 0;

console.log(JSON.stringify({
  householdCount,
  activeHouseholds,
  week4TargetMet: targetMet,
  androidTestersActive14Days: androidTesters,
  androidProductionGateMet: androidGateMet,
  openSecurityBugs,
  openBalanceBugs,
  betaExitReady: targetMet && androidGateMet && noBlockingBugs,
}, null, 2));

if (!targetMet || !androidGateMet || !noBlockingBugs) process.exitCode = 2;
