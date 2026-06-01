# Cloudflare Sandbox Terminal Minimal Repro

This repository is a minimal reproduction for a local Cloudflare Containers / Sandbox terminal startup failure.

It was branched from `047bd995388179679ba9577c2072a78d38b333f9` and intentionally keeps only a small React page, one Worker WebSocket route, and one Sandbox container.

## What This Repro Contains

- `src/worker/index.ts`: exports the official `Sandbox` Durable Object class and proxies `/api/terminal` to `sandbox.getSession("terminal").terminal(request)`.
- `src/react-app/App.tsx`: opens a native WebSocket to `/api/terminal` and sends a simple shell command.
- `Dockerfile`: extends only `docker.io/cloudflare/sandbox:0.10.2` and exposes port `3000`.
- `wrangler.json`: configures one container, one Durable Object binding, and static assets.

## Versions

- `@cloudflare/sandbox`: `0.10.2`
- `@cloudflare/vite-plugin`: `1.39.0`
- `wrangler`: `4.95.0`
- `vite`: `6.4.1`
- Docker observed locally: `29.5.1`

## Run

```bash
bun install
bun run dev --host 127.0.0.1
```

Open `http://127.0.0.1:5173` and click `Connect`, or use this direct WebSocket check:

```bash
bun --eval '
const ws = new WebSocket("ws://127.0.0.1:5173/api/terminal");
ws.binaryType = "arraybuffer";
ws.onopen = () => setTimeout(() => ws.send(new TextEncoder().encode("echo minimal-ws\\r")), 500);
ws.onmessage = (event) => console.log(typeof event.data === "string" ? event.data : new TextDecoder().decode(event.data));
ws.onerror = (event) => console.log("error", event.message ?? event.type);
ws.onclose = (event) => console.log("close", event.code, event.reason);
setTimeout(() => process.exit(0), 30000);
'
```

## Observed Local Result

The minimal repro still triggers the same local container startup failure:

```text
Error checking if container is ready: The operation was aborted
e = kj/timer.c++:30: overloaded: operation timed out
Error: Container failed to start
```

The WebSocket client sees:

```text
error WebSocket connection to 'ws://127.0.0.1:5173/api/terminal' failed: Connection ended
close 1006 Connection ended
```

Docker events show only the `cloudflare/proxy-everything` sidecar being created and started. No `cloudflare-dev/sandbox:<tag>` application container create/start event was observed before the readiness timeout.

## Notes

This repro does not define any custom `outboundByHost` handler and does not export `ContainerProxy` from the Worker entry. The only terminal path is the official Sandbox SDK terminal call.
