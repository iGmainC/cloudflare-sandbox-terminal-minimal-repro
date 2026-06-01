import { FormEvent, useCallback, useMemo, useRef, useState } from "react";
import "./App.css";

/** 终端连接状态。 */
type TerminalState = "idle" | "connecting" | "connected" | "closed" | "error";

/** WebSocket 文本编码器，复用实例避免每次发送都重新创建。 */
const ENCODER = new TextEncoder();

/** WebSocket 二进制输出解码器，复用实例保留流式解码语义。 */
const DECODER = new TextDecoder();

/**
 * 根据当前页面 origin 构造终端 WebSocket URL。
 * @returns Worker 终端 WebSocket 地址
 */
function buildTerminalUrl(): string {
	const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
	return `${protocol}//${window.location.host}/api/terminal`;
}

/**
 * 最小 Sandbox 终端复现页面。
 * @returns 终端控制页面
 */
function App() {
	const socketRef = useRef<WebSocket | null>(null);
	const [state, setState] = useState<TerminalState>("idle");
	const [output, setOutput] = useState("未连接。点击 Connect 后会触发 Sandbox terminal。\n");
	const [command, setCommand] = useState("echo minimal-terminal");

	const terminalUrl = useMemo(() => buildTerminalUrl(), []);

	/** 写入页面输出区域。 */
	const appendOutput = useCallback((text: string) => {
		setOutput((current) => `${current}${text}`);
	}, []);

	/** 建立到 Worker `/api/terminal` 的 WebSocket 连接。 */
	const connect = useCallback(() => {
		socketRef.current?.close();
		setState("connecting");
		appendOutput(`\n[connect] ${terminalUrl}\n`);

		const socket = new WebSocket(terminalUrl);
		socket.binaryType = "arraybuffer";
		socketRef.current = socket;

		socket.addEventListener("open", () => {
			setState("connected");
			appendOutput("[socket] open\n");
		});

		socket.addEventListener("message", (event) => {
			if (typeof event.data === "string") {
				appendOutput(`[control] ${event.data}\n`);
				return;
			}
			// Sandbox PTY 输出是二进制 UTF-8 帧，直接解码展示 ANSI 原文。
			appendOutput(DECODER.decode(event.data));
		});

		socket.addEventListener("error", () => {
			setState("error");
			appendOutput("[socket] error\n");
		});

		socket.addEventListener("close", (event) => {
			setState((current) => (current === "error" ? current : "closed"));
			appendOutput(`[socket] close code=${event.code} reason=${event.reason || "-"}\n`);
		});
	}, [appendOutput, terminalUrl]);

	/**
	 * 向 PTY 发送命令。
	 * @param event 表单提交事件
	 */
	const sendCommand = useCallback(
		(event: FormEvent<HTMLFormElement>) => {
			event.preventDefault();
			const socket = socketRef.current;
			if (!socket || socket.readyState !== WebSocket.OPEN) {
				appendOutput("[send] WebSocket is not open\n");
				return;
			}
			// PTY 需要回车触发 shell 执行。
			socket.send(ENCODER.encode(`${command}\r`));
		},
		[appendOutput, command],
	);

	return (
		<main className="app-shell">
			<header className="toolbar">
				<div>
					<h1>Sandbox Terminal Minimal Repro</h1>
					<p>{terminalUrl}</p>
				</div>
				<span data-state={state}>{state}</span>
			</header>

			<div className="actions">
				<button type="button" onClick={connect}>
					Connect
				</button>
				<button
					type="button"
					onClick={() => {
						socketRef.current?.close();
					}}
				>
					Close
				</button>
				<button type="button" onClick={() => setOutput("")}>
					Clear
				</button>
			</div>

			<form className="command-row" onSubmit={sendCommand}>
				<input
					value={command}
					onChange={(event) => setCommand(event.currentTarget.value)}
					placeholder="echo hello"
				/>
				<button type="submit">Send</button>
			</form>

			<pre className="terminal-output">{output}</pre>
		</main>
	);
}

export default App;
