import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const run = (command, args, env = process.env) =>
  execFileSync(command, args, { cwd: new URL("../", import.meta.url), env, stdio: "inherit" });

const list = join(mkdtempSync(join(tmpdir(), "phone-")), "devices.json");
run("xcrun", ["devicectl", "list", "devices", "--quiet", "--json-output", list]);
const phone = JSON.parse(readFileSync(list, "utf8")).result.devices.find(
  ({ hardwareProperties, connectionProperties }) =>
    hardwareProperties.reality === "physical" &&
    hardwareProperties.platform === "iOS" &&
    connectionProperties.tunnelState !== "unavailable",
);
if (!phone) {
  console.error("No iPhone found. Connect it by cable, unlock it, and try again.");
  process.exit(1);
}

const commit = execFileSync("git", ["describe", "--always", "--dirty=+", "--exclude=*"], {
  encoding: "utf8",
}).trim();
const env = {
  ...process.env,
  EXPO_PUBLIC_VARIANT: "dev",
  EXPO_PUBLIC_COMMIT: commit,
  EXPO_PUBLIC_API_URL: "",
};
run("npx", ["expo", "prebuild", "--platform", "ios"], env);
run(
  "npx",
  [
    "expo",
    "run:ios",
    "--configuration",
    "Release",
    "--no-bundler",
    "--device",
    phone.hardwareProperties.udid,
  ],
  env,
);
console.log(`Installed Giulietto Dev ${commit} on ${phone.deviceProperties.name}.`);
