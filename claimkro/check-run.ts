import { buildDemoRun, demoDetail } from './src/lib/demo/run';
const r = buildDemoRun();
console.log(JSON.stringify(r, null, 1));
console.log('recon rows', demoDetail().reconciliation.length, 'trace', demoDetail().trace.length);
