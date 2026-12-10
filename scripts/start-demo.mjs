import { spawn, spawnSync } from "node:child_process";
import { resolve } from "node:path";
import process from "node:process";

const demoDataDir = resolve(process.cwd(), ".meta-minds-demo");
const setup = spawnSync(process.execPath, ["--disable-warning=ExperimentalWarning", "scripts/setup-demo-accounts.mjs"], {
  cwd: process.cwd(),
  env: { ...process.env, NODE_ENV: "development" },
  encoding: "utf8",
});
if (setup.error || setup.status !== 0) {
  throw new Error(setup.stderr || setup.error?.message || "Could not prepare the isolated demo accounts.");
}
process.stdout.write(setup.stdout);

const demo = spawn(process.execPath, ["dev.mjs"], {
  cwd: process.cwd(),
  env: {
    ...process.env,
    DATA_DIR: demoDataDir,
    NODE_ENV: "development",
    DEMO_MODE: "true",
    HOST: "127.0.0.1",
    PORT: "3002",
    VITE_PORT: "5174",
    VITE_API_PROXY_TARGET: "http://127.0.0.1:3002",
    APP_URL: "http://localhost:5174",
  },
  stdio: "inherit",
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => demo.kill(signal));
}
demo.on("exit", (code) => process.exit(code ?? 0));
