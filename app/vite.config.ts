import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import os from "node:os";

function getPreferredLanIp(): string | undefined {
  const envHost = process.env.VITE_OPEN_HOST;
  if (envHost) return envHost;

  const excludedIfaces = [
    "lo",
    "docker",
    "br-",
    "veth",
    "vmnet",
    "vboxnet",
    "utun",
    "tap",
    "wg",
    "zt",
  ];

  const candidates: string[] = [];
  for (const [ifaceName, infos] of Object.entries(os.networkInterfaces())) {
    if (!infos) continue;
    const lowerName = ifaceName.toLowerCase();
    if (excludedIfaces.some((p) => lowerName === p || lowerName.startsWith(p))) continue;

    for (const info of infos) {
      if (!info || info.internal) continue;
      const family = typeof info.family === "string" ? info.family : info.family === 4 ? "IPv4" : "IPv6";
      if (family !== "IPv4") continue;
      if (info.address.startsWith("169.254.")) continue;
      candidates.push(info.address);
    }
  }

  if (candidates.length === 0) return undefined;

  const score = (ip: string) => {
    if (ip.startsWith("10.")) return 0;
    if (ip.startsWith("192.168.")) return 1;
    const match = ip.match(/^172\.(\d+)\./);
    if (match) {
      const secondOctet = Number(match[1]);
      if (secondOctet >= 16 && secondOctet <= 31) return 2;
    }
    return 3;
  };

  candidates.sort((a, b) => score(a) - score(b) || a.localeCompare(b));
  return candidates[0];
}

const devPort = 5173;
const devOpen =
  process.env.VITE_OPEN_URL ??
  (() => {
    const ip = getPreferredLanIp();
    return ip ? `http://${ip}:${devPort}/` : true;
  })();

export default defineConfig({
  plugins: [react()],
  optimizeDeps: {
    exclude: ["lucide-react"],
  },
  server: {
    host: true, // allows LAN access
    port: devPort,
    open: devOpen,
  },
});
