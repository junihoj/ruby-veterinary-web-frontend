import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const vendoredSpec = resolve(root, "contracts", "openapi.json");
const generatedTypes = resolve(root, "src", "types", "api", "openapi.d.ts");
const cli = resolve(root, "node_modules", "openapi-typescript", "bin", "cli.js");

async function downloadSpec(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to fetch OpenAPI spec from ${url}: ${response.status}`);
  }
  const text = await response.text();
  JSON.parse(text);
  return text;
}

async function syncSpec() {
  const explicitPath = process.env.OPENAPI_SPEC_PATH;
  const siblingDocs = resolve(root, "..", "ruby-veterinary-docs", "openapi", "openapi.json");
  const sourcePath = explicitPath ? resolve(explicitPath) : siblingDocs;

  mkdirSync(dirname(vendoredSpec), { recursive: true });

  if (existsSync(sourcePath)) {
    copyFileSync(sourcePath, vendoredSpec);
    console.log(`Vendored OpenAPI spec from ${sourcePath}`);
    return;
  }

  if (process.env.OPENAPI_SPEC_URL) {
    const text = await downloadSpec(process.env.OPENAPI_SPEC_URL);
    writeFileSync(vendoredSpec, text, "utf8");
    console.log(`Vendored OpenAPI spec from ${process.env.OPENAPI_SPEC_URL}`);
    return;
  }

  if (existsSync(vendoredSpec)) {
    console.log("No sibling docs spec found; regenerating types from existing vendored spec.");
    return;
  }

  throw new Error(
    "No OpenAPI source found. Set OPENAPI_SPEC_PATH or OPENAPI_SPEC_URL, or check out ruby-veterinary-docs beside this repo.",
  );
}

function generateTypes(outputPath) {
  const result = spawnSync(
    process.execPath,
    [cli, vendoredSpec, "--output", outputPath],
    { cwd: root, encoding: "utf8" },
  );
  if (result.status !== 0) {
    process.stderr.write(result.stderr ?? "");
    process.stdout.write(result.stdout ?? "");
    throw new Error("openapi-typescript generation failed.");
  }
}

function normalize(text) {
  return text.replace(/\r\n/g, "\n");
}

await syncSpec();
mkdirSync(dirname(generatedTypes), { recursive: true });
generateTypes(generatedTypes);

const generated = readFileSync(generatedTypes, "utf8");
if (normalize(generated).length === 0) {
  throw new Error("Generated OpenAPI types are empty.");
}
console.log("Generated src/types/api/openapi.d.ts");
