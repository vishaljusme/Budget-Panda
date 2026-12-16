// Keep account initialization behind a secure origin. HTTP on a local network
// can serve the device-only group screen for testing.
export function workspaceTransport(href) {
  const url = new URL(href);
  const host = url.hostname;
  const ipv4 = /^(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(host);
  const loopback = host === "localhost" || host === "[::1]" || (ipv4 && Number(ipv4[1]) === 127);
  if (url.protocol === "https:" || (url.protocol === "http:" && loopback)) return "accounts";
  if (url.protocol === "http:" && ipv4) {
    const first = Number(ipv4[1]), second = Number(ipv4[2]);
    if (first === 10 || (first === 172 && second >= 16 && second <= 31) || (first === 192 && second === 168)) {
      return "local";
    }
  }
  return "blocked";
}
