import { Hono } from "hono";
import { getSandbox, Sandbox } from "@cloudflare/sandbox";

/** 最小复现使用的固定 Sandbox ID。 */
const MINIMAL_SANDBOX_ID = "minimal-terminal";

/** 最小复现使用的固定终端 session ID。 */
const MINIMAL_TERMINAL_SESSION_ID = "terminal";

/** Worker 运行时绑定。 */
type Bindings = Env & {
	/** Cloudflare Sandbox Durable Object namespace。 */
	Sandbox: DurableObjectNamespace<Sandbox>;
};

const app = new Hono<{ Bindings: Bindings }>();

/**
 * 处理浏览器终端 WebSocket 请求。
 * @param request 浏览器发起的 WebSocket upgrade request
 * @param env Worker 绑定
 * @returns Sandbox terminal WebSocket response
 */
async function handleTerminalRequest(request: Request, env: Bindings): Promise<Response> {
	if (request.headers.get("upgrade")?.toLowerCase() !== "websocket") {
		return Response.json({ error: "WebSocket upgrade required" }, { status: 426 });
	}

	const sandbox = getSandbox(env.Sandbox, MINIMAL_SANDBOX_ID);
	const session = await sandbox.getSession(MINIMAL_TERMINAL_SESSION_ID);
	// 这里直接调用 Sandbox PTY 能力，保持复现链路最短。
	return session.terminal(request, { cols: 100, rows: 28 });
}

app.get("/api/", (c) => c.json({ name: "Sandbox minimal terminal repro" }));
app.get("/api/terminal", (c) => handleTerminalRequest(c.req.raw, c.env));

export default app;
export { Sandbox } from "@cloudflare/sandbox";
