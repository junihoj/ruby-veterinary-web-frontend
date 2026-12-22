import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const vendoredSpec = resolve(root, "contracts", "openapi.json");
const generatedTypes = resolve(root, "src", "types", "api", "openapi.d.ts");
const cli = resolve(root, "node_modules", "openapi-typescript", "bin", "cli.js");

if (!existsSync(vendoredSpec)) {
  console.error("Missing contracts/openapi.json. Run `pnpm contract:sync`.");
  process.exit(1);
}
if (!existsSync(generatedTypes)) {
  console.error("Missing src/types/api/openapi.d.ts. Run `pnpm contract:sync`.");
  process.exit(1);
}

const tempDir = mkdtempSync(join(tmpdir(), "rv-openapi-"));
const freshTypes = join(tempDir, "openapi.d.ts");

try {
  const result = spawnSync(
    process.execPath,
    [cli, vendoredSpec, "--output", freshTypes],
    { cwd: root, encoding: "utf8" },
  );
  if (result.status !== 0) {
    process.stderr.write(result.stderr ?? "");
    process.stdout.write(result.stdout ?? "");
    process.exit(1);
  }

  const normalize = (text) => text.replace(/\r\n/g, "\n");
  const expected = normalize(readFileSync(generatedTypes, "utf8"));
  const actual = normalize(readFileSync(freshTypes, "utf8"));

  if (expected !== actual) {
    console.error(
      "Generated OpenAPI types are out of date with contracts/openapi.json. Run `pnpm contract:sync` and commit the result.",
    );
    process.exit(1);
  }
  console.log("OpenAPI types match contracts/openapi.json");
} finally {
  rmSync(tempDir, { recursive: true, force: true });
}
