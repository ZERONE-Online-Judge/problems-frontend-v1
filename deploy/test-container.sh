#!/usr/bin/env bash
set -euo pipefail
image=${1:?Usage: test-container.sh IMAGE REVISION}
revision=${2:?Usage: test-container.sh IMAGE REVISION}
test_dir=$(mktemp -d)
network="problems-web-ci-$$"
api="problems-api-ci-$$"
web="problems-web-ci-$$"
denied="problems-denied-ci-$$"
cleanup() {
  docker rm -f "$web" "$api" "$denied" >/dev/null 2>&1 || true
  docker network rm "$network" >/dev/null 2>&1 || true
  rm -rf -- "$test_dir"
}
trap cleanup EXIT
cat > "$test_dir/api.py" <<'PY'
import json
import time
from http.server import BaseHTTPRequestHandler, HTTPServer


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        payload = json.dumps({"path": self.path, "headers": dict(self.headers)}).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(payload)))
        self.send_header("Set-Cookie", "fixture=resource-cookie; Path=/")
        self.end_headers()
        self.wfile.write(payload)


# Exercise the readiness guard rather than relying on Docker's start timing.
time.sleep(1)
HTTPServer(("0.0.0.0", 8073), Handler).serve_forever()
PY
docker network create "$network" >/dev/null
docker run -d --name "$api" --network "$network" \
  -v "$test_dir/api.py:/qa/api.py:ro" python:3.12-alpine python /qa/api.py >/dev/null
api_ready=false
for _ in $(seq 1 30); do
  if docker exec "$api" python -c \
    'import urllib.request; urllib.request.urlopen("http://127.0.0.1:8073/", timeout=1).close()' >/dev/null 2>&1; then
    api_ready=true
    break
  fi
  sleep 1
done
if [[ $api_ready != true ]]; then
  docker logs "$api"
  echo 'The isolated API fixture did not become ready.' >&2
  exit 1
fi
docker run -d --name "$web" --network "$network" -p 127.0.0.1::80 \
  -e "PROBLEMS_API_UPSTREAM=$api:8073" \
  -e PROBLEMS_INGRESS_CIDR=0.0.0.0/0 "$image" >/dev/null
wait_health() {
  for _ in $(seq 1 30); do
    if actual=$(docker exec "$1" wget -qO- http://127.0.0.1/healthz); then
      test "$actual" = "$revision"
      return
    fi
    sleep 1
  done
  docker logs "$1"
  return 1
}
wait_health "$web"
port=$(docker port "$web" 80/tcp | sed 's/.*://')
origin="http://127.0.0.1:$port"
curl -fsS -D "$test_dir/page.headers" "$origin/problems/example?view=statement" > "$test_dir/page.html"
grep -q '<div id="root"></div>' "$test_dir/page.html"
grep -qi '^Cache-Control: no-cache' "$test_dir/page.headers"
grep -qi '^X-Content-Type-Options: nosniff' "$test_dir/page.headers"
test "$(curl -sS -o /dev/null -w '%{http_code}' "$origin/assets/missing.js")" = 404
test "$(curl -sS -o /dev/null -w '%{http_code}' "$origin/api/private")" = 404
for private_path in \
  '/api/internal/core-admin/stats' \
  '/problems-api/internal' \
  '/problems-api/internal/core-admin/stats' \
  '/problems-api/internal%2Fcore-admin/stats' \
  '/problems-api/%69nternal/core-admin/stats' \
  '/problems-api%2Finternal/core-admin/stats' \
  '/problems-api/%2Finternal/core-admin/stats' \
  '/problems-api/anything/../internal/core-admin/stats' \
  '/problems-api/anything/%2e%2e/internal/core-admin/stats' \
  '/problems-api//internal/core-admin/stats' \
  '/problems-api/%2e/internal/core-admin/stats'; do
  test "$(curl --path-as-is -sS -H 'Authorization: Bearer fixture-token' \
    -o /dev/null -w '%{http_code}' "$origin$private_path")" = 404
done
test "$(curl -sS -X POST -H 'Authorization: Bearer fixture-token' \
  -o /dev/null -w '%{http_code}' "$origin/problems-api/internal/core-admin/stats")" = 404
test "$(curl -sS -X POST -o /dev/null -w '%{http_code}' "$origin/api/public/service-notices")" = 405
test "$(curl -sS -H 'X-Forwarded-For: 127.0.0.1' -o /dev/null -w '%{http_code}' "$origin/healthz")" = 403
curl -fsS -D "$test_dir/resource.headers" \
  -H 'Cookie: zoj_identity=fixture-session' \
  -H 'Authorization: Bearer fixture-token' \
  "$origin/problems-api/problems?offset=7" > "$test_dir/resource.json"
curl -fsS -H 'Cookie: zoj_identity=fixture-session' \
  -H 'Origin: https://problems.zoj.kr' \
  "$origin/api/auth/general/problems-id" > "$test_dir/auth.json"
curl -fsS -D "$test_dir/shared.headers" \
  "$origin/assets/zoj-shared/v11/zoj-header-account.js" > "$test_dir/shared.js"
grep -qi '^Cache-Control: no-cache' "$test_dir/shared.headers"
grep -qi '^X-Content-Type-Options: nosniff' "$test_dir/shared.headers"
if grep -qi '^Set-Cookie:' "$test_dir/resource.headers"; then
  echo 'Resource API must not set shared cookies.' >&2
  exit 1
fi
python3 - "$test_dir" <<'PY'
import json
import pathlib
import sys

root = pathlib.Path(sys.argv[1])
resource = json.loads((root / "resource.json").read_text())
headers = {key.lower(): value for key, value in resource["headers"].items()}
assert resource["path"] == "/api/problems?offset=7"
assert "cookie" not in headers
assert headers["authorization"] == "Bearer fixture-token"
auth = json.loads((root / "auth.json").read_text())
headers = {key.lower(): value for key, value in auth["headers"].items()}
assert auth["path"] == "/api/auth/general/problems-id"
assert headers["cookie"] == "zoj_identity=fixture-session"
assert headers["origin"] == "https://problems.zoj.kr"
assert headers["x-forwarded-proto"] == "https"
PY
docker run -d --name "$denied" --network "$network" -p 127.0.0.1::80 \
  -e "PROBLEMS_API_UPSTREAM=$api:8073" \
  -e PROBLEMS_INGRESS_CIDR=203.0.113.7/32 "$image" >/dev/null
wait_health "$denied"
denied_port=$(docker port "$denied" 80/tcp | sed 's/.*://')
test "$(curl -sS -o /dev/null -w '%{http_code}' "http://127.0.0.1:$denied_port/")" = 403
echo 'Problems frontend container checks passed.'
