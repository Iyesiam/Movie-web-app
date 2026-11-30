import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { env } from "../config/env.js";

const run = promisify(execFile);

// The Wi-Fi networks this Mac has saved, and the password of one of them, read
// from the macOS keychain. Reading a password makes macOS ask the owner, on this
// computer's screen, to allow it; the password itself is only ever hashed.

/** Saved Wi-Fi names, the home router's own first (its name usually ends with the router's last 4 hex digits). */
export async function savedNetworks() {
  const { stdout } = await run("security", ["dump-keychain"], { timeout: 10_000, maxBuffer: 20 * 1024 * 1024 });
  const names = new Set();
  let airport = false;
  for (const line of stdout.split("\n")) {
    if (line.includes('"svce"<blob>="AirPort"')) airport = true;
    else if (line.startsWith("keychain:")) airport = false;
    const acct = /"acct"<blob>="(.*)"$/.exec(line.trim());
    if (acct && airport) names.add(acct[1]);
  }
  // dump-keychain lists attributes before "svce" for some items: collect in a second pass too
  const blocks = stdout.split(/^keychain:/m);
  for (const block of blocks) {
    if (!block.includes('"svce"<blob>="AirPort"')) continue;
    const acct = /"acct"<blob>="([^"]+)"/.exec(block);
    if (acct) names.add(acct[1]);
  }
  const tail = env.homeRouterMac.replace(/:/g, "").slice(-4).toUpperCase();
  const list = [...names].filter((n) => n && !/^Random |^Public |^[0-9A-F:]{17}$/i.test(n)).sort();
  const suggested = tail ? list.filter((n) => n.toUpperCase().includes(tail)) : [];
  return { networks: [...suggested, ...list.filter((n) => !suggested.includes(n))], suggested: suggested[0] ?? null };
}

/** The saved password of one network. macOS shows its "allow" prompt; refusing it throws. */
export async function wifiPassword(network) {
  const { stdout } = await run("security", ["find-generic-password", "-D", "AirPort network password", "-a", network, "-w"], { timeout: 120_000 });
  return stdout.replace(/\n$/, "");
}
