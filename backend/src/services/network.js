import { execFile } from "node:child_process";
import os from "node:os";
import { promisify } from "node:util";
import { env } from "../config/env.js";

const run = promisify(execFile);

// "Home Wi-Fi only": a request from another device is let in only when this
// computer is on the home router's network right now (its MAC address matches
// HOME_ROUTER_MAC) and the device has a private home-network address. Looked up
// at most every 30 seconds.

let cache = { at: 0, mac: null };

/** macOS normalises "dc:51:93:9:5e:82" style addresses; make both sides comparable. */
export function normaliseMac(mac) {
  return String(mac ?? "")
    .toLowerCase()
    .split(":")
    .map((part) => part.padStart(2, "0"))
    .join(":");
}

async function readRouterMac() {
  const { stdout: route } = await run("route", ["-n", "get", "default"], { timeout: 3000 });
  const gateway = /gateway:\s*(\S+)/.exec(route)?.[1];
  if (!gateway) return null;
  const { stdout: arp } = await run("arp", ["-n", gateway], { timeout: 3000 });
  const mac = /at\s+([0-9a-f:]+)/i.exec(arp)?.[1];
  return mac ? normaliseMac(mac) : null;
}

let reader = readRouterMac;

/** Tests only: replace how the router's address is read. */
export function setRouterMacReader(fn) {
  reader = fn;
  cache = { at: 0, mac: null };
}

export async function currentRouterMac() {
  if (Date.now() - cache.at < 30_000) return cache.mac;
  const mac = await reader().catch(() => null);
  cache = { at: Date.now(), mac };
  return mac;
}

export async function onHomeNetwork() {
  if (!env.homeRouterMac) return false;
  return (await currentRouterMac()) === normaliseMac(env.homeRouterMac);
}

export function isLoopback(ip) {
  return ip === "127.0.0.1" || ip === "::1" || ip === "::ffff:127.0.0.1";
}

/** 10.x, 172.16–31.x, 192.168.x, and IPv6 link-local / unique-local addresses. */
export function isPrivate(ip) {
  const v4 = String(ip).replace(/^::ffff:/, "");
  const m = /^(\d+)\.(\d+)\.\d+\.\d+$/.exec(v4);
  if (m) {
    const [a, b] = [Number(m[1]), Number(m[2])];
    return a === 10 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31);
  }
  return /^(fe80:|fc|fd)/i.test(ip);
}

/** This computer's address on the home network, for "open this on your phone". */
export function lanAddress() {
  for (const list of Object.values(os.networkInterfaces())) {
    for (const a of list ?? []) {
      if (a.family === "IPv4" && !a.internal && isPrivate(a.address)) return a.address;
    }
  }
  return null;
}
