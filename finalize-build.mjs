// Stamp module-type markers so Node resolves each build correctly:
// the root package.json has no "type", so dist/esm needs an explicit marker.
import { writeFileSync } from 'node:fs';

writeFileSync('dist/cjs/package.json', JSON.stringify({ type: 'commonjs' }) + '\n');
writeFileSync('dist/esm/package.json', JSON.stringify({ type: 'module' }) + '\n');
console.log('dual-build markers written');
