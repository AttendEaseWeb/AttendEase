// Repeatable bundle-size report. Run after `vite build`.
// Usage: node scripts/bundle-metrics.mjs [assetsDir] [outFile]
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

const dir = process.argv[2] ?? "dist/assets";
const outFile = process.argv[3];

const files = readdirSync(dir)
  .filter((name) => statSync(join(dir, name)).isFile())
  .map((name) => {
    const buf = readFileSync(join(dir, name));
    return { file: name, bytes: buf.length, gzipBytes: gzipSync(buf).length };
  })
  .sort((a, b) => b.bytes - a.bytes);

const totals = files.reduce(
  (acc, f) => ({
    bytes: acc.bytes + f.bytes,
    gzipBytes: acc.gzipBytes + f.gzipBytes,
  }),
  { bytes: 0, gzipBytes: 0 },
);

const report = JSON.stringify(
  { dir, fileCount: files.length, totals, files },
  null,
  2,
);

if (outFile) {
  writeFileSync(outFile, report + "\n");
  console.error(`wrote ${outFile}: ${files.length} files, ${totals.bytes} bytes (${totals.gzipBytes} gzip)`);
} else {
  console.log(report);
}
