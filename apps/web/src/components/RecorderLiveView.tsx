import { useEffect, useRef, useState } from "react";
import { api, type FileAsset } from "../lib/api";

/**
 * Live view of the recorder's browser (remote recording).
 *
 * The browser runs on the server host; this component shows CDP screencast
 * frames and forwards mouse/keyboard input back over the same WS channel.
 * Coordinates are sent normalized (0..1) and scaled server-side against the
 * frame metadata, so it works at any display size.
 */
export function RecorderLiveView({ sessionId, projectId }: { sessionId: string; projectId?: string }) {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const [status, setStatus] = useState<"connecting" | "live" | "error">("connecting");
  const [frame, setFrame] = useState<string>("");
  const [message, setMessage] = useState<string>("");
  const [zoom, setZoom] = useState<"fit" | "1.5" | "2">("fit");
  const [selectMenu, setSelectMenu] = useState<{
    x: number;
    y: number;
    value: string;
    options: Array<{ value: string; label: string }>;
  } | null>(null);
  const [selectFilter, setSelectFilter] = useState("");
  const [fileMenu, setFileMenu] = useState<{ x: number; y: number } | null>(null);
  const [files, setFiles] = useState<FileAsset[] | null>(null);

  useEffect(() => {
    const proto = window.location.protocol === "https:" ? "wss" : "ws";
    const token = (() => {
      try {
        return localStorage.getItem("vv_token") ?? "dev-user";
      } catch {
        return "dev-user";
      }
    })();
    const ws = new WebSocket(`${proto}://${window.location.host}/ws?token=${encodeURIComponent(token)}&sessionId=${encodeURIComponent(sessionId)}`);
    wsRef.current = ws;

    ws.onopen = () => {
      ws.send(JSON.stringify({ sessionId, stream: "start" }));
    };
    ws.onmessage = (e) => {
      try {
        const msg = JSON.parse(String(e.data)) as {
          event?: string;
          payload?: { data?: string; code?: string; message?: string };
        };
        if (msg.event === "recorder.screencast" && msg.payload?.data) {
          setFrame(`data:image/jpeg;base64,${msg.payload.data}`);
          setStatus("live");
        } else if (msg.event === "recorder.selectOptions") {
          const p = msg.payload as unknown as {
            x: number;
            y: number;
            value: string;
            options: Array<{ value: string; label: string }>;
          };
          if (Array.isArray(p.options) && p.options.length > 0) {
            setSelectFilter("");
            setSelectMenu({ x: p.x, y: p.y, value: p.value, options: p.options });
          }
        } else if (msg.event === "recorder.fileInput") {
          const p = msg.payload as unknown as { x: number; y: number };
          setFileMenu({ x: p.x, y: p.y });
          setFiles(null);
          if (projectId) {
            void api.listFiles(projectId).then(setFiles).catch(() => setFiles([]));
          } else {
            setFiles([]);
          }
        } else if (msg.event === "error") {
          setStatus("error");
          setMessage(msg.payload?.message ?? msg.payload?.code ?? "Live view error");
        }
      } catch {
        /* ignore */
      }
    };
    ws.onerror = () => {
      setStatus("error");
      setMessage("Connection to live view failed");
    };
    ws.onclose = () => {
      setStatus((s) => (s === "live" ? "error" : s));
    };

    return () => {
      try {
        ws.send(JSON.stringify({ sessionId, stream: "stop" }));
      } catch {
        /* already closed */
      }
      ws.close();
      wsRef.current = null;
    };
  }, [sessionId]);

  function send(input: Record<string, unknown>) {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ sessionId, input }));
  }

  function point(e: React.MouseEvent<HTMLImageElement>) {
    const el = imgRef.current;
    if (!el) return { x: 0, y: 0 };
    const r = el.getBoundingClientRect();
    return {
      x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)),
      y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)),
    };
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 text-xs text-slate-500">
        <span className={`inline-block h-2 w-2 rounded-full ${status === "live" ? "bg-green-500" : status === "error" ? "bg-red-500" : "bg-amber-400"}`} />
        {status === "live" ? "Live view — click and type here" : status === "connecting" ? "Connecting to the browser…" : `Live view unavailable${message ? `: ${message}` : ""}`}
        <span className="ml-auto flex items-center gap-1">
          {(["fit", "1.5", "2"] as const).map((z) => (
            <button
              key={z}
              type="button"
              onClick={() => setZoom(z)}
              className={`rounded border px-2 py-0.5 ${zoom === z ? "border-indigo-500 bg-indigo-50 text-indigo-700" : "border-slate-300 text-slate-600 hover:bg-slate-50"}`}
            >
              {z === "fit" ? "Fit" : `${Number(z) * 100}%`}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              const el = boxRef.current;
              if (!el) return;
              if (document.fullscreenElement) void document.exitFullscreen();
              else void el.requestFullscreen?.();
            }}
            className="rounded border border-slate-300 px-2 py-0.5 text-slate-600 hover:bg-slate-50"
          >
            Fullscreen
          </button>
        </span>
      </div>
      <div
        ref={boxRef}
        className="overflow-auto rounded-lg border border-slate-300 bg-slate-900"
        tabIndex={0}
        onKeyDown={(e) => {
          const key = e.key;
          if (key.length === 1) {
            send({ kind: "text", text: key });
          } else {
            send({ kind: "key", type: "keyDown", key, code: e.code, keyCode: e.keyCode });
            send({ kind: "key", type: "keyUp", key, code: e.code, keyCode: e.keyCode });
          }
          if (key === "Backspace" || key === "Enter" || key === "Tab" || key.startsWith("Arrow")) {
            send({ kind: "key", type: "keyDown", key, code: e.code, keyCode: e.keyCode });
            send({ kind: "key", type: "keyUp", key, code: e.code, keyCode: e.keyCode });
          }
        }}
        onWheel={(e) => {
          send({ kind: "wheel", deltaY: e.deltaY });
        }}
      >
        <img
          ref={imgRef}
          src={frame || undefined}
          alt="Live browser"
          draggable={false}
          className="block cursor-crosshair select-none"
          style={{ width: zoom === "fit" ? "100%" : `${Number(zoom) * 100}%`, maxWidth: "none" }}
          onMouseDown={(e) => {
            const p = point(e);
            send({ kind: "mouse", type: "mousePressed", button: e.button === 2 ? "right" : "left", clickCount: 1, x: p.x, y: p.y });
            // A native <select> opens an OS menu that the stream cannot show.
            // Ask the server whether this point is a select and list options.
            if (e.button === 0) send({ kind: "inspect-select", x: p.x, y: p.y });
          }}
          onMouseUp={(e) => {
            const p = point(e);
            send({ kind: "mouse", type: "mouseReleased", button: e.button === 2 ? "right" : "left", clickCount: 1, x: p.x, y: p.y });
          }}
          onContextMenu={(e) => e.preventDefault()}
        />
        {!frame ? <div className="flex h-64 items-center justify-center text-sm text-slate-400">Waiting for the first frame…</div> : null}
      </div>
      <p className="text-xs text-slate-500">
        Click inside the frame first, then use the mouse/keyboard. Steps are recorded exactly like a local session.
      </p>
      {selectMenu ? (
        <div className="rounded-lg border border-indigo-300 bg-white p-3 shadow-lg" role="dialog" aria-label="Choose a dropdown option">
          <div className="mb-2 flex items-center justify-between gap-2">
            <strong className="text-sm text-slate-800">Choose an option</strong>
            <button type="button" className="text-xs text-slate-500 hover:underline" onClick={() => setSelectMenu(null)}>
              Cancel
            </button>
          </div>
          <input
            autoFocus
            value={selectFilter}
            onChange={(e) => setSelectFilter(e.target.value)}
            placeholder="Filter options…"
            className="mb-2 w-full rounded-md border border-slate-300 px-2 py-1 text-sm"
          />
          <ul className="max-h-56 overflow-auto" role="listbox">
            {selectMenu.options
              .filter((o) => !selectFilter || o.label.toLowerCase().includes(selectFilter.toLowerCase()) || o.value.toLowerCase().includes(selectFilter.toLowerCase()))
              .slice(0, 200)
              .map((o) => (
                <li key={o.value + o.label}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={o.value === selectMenu.value}
                    className={`flex w-full items-center justify-between gap-2 rounded px-2 py-1 text-left text-sm hover:bg-indigo-50 ${o.value === selectMenu.value ? "bg-indigo-50 font-medium text-indigo-800" : "text-slate-700"}`}
                    onClick={() => {
                      send({ kind: "set-select", x: selectMenu.x, y: selectMenu.y, value: o.value });
                      setSelectMenu(null);
                    }}
                  >
                    <span className="truncate">{o.label}</span>
                    <code className="shrink-0 text-[11px] text-slate-400">{o.value}</code>
                  </button>
                </li>
              ))}
          </ul>
          <p className="mt-2 text-[11px] text-slate-500">
            Picking here sets the value and fires <code>change</code>, so it is recorded as a select step.
          </p>
        </div>
      ) : null}
      {fileMenu ? (
        <div className="rounded-lg border border-indigo-300 bg-white p-3 shadow-lg" role="dialog" aria-label="Choose a file to upload">
          <div className="mb-2 flex items-center justify-between gap-2">
            <strong className="text-sm text-slate-800">Choose a file from the project library</strong>
            <button type="button" className="text-xs text-slate-500 hover:underline" onClick={() => setFileMenu(null)}>
              Cancel
            </button>
          </div>
          {files === null ? (
            <p className="text-xs text-slate-500">Loading files…</p>
          ) : files.length === 0 ? (
            <p className="text-xs text-slate-600">
              No files yet. Upload one in <strong>Project → Files</strong>, then click the file input again.
            </p>
          ) : (
            <ul className="max-h-56 overflow-auto" role="listbox">
              {files.map((f) => (
                <li key={f.id}>
                  <button
                    type="button"
                    role="option"
                    className="flex w-full items-center justify-between gap-2 rounded px-2 py-1 text-left text-sm text-slate-700 hover:bg-indigo-50"
                    onClick={() => {
                      send({ kind: "set-file", x: fileMenu.x, y: fileMenu.y, fileId: f.id });
                      setFileMenu(null);
                    }}
                  >
                    <span className="truncate">{f.name}</span>
                    <span className="shrink-0 text-[11px] text-slate-400">{Math.round(f.sizeBytes / 1024)} KB</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-2 text-[11px] text-slate-500">
            The input gets the file and fires <code>change</code>, so an upload step is recorded — pick the same file in the step's Inspector.
          </p>
        </div>
      ) : null}
    </div>
  );
}
