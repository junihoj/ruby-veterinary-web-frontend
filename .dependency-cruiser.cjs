const fs = require("node:fs");
const path = require("node:path");

const featuresDir = path.join(__dirname, "src", "features");
const features = fs.existsSync(featuresDir)
  ? fs
      .readdirSync(featuresDir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
  : [];

const SERVER_TARGETS =
  "^src/(features/[^/]+/(server\\.ts$|api/server/)|shared/api/server/|shared/config/env\\.server\\.ts$|shared/lib/(csrf|client-ip|request-id)\\.ts$)";

const featureRules = features.flatMap((feature) => [
  {
    name: `feature-${feature}-public-entry`,
    severity: "error",
    comment: `Import ${feature} only through index.ts (client-safe) or server.ts (server-only).`,
    from: { pathNot: `^src/features/${feature}/` },
    to: {
      path: `^src/features/${feature}/(?!index\\.ts$|server\\.ts$).+$`,
    },
  },
  {
    name: `feature-${feature}-client-no-server`,
    severity: "error",
    comment: `${feature} client-safe modules must not import server-only modules.`,
    from: {
      path: `^src/features/${feature}/(index\\.ts$|api/(schemas|client)\\.ts$|hooks/|components/|types/)`,
    },
    to: { path: SERVER_TARGETS },
  },
]);

module.exports = {
  forbidden: [
    {
      name: "no-circular",
      severity: "error",
      comment:
        "Circular dependencies (including feature-level cycles) are always errors.",
      from: {},
      to: { circular: true },
    },
    {
      name: "shared-no-features",
      severity: "error",
      comment:
        "shared/ must stay feature-agnostic; extract composition to the app layer or invert dependencies.",
      from: { path: "^src/shared/" },
      to: { path: "^src/features/" },
    },
    {
      name: "features-no-app",
      severity: "error",
      comment: "Features must not import the Next.js app layer (routes/shells).",
      from: { path: "^src/features/" },
      to: { path: "^src/app/" },
    },
    {
      name: "route-handlers-thin-server-entry",
      severity: "error",
      comment:
        "src/app/api routes re-export feature server entries only, never client-safe feature entries.",
      from: { path: "^src/app/api/" },
      to: { path: "^src/features/[^/]+/index\\.ts$" },
    },
    {
      name: "shared-client-no-server",
      severity: "error",
      comment:
        "Shared client-safe modules (UI, providers, hooks, browser API helpers) must not import server modules.",
      from: {
        path: "^src/shared/(components/|providers/|hooks/|utils/|api/(client|errors|query-client)\\.ts$|config/(public-env|clinic|query-keys|security)\\.ts$|lib/(clinic-hours|safe-redirect)\\.ts$)",
      },
      to: { path: SERVER_TARGETS },
    },
    ...featureRules,
  ],
  options: {
    doNotFollow: {
      path: "node_modules",
    },
    tsConfig: {
      fileName: "tsconfig.json",
    },
    tsPreCompilationDeps: "specify",
    exclude: {
      path: "(^|/)(\\.next|node_modules|coverage|out|build|contracts|scripts)/",
    },
  },
};
