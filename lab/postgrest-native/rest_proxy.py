"""Proxy local `/rest/v1/*` -> PostgREST, comme la passerelle Supabase (Kong).

PostgREST sert ses routes à la racine (`/secrets`) ; Supabase les expose sous
`/rest/v1/secrets`. Ce proxy reproduit ce préfixe pour que le backend SupaRalph
et les preuves HTTP restent identiques à ceux d'un projet Supabase.

- écoute uniquement sur 127.0.0.1
- ne journalise jamais les en-têtes (donc jamais le JWT)
- aucune écriture propre : tout est transmis à PostgREST
"""
from __future__ import annotations

import argparse
import http.client
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PREFIX = "/rest/v1"
_UPSTREAM_HOST = "127.0.0.1"
_UPSTREAM_PORT = 54322
_LISTEN_PORT = 54321

_HOP_BY_HOP = {
    "connection",
    "keep-alive",
    "proxy-authenticate",
    "proxy-authorization",
    "te",
    "trailers",
    "transfer-encoding",
    "upgrade",
}


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def send_response(self, code: int, message: str | None = None) -> None:
        # Pas d'en-tetes Server/Date automatiques : ceux de PostgREST sont
        # transmis tels quels pour rester fideles a la reponse upstream.
        self.log_request(code)
        self.send_response_only(code, message)

    def _send_json(self, status: int, payload: str) -> None:
        body = payload.encode("utf-8")
        self.send_response(status)
        self.send_header("Server", "suparalph-rest-proxy")
        self.send_header("Date", self.date_time_string())
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _proxy(self) -> None:
        if self.path in ("/", "/health"):
            self._send_json(
                200,
                '{"status":"ok","service":"suparalph-rest-proxy",'
                '"upstream":"/rest/v1 -> PostgREST"}',
            )
            return

        if not self.path.startswith(PREFIX):
            self._send_json(
                404,
                '{"error":"not_found","hint":"use /rest/v1/<table>"}',
            )
            return

        upstream_path = self.path[len(PREFIX):] or "/"
        length = int(self.headers.get("Content-Length") or 0)
        body = self.rfile.read(length) if length else None

        headers = {
            key: value
            for key, value in self.headers.items()
            if key.lower() not in _HOP_BY_HOP | {"host", "content-length"}
        }

        try:
            conn = http.client.HTTPConnection(
                _UPSTREAM_HOST, _UPSTREAM_PORT, timeout=20
            )
            conn.request(self.command, upstream_path, body=body, headers=headers)
            response = conn.getresponse()
            data = response.read()
            response_headers = response.getheaders()
            status = response.status
            conn.close()
        except OSError as exc:
            self._send_json(
                502,
                '{"error":"upstream_unreachable","detail":"%s"}'
                % str(exc).replace('"', "'"),
            )
            return

        self.send_response(status)
        for key, value in response_headers:
            if key.lower() in _HOP_BY_HOP | {"content-length"}:
                continue
            if key.lower() in {"location", "content-location"} and value.startswith("/") \
                    and value != PREFIX and not value.startswith(PREFIX + "/"):
                # PostgREST sert a la racine : reexposer le chemin Supabase.
                value = PREFIX + value
            self.send_header(key, value)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    do_GET = _proxy
    do_POST = _proxy
    do_PATCH = _proxy
    do_PUT = _proxy
    do_DELETE = _proxy
    do_OPTIONS = _proxy

    def log_message(self, fmt: str, *args) -> None:
        # Pas de headers dans les logs : le JWT ne doit jamais y apparaître.
        sys.stderr.write("%s - %s\n" % (self.address_string(), fmt % args))


def main() -> None:
    global _LISTEN_PORT, _UPSTREAM_PORT
    parser = argparse.ArgumentParser()
    parser.add_argument("--listen-port", type=int, default=54321)
    parser.add_argument("--upstream-port", type=int, default=54322)
    args = parser.parse_args()
    _LISTEN_PORT = args.listen_port
    _UPSTREAM_PORT = args.upstream_port

    server = ThreadingHTTPServer(("127.0.0.1", _LISTEN_PORT), Handler)
    print(
        f"suparalph-rest-proxy on http://127.0.0.1:{_LISTEN_PORT}{PREFIX} "
        f"-> PostgREST 127.0.0.1:{_UPSTREAM_PORT}",
        flush=True,
    )
    server.serve_forever()


if __name__ == "__main__":
    main()
