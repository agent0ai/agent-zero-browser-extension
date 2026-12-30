from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import re
import time

class Handler(BaseHTTPRequestHandler):
    def log_message(self, fmt, *args):
        return

    def do_GET(self):
        self.send_response(200)
        self.end_headers()

    def do_POST(self):
        if self.path != "/v1/chat/completions":
            self.send_error(404)
            return
        request = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        answer = json.dumps({
            "thoughts": ["Reply with the test marker."],
            "headline": "Confirming sidebar chat",
            "tool_name": "response",
            "tool_args": {"text": "A0_DIRECT_REPLY_OK"},
        })
        messages = request.get("messages", [])
        history = json.dumps(messages)
        if "CHROME_TAB_E2E" in history:
            refs = re.findall(r"\[button (doc:[\w:-]+)\] Review details", history)
            clicked = re.search(r"clicked[^a-zA-Z]{0,32}true", history, re.I)
            if "# Browser Tool" not in history:
                name, arguments, headline = "skills_tool", {"action": "load", "skill_name": "browser-automation"}, "Load the Browser skill"
            elif clicked:
                name, arguments, headline = "response", {"text": "CHROME_TAB_E2E_OK"}, "Confirmed the Chrome tab changed"
            elif refs:
                name, arguments, headline = "browser", {"action": "click", "ref": refs[-1]}, "Open the shared page disclosure"
            else:
                name, arguments, headline = "browser", {"action": "content"}, "Read the shared Chrome tab"
            print("chrome e2e", name, arguments.get("action", "done"), len(refs), flush=True)
            answer = json.dumps({"thoughts": ["Inspect the test page."], "headline": headline, "tool_name": name, "tool_args": arguments})
        result = {
            "id": "chatcmpl-direct-e2e", "created": int(time.time()),
            "model": request["model"],
        }
        self.send_response(200)
        if request.get("stream"):
            self.send_header("Content-Type", "text/event-stream")
            self.end_headers()
            for delta, reason in (({"role": "assistant", "content": answer}, None), ({}, "stop")):
                chunk = {**result, "object": "chat.completion.chunk",
                         "choices": [{"index": 0, "delta": delta, "finish_reason": reason}]}
                self.wfile.write(f"data: {json.dumps(chunk)}\n\n".encode())
                self.wfile.flush()
            self.wfile.write(b"data: [DONE]\n\n")
        else:
            body = {**result, "object": "chat.completion",
                    "choices": [{"index": 0, "message": {"role": "assistant", "content": answer},
                                 "finish_reason": "stop"}],
                    "usage": {"prompt_tokens": 1, "completion_tokens": 1, "total_tokens": 2}}
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(json.dumps(body).encode())

ThreadingHTTPServer(("127.0.0.1", 6765), Handler).serve_forever()
