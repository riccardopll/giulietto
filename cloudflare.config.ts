import { bindings, defineConfig, exports } from "cf/config";

export default defineConfig({
  accountId: "5e685011a567671bf6498aa211e42cb4",
  worker: {
    name: "giulietto",
    compatibilityDate: "2026-09-07",
    compatibilityFlags: ["nodejs_compat"],
    entrypoint: "src/server/index.ts",
    workersDev: true,
    previewUrls: false,
    observability: { enabled: true },
    assets: {
      notFoundHandling: "none",
      runWorkerFirst: ["/", "/api/*", "/preview"],
    },
    env: {
      DB: bindings.d1({ name: "giulietto-db", id: "acd32fd2-5cf0-4f21-87af-391265c61e5a" }),
      ROOMS: bindings.durableObject({ worker: "giulietto", exportName: "GameTable" }),
      MATCHMAKER: bindings.durableObject({ worker: "giulietto", exportName: "MatchQueue" }),
      REQUEST_LIMIT: bindings.rateLimit({
        namespace: "1001",
        simple: { limit: 120, period: 60 },
      }),
      CLERK_SECRET_KEY: bindings.secret(),
      ASSETS: bindings.assets(),
    },
    exports: {
      GameTable: exports.durableObject({ storage: "sqlite" }),
      MatchQueue: exports.durableObject({ storage: "sqlite" }),
    },
  },
});
