import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const CANDIDATES_DARWIN = [
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
];

const CANDIDATES_LINUX = [
  "google-chrome",
  "google-chrome-stable",
  "chromium",
  "chromium-browser",
  "microsoft-edge",
];

function which(bin) {
  try {
    const out = execFileSync("which", [bin], { stdio: ["ignore", "pipe", "ignore"] })
      .toString()
      .trim();
    return out || null;
  } catch {
    return null;
  }
}

export function findBrowser() {
  if (process.env.CHROME_BIN && fs.existsSync(process.env.CHROME_BIN)) {
    return process.env.CHROME_BIN;
  }

  if (process.platform === "darwin") {
    for (const p of CANDIDATES_DARWIN) {
      if (fs.existsSync(p)) return p;
    }
  } else if (process.platform === "win32") {
    const roots = [
      process.env.PROGRAMFILES,
      process.env["PROGRAMFILES(X86)"],
      process.env.LOCALAPPDATA,
    ].filter(Boolean);
    const suffixes = [
      path.join("Google", "Chrome", "Application", "chrome.exe"),
      path.join("Microsoft", "Edge", "Application", "msedge.exe"),
      path.join("Chromium", "Application", "chrome.exe"),
    ];
    for (const root of roots) {
      for (const suf of suffixes) {
        const candidate = path.join(root, suf);
        if (fs.existsSync(candidate)) return candidate;
      }
    }
  } else {
    for (const bin of CANDIDATES_LINUX) {
      const resolved = which(bin);
      if (resolved) return resolved;
    }
  }

  throw new Error(
    "Chrome/Chromium/Edge not found. Install Google Chrome or set CHROME_BIN to the executable path."
  );
}
