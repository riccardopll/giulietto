import { generateKeyPairSync } from "node:crypto";
import { readFile } from "node:fs/promises";
import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const LOGIN = { kid: "test", alg: "RS256", use: "sig" };

function clerk(request: { url: string }) {
  const { pathname } = new URL(request.url);
  if (pathname === "/v1/jwks")
    return Response.json({ keys: [{ ...publicKey.export({ format: "jwk" }), ...LOGIN }] });
  const status = { "/v1/users/gone": 404, "/v1/users/down": 500 }[pathname] ?? 200;
  return Response.json(status === 200 ? { object: "user", deleted: true } : { errors: [] }, {
    status,
  });
}

export default defineConfig(async () => {
  const migrations = await readD1Migrations("migrations");
  const site = await readFile("index.html", "utf8");
  return {
    test: {
      restoreMocks: true,
      projects: [
        {
          test: {
            name: "unit",
            environment: "node",
            include: ["tests/unit/**/*.test.ts"],
            setupFiles: ["tests/unit/setup.ts"],
          },
        },
        {
          plugins: [
            cloudflareTest({
              config: true,
              miniflare: {
                bindings: {
                  TEST_MIGRATIONS: migrations,
                  TEST_LOGIN_KEY: JSON.stringify(privateKey.export({ format: "jwk" })),
                  CLERK_SECRET_KEY: "sk_test_none",
                },
                outboundService: clerk,
                serviceBindings: {
                  ASSETS: () =>
                    new Response(site, {
                      headers: {
                        "Content-Type": "text/html; charset=utf-8",
                        "Cache-Control": "public, max-age=60",
                        ETag: '"site-html"',
                        "Content-Length": String(Buffer.byteLength(site)),
                      },
                    }),
                },
              },
            }),
          ],
          test: {
            name: "integration",
            include: ["tests/integration/**/*.test.ts"],
            setupFiles: ["tests/integration/setup.ts"],
            testTimeout: 10_000,
            hookTimeout: 30_000,
          },
        },
      ],
    },
  };
});
