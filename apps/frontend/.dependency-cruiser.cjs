/** Dependencies point inward: `shared` knows no feature, no file imports itself through a cycle, production code never imports a test. */
module.exports = {
  forbidden: [
    { name: "no-circular", severity: "error", from: {}, to: { circular: true } },
    { name: "shared-not-to-features", severity: "error", from: { path: "^src/shared" }, to: { path: "^src/features" } },
    { name: "shared-not-to-routes", severity: "error", from: { path: "^src/shared" }, to: { path: "^src/routes" } },
    { name: "features-not-to-routes", severity: "error", from: { path: "^src/features" }, to: { path: "^src/routes" } },
    {
      name: "production-not-to-tests",
      severity: "error",
      from: { path: "^src", pathNot: "\\.test\\.tsx?$|/testing/" },
      to: { path: "\\.test\\.tsx?$" },
    },
  ],
  options: {
    tsConfig: { fileName: "tsconfig.json" },
    doNotFollow: { path: "node_modules" },
    includeOnly: "^src",
    moduleSystems: ["es6"],
  },
};
