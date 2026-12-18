# Calculator

[![CI](https://github.com/paulakunning/calculator/actions/workflows/ci.yml/badge.svg)](https://github.com/paulakunning/calculator/actions/workflows/ci.yml)

A full-stack calculator. The React + TypeScript frontend sends every operation to a Go
REST API, which is the single source of truth for the arithmetic. It supports add,
subtract, multiply, divide, power, square root and percentage.

- `docs/design.md`: the design, with the rules A1–A11 (API) and U1–U14 (UI).
- `api/openapi.yaml`: the API contract.
- `backend/`: Go, standard library only.
- `frontend/`: Vite + React + TypeScript, no UI or state libraries.

## Setup instructions

Prerequisites:

- Go 1.27.5 (the version in `backend/go.mod`)
- Node 24 with npm
- make
- Docker (optional, to run the whole app as a single container)

Install the frontend dependencies once:

```sh
cd frontend && npm ci
```

The backend has no dependencies.

## How to run the frontend and backend

In development, run each layer in its own terminal from the repository root.

Terminal 1, the API on http://localhost:8080:

```sh
cd backend && go run ./cmd/server
```

Terminal 2, the Vite dev server on http://localhost:5173:

```sh
cd frontend && npm run dev
```

Open http://localhost:5173. Vite proxies `/api` to the Go server on port 8080.

With Docker, one command builds the image and runs the whole app on
http://localhost:8080:

```sh
make docker-run
```

The Go server serves the built frontend and the API from the same origin. The
container runs as a non-root user and reports its health through `GET /healthz`.

## Running tests and coverage

```sh
make test       # go test ./... in backend/, npm test in frontend/
make coverage   # both suites with coverage
```

`make coverage` prints both reports and writes `backend/coverage.html` and
`frontend/coverage/index.html`. Results from a real run:

| Layer | Package | Coverage |
|---|---|---|
| Go | `internal/calculator` | 100.0% of statements |
| Go | `internal/api` | 100.0% of statements |
| Go | `cmd/server` | 0.0% of statements (no tests) |
| Go | total | 73.9% of statements |
| Frontend | `src/` | 99.05% of lines |

`cmd/server` only wires the handler to `http.Server`, with timeouts and graceful
shutdown, and was checked by hand. On the frontend, the only uncovered line is in
`App.tsx`.

CI (GitHub Actions) runs on every push to `main` and on every pull request. It checks
`gofmt`, `go vet`, oxlint and `tsc`, and runs both suites with coverage.

## Examples of API calls

Every operation is `POST /api/v1/{operation}` with a JSON body: `{"a": n, "b": n}`
for binary operations and `{"a": n}` for unary ones. The examples need the server on
port 8080. `-w '\n%{http_code}\n'` prints the status code after the body.

Binary operation, success (200). The result keeps float64's artifacts (A10):

```console
$ curl -s -w '\n%{http_code}\n' -H 'Content-Type: application/json' -d '{"a":0.1,"b":0.2}' localhost:8080/api/v1/add
{"result":0.30000000000000004}
200
```

Unary operation, success (200):

```console
$ curl -s -w '\n%{http_code}\n' -H 'Content-Type: application/json' -d '{"a":16}' localhost:8080/api/v1/sqrt
{"result":4}
200
```

400 `INVALID_REQUEST`, missing operand:

```console
$ curl -s -w '\n%{http_code}\n' -H 'Content-Type: application/json' -d '{"a":2}' localhost:8080/api/v1/add
{"error":{"code":"INVALID_REQUEST","message":"missing operand \"b\""}}
400
```

404 `UNKNOWN_OPERATION`:

```console
$ curl -s -w '\n%{http_code}\n' -H 'Content-Type: application/json' -d '{"a":2,"b":3}' localhost:8080/api/v1/modulo
{"error":{"code":"UNKNOWN_OPERATION","message":"unknown operation \"modulo\""}}
404
```

405 `METHOD_NOT_ALLOWED`, with the `Allow` header:

```console
$ curl -si localhost:8080/api/v1/add
HTTP/1.1 405 Method Not Allowed
Allow: POST
Content-Type: application/json
Date: Fri, 18 Dec 2026 14:27:28 GMT
Content-Length: 77

{"error":{"code":"METHOD_NOT_ALLOWED","message":"method GET is not allowed"}}
```

413 `PAYLOAD_TOO_LARGE`, with a 2000-byte body:

```console
$ printf '%2000s' | curl -s -w '\n%{http_code}\n' -H 'Content-Type: application/json' --data-binary @- localhost:8080/api/v1/add
{"error":{"code":"PAYLOAD_TOO_LARGE","message":"request body must not exceed 1024 bytes"}}
413
```

422 `DIVISION_BY_ZERO`:

```console
$ curl -s -w '\n%{http_code}\n' -H 'Content-Type: application/json' -d '{"a":1,"b":0}' localhost:8080/api/v1/divide
{"error":{"code":"DIVISION_BY_ZERO","message":"cannot divide by zero"}}
422
```

422 `INVALID_OPERAND`:

```console
$ curl -s -w '\n%{http_code}\n' -H 'Content-Type: application/json' -d '{"a":-4}' localhost:8080/api/v1/sqrt
{"error":{"code":"INVALID_OPERAND","message":"cannot take the square root of a negative number"}}
422
```

422 `UNDEFINED_RESULT`:

```console
$ curl -s -w '\n%{http_code}\n' -H 'Content-Type: application/json' -d '{"a":-8,"b":0.5}' localhost:8080/api/v1/power
{"error":{"code":"UNDEFINED_RESULT","message":"result is undefined"}}
422
```

422 `RESULT_OUT_OF_RANGE`:

```console
$ curl -s -w '\n%{http_code}\n' -H 'Content-Type: application/json' -d '{"a":10,"b":400}' localhost:8080/api/v1/power
{"error":{"code":"RESULT_OUT_OF_RANGE","message":"result is out of range"}}
422
```

500 `INTERNAL_ERROR` is a safety net for unexpected errors and cannot be triggered by
design.

## Design decisions and assumptions

The details and trade-offs are in [`docs/design.md`](docs/design.md).

**Approaches** (§4):

- **UI:** a classic keypad with immediate execution. A form with two number fields
  does not feel like a calculator. A free-text expression would need a parser.
- **API:** one path per operation, `POST /api/v1/{operation}`, served by one handler
  and a lookup table. It is more explicit than a single `/calculate` endpoint, and
  avoids parsing numbers from query strings.
- **Backend:** standard-library `net/http` (method and path patterns since Go 1.22)
  instead of a framework, with no dependencies.

**API rules (A1–A11):**

- **Errors:** every error is JSON with a `code` and a `message` (A11). 400 means the
  request could not be understood; 422 means it was understood but is mathematically
  invalid (A1).
- **Validation:** a missing operand, `b` on a unary operation, unknown or
  case-variant fields, duplicate names and trailing data all return 400 (A3–A5). A
  body over 1 KB returns 413 (A6).
- **Results:** they are always finite. NaN and ±Infinity become 422 errors, and
  negative zero is returned as `0` (A7).
- **Math:** `power(0, 0)` is 1, following Go's `math.Pow` (A8). Percentage is unary,
  `a / 100` (A9), so `50 × 10 % =` gives 5, and `200 + 10 %` gives 200.1, not 220 as
  on the iPhone.

**UI rules (U1–U14):**

- **Immediate execution, without precedence:** `2 + 3 ×` computes 5 and keeps `×`
  pending, a second operator replaces the first, and `=` with nothing to compute does
  nothing (U1–U3). `√` and `%` apply to the displayed value right away (U4).
- **Input:** a digit after a result starts a new number. Input is capped at 15
  digits, with one decimal point per number and no leading zeros, plus `±`, `⌫` and
  `AC` (U5, U7–U10).
- **Errors:** API errors appear in the display as an alert, and network failures as
  "Can't reach the server". Any key clears an error, and keys are disabled while a
  request is in flight (U6, U11, U12).
- **Display:** results are rounded to 12 significant digits for display, and later
  operations use the displayed value (U13). Every key has a keyboard equivalent
  (U14).

**Why float64.** JSON numbers map directly to float64 on both sides, and float64
covers a general-purpose calculator. Binary floating point cannot represent most
decimal fractions exactly, so `0.1 + 0.2` returns `0.30000000000000004`. The API
returns that as is, and the UI rounds it for display only. For money, this would not
be acceptable: amounts would travel as integer minor units (cents) or as decimal
strings, and the backend would compute with a decimal type, with explicit rounding
rules. That is out of scope here.

**Why CORS is not needed.** The browser only ever talks to one origin. In Docker, the
Go server serves the built frontend and the API from the same origin. In development,
Vite proxies `/api` to the Go server, so the browser still sees a single origin.

**Why `Content-Type` is not required.** The body is validated just as strictly
whatever the header says, so requiring `application/json` would add no safety here.
That would change if the API used cookies or other ambient credentials. A cross-site
form can send a "simple" request (for example `text/plain`) without a CORS preflight,
so the API would then have to require `application/json` to block CSRF.

## Possible improvements

- **Structured logging:** one log line per request with `log/slog`: method, path,
  status, duration and request ID.
- **Rate limiting:** per client, to protect a public deployment.
- **End-to-end tests:** a real browser against the Docker image, covering the full
  path from keypad to API.
- **Generated types:** generate the frontend's API types from `api/openapi.yaml`
  instead of writing them by hand, so the spec and the client cannot drift apart.
