import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import process from "node:process";

const demoDataDir = resolve(process.cwd(), ".meta-minds-demo");
if (!existsSync(resolve(demoDataDir, "portal.sqlite"))) {
  throw new Error("Demo accounts are not set up yet. Run `npm run demo:setup` first.");
}

const demo = spawn(process.execPath, ["dev.mjs"], {
  cwd: process.cwd(),
  env: {
    ...process.env,
    DATA_DIR: demoDataDir,
    NODE_ENV: "development",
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
