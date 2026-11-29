import { spawn } from "node:child_process";
import { setTimeout as pause } from "node:timers/promises";

const base = "http://127.0.0.1:3071";
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", "3071"], {
  env: { ...process.env, DEMO_MODE: "true" },
  stdio: "inherit",
  windowsHide: true,
});
async function run(script) {
  const child = spawn(process.execPath, [script, base], { stdio: "inherit", windowsHide: true });
  const code = await new Promise((resolve, reject) => {
    child.once("error", reject);
    child.once("exit", resolve);
  });
  if (code !== 0) throw new Error(`${script} exited with ${code}`);
}
try {
  let ready = false;
  for (let attempt = 0; attempt < 45 && server.exitCode === null; attempt++) {
    try {
      ready = (await fetch(`${base}/api/health`, { signal: AbortSignal.timeout(1000) })).ok;
      if (ready) break;
    } catch {
      // The server may still be starting.
    }
    await pause(1000);
  }
  if (!ready) throw new Error("Production server did not answer on 127.0.0.1:3071");
  await run("scripts/smoke.mjs");
  if (process.argv.includes("--browser")) await run("scripts/browser-demo.cjs");
} finally {
  server.kill();
}
