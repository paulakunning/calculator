# Calculator — Design

Status: approved · 2026-12-16

## 1. Intent

A full-stack calculator: a React + TypeScript frontend that sends every arithmetic
operation to a Go REST microservice.

The goal is not feature count. It is a small solution where every requirement is met,
every edge case is handled on purpose, and every decision is written down with its
trade-offs. The assignment suggests a 2–4 hour scope, and the size of the result should
match it.

## 2. Goals, non-goals, anti-goals

**Goals**
- All required and optional operations: add, subtract, multiply, divide, power,
  square root, percentage.
- Correct, consistent handling of invalid input and math edge cases on both layers.
- Tests written first (TDD) for the key logic of both layers, plus a coverage report.
- Spec-driven: this document and `api/openapi.yaml` come before code, and both layers
  are built and tested against them.
- One command to run everything (Docker) and one command to test everything.

**Non-goals**: persistence, history, authentication, user accounts, operator precedence
or parsing full expressions, scientific functions beyond the listed operations,
internationalization.

**Anti-goals** (failure even if it "works")
- Calculation logic duplicated in the frontend: the backend is the single source of truth.
- Errors that crash the UI, or that come back as bare text or with inconsistent status codes.
- Dependencies or abstractions that the scope does not need.

## 3. Constraints

- Frontend: React + TypeScript. Backend: Go (standard library).
- Repository: public on GitHub. Commit messages in English, in Conventional Commits format.
- Prompts used during development are shared in `PROMPTS.md`.

## 4. Approaches considered

**UI style**

| Option | Trade-off | Decision |
|---|---|---|
| A. Classic keypad, immediate execution | Most intuitive; frontend state is more complex | **Chosen** |
| B. Form with two number fields and operation buttons | Simplest; does not feel like a calculator | Rejected |
| C. Free-text expression parsed by the backend | Requires a parser, departs from "endpoints per operation", more risk | Rejected |

**API shape**

| Option | Trade-off | Decision |
|---|---|---|
| One path per operation, `POST /api/v1/{operation}` | Readable URLs, one handler plus a lookup table | **Chosen** |
| Single `POST /api/v1/calculate` with an `operation` field | Fine too, but less explicit | Rejected |
| `GET /add?a=1&b=2` | Cacheable, but numbers in query strings need extra parsing and validation | Rejected |

**Backend framework**: standard-library `net/http` (Go 1.22+ routing supports method and
path patterns) rather than Gin or Echo. It is idiomatic, adds no dependency, and is
enough for one route.

**Serving**: in Docker, the Go binary serves both the built frontend and the API from one
origin, so CORS is never needed. In development, Vite proxies `/api` to the Go server,
which gives the same single origin.

## 5. API contract (summary; `api/openapi.yaml` is the source of truth)

`POST /api/v1/{operation}` with `Content-Type: application/json`

| Operation | Kind | Body | Result |
|---|---|---|---|
| `add` | binary | `{"a": n, "b": n}` | a + b |
| `subtract` | binary | `{"a": n, "b": n}` | a − b |
| `multiply` | binary | `{"a": n, "b": n}` | a × b |
| `divide` | binary | `{"a": n, "b": n}` | a ÷ b |
| `power` | binary | `{"a": n, "b": n}` | a raised to b |
| `sqrt` | unary | `{"a": n}` | √a |
| `percentage` | unary | `{"a": n}` | a ÷ 100 |

`GET /healthz` returns `200 {"status":"ok"}`. Docker's HEALTHCHECK uses it.

**Success**: `200 {"result": 5}`

**Error** (always JSON): `{"error": {"code": "DIVISION_BY_ZERO", "message": "cannot divide by zero"}}`

| Status | Code | When |
|---|---|---|
| 400 | `INVALID_REQUEST` | Malformed JSON, wrong types, unknown fields, missing operand, `b` sent to a unary operation, trailing data after the JSON value |
| 404 | `UNKNOWN_OPERATION` | `{operation}` is not in the table, or a path under `/api/` matches no route (e.g. `/api/v1/add/extra`) |
| 405 | `METHOD_NOT_ALLOWED` | Any method other than POST on `/api/v1/{operation}`; response includes `Allow: POST` |
| 413 | `PAYLOAD_TOO_LARGE` | Body over 1 KB |
| 422 | `DIVISION_BY_ZERO` | divide with b = 0 |
| 422 | `INVALID_OPERAND` | sqrt of a negative number |
| 422 | `UNDEFINED_RESULT` | The result is NaN, e.g. power(−8, 0.5) |
| 422 | `RESULT_OUT_OF_RANGE` | The result is ±Infinity, e.g. power(10, 400), multiply(1e308, 10), power(0, −1) |
| 500 | `INTERNAL_ERROR` | Any unexpected error (not reachable by design; a safety net) |

The route is registered without a method and the handler checks the method itself.
Registering `POST /api/v1/{operation}` would make the standard library answer a wrong
method with a plain-text 405, which breaks A11.

**API rules** (tests reference these IDs)
- **A1** 400 means "the request could not be understood"; 422 means "understood, but
  mathematically invalid".
- **A2** Numbers are IEEE 754 float64 on both sides. JSON has no NaN or Infinity, and
  literals that overflow float64 (e.g. `1e400`) fail to parse, so they get a 400.
- **A3** A missing operand is a 400, distinct from an operand equal to `0` (decoded into
  `*float64`).
- **A4** A unary operation that receives `b` returns 400.
- **A5** Unknown fields and trailing data after the JSON value return 400. Field names
  are case-sensitive (`{"A":1}` is an unknown field), and duplicate names are rejected
  as invalid JSON.
- **A6** A body over 1 KB returns 413.
- **A7** Negative zero is returned as `0`.
- **A8** `power(0, 0)` = 1, following Go's `math.Pow`, as most calculators do.
- **A9** Percentage is unary (`a / 100`), so `50 × 10 % =` gives 5. This differs from the
  iPhone, where `200 + 10 %` gives 220; here it gives 200.1. The choice is documented in
  the README.
- **A10** Floating-point artifacts (`0.1 + 0.2 = 0.30000000000000004`) are returned as-is
  by the API and rounded for display only (U13). The README explains why money would need
  integer minor units or a decimal type, and why that is out of scope here.
- **A11** Every error response from `/api/v1/*` uses the JSON error shape above, with
  `Content-Type: application/json`.

## 6. Backend design

```
backend/
  go.mod
  cmd/server/main.go        # config (PORT, STATIC_DIR), routes, http.Server, graceful shutdown
  internal/calculator/      # pure functions (float64, error) + sentinel errors; no HTTP
  internal/api/             # handler: decode + validate -> calculator -> JSON; error -> status mapping
```

- `calculator`: one function per operation. It returns sentinel errors
  (`ErrDivisionByZero`, `ErrNegativeSqrt`, `ErrUndefined`, `ErrOutOfRange`), and a single
  helper checks for NaN or Inf after every operation.
- `api`: one handler with a lookup table `map[string]operation`, where each entry holds
  the operation's arity and function. Decoding reads the body with `io.ReadAll` over
  `http.MaxBytesReader`, then calls `json.Unmarshal` from `encoding/json/v2` with
  `json.RejectUnknownMembers(true)`. v2 also rejects trailing data and duplicate names,
  and matches names case-sensitively (A5). Calculator errors are mapped with
  `errors.Is`, decoding errors with `errors.As`.
- `main`: `http.Server` with read/write/idle timeouts. Shutdown on SIGINT/SIGTERM uses
  `signal.NotifyContext` + `Shutdown`. If `STATIC_DIR` is set, the server serves it at `/`.
- Handlers keep no state, so the concurrent requests `net/http` runs (one goroutine per
  request) are safe without locks.

## 7. Frontend design

Vite + React + TypeScript; no state or UI library.

```
frontend/src/
  api/client.ts             # calculate(op, a, b?): typed result or typed error; 5 s timeout
  api/types.ts              # request/response/error types (hand-written from the spec)
  calculator/reducer.ts     # pure state machine for keypad input
  calculator/useCalculator.ts  # reducer + effect that calls the API when an operation resolves
  components/Calculator.tsx, Display.tsx, Keypad.tsx
```

**Keys**: 0–9, `.`, `±`, `⌫`, `AC`, `+ − × ÷`, `xʸ`, `√`, `%`, `=`.

**Keyboard**: digits, `.`, `+ - * / ^`, `%`, `r` (square root), `n` (toggle sign),
Enter or `=`, Backspace, Escape (clear). Keys pressed with Ctrl, Meta or Alt are
ignored, so browser shortcuts such as Cmd+R keep working.

**Display**: the value, and above it in smaller text the pending operation, e.g. `2 +`
(`2 ^` for power), with the exact operand that will be sent. The pending line is
derived from the state, is plain text outside the live region, stays while the second
operand is typed and disappears when nothing is pending. Long error messages use a
smaller size and wrap.

**UI rules** (immediate execution, no precedence; tests reference these IDs)
- **U1** `2 + 3 ×` sends add(2,3), shows 5 and keeps × pending.
- **U2** Pressing an operator right after another one replaces it.
- **U3** `=` with nothing pending, or right after an operator (`2 + =`), does nothing.
- **U4** `√` and `%` apply right away to the displayed value.
- **U5** Typing a digit after a result starts a new number.
- **U6** Pressing any key while an error is shown clears it and starts fresh.
- **U7** At most 15 digits can be typed, so input never loses float64 precision. `-`
  and `.` do not count; a leading `0` (as in `0.5`) does.
- **U8** One decimal point per number; `.` on an empty entry gives `0.`.
- **U9** Leading zeros are collapsed.
- **U10** `±` toggles the sign of the current entry; `⌫` deletes its last character;
  `AC` resets everything.
- **U11** API errors show their message in the display, with `role="alert"`; network or
  timeout errors show "Can't reach the server".
- **U12** All keys are disabled while a request is in flight (`aria-disabled`, so a
  focused key keeps its focus).
- **U13** Results are rounded for display to 12 significant digits
  (`Number(x.toPrecision(12))`), so 0.1 + 0.2 shows `0.3`. Long values shrink the font.
  Later operations use the displayed value: what you see is what gets computed.
- **U14** Every key has a physical-keyboard equivalent (see Keyboard above).

**Responsive**: CSS grid keypad; full width on phones, a centered card on desktop.

**Accessibility**: real `<button>` elements, `aria-label` on symbol keys (e.g.
"square root"), an `aria-live="polite"` display, and visible focus.

**Visual style**: soft UI (neumorphic). A lilac page (`#eeccff`) with a centered
off-white card (`#fafafc`); a pale aqua display (`#ebf3f2`) with an inset shadow; round
light-grey keys (`#ecf0f2`) with a double soft shadow that turns inset when pressed. `=`
is a pink (`#e1adcb`) vertical pill and `0` a wide pill. Text meets WCAG AA contrast,
focus shows a visible ring, disabled keys are dimmed, and transitions respect
`prefers-reduced-motion`. System fonts only, with tabular numbers in the display.

## 8. Testing strategy (TDD: failing test, then implementation, then refactor)

- **Go `calculator`**: table-driven tests for every operation and every sentinel error,
  including the NaN and Inf boundaries.
- **Go `api`**: `httptest` tests for every row of the status table and every A-rule,
  plus success cases, and for the response shape and Content-Type.
- **Frontend reducer**: pure unit tests for every U-rule in §7 that does not need the DOM.
- **Frontend API client**: mocked `fetch`, covering success, a typed API error, a network
  error and a timeout.
- **Frontend components**: Testing Library + user-event with a mocked client, covering
  clicks, keyboard input (U14), the error display (U11) and disabled keys while loading
  (U12).
- Test names include the rule ID they verify (e.g. `U2 replaces a pending operator`), so
  each rule traces to its test.
- **Coverage**:
  - Go: `go test -coverprofile` + `go tool cover -html`.
  - Frontend: `vitest --coverage` (v8).
  - `make coverage` runs both. The README shows the numbers.
- The git history shows TDD: a `test:` commit with the failing tests comes before each
  `feat:` commit that makes them pass.

## 9. Delivery

- `Makefile`: `test`, `coverage`, `docker-run`.
- `Dockerfile` (multi-stage):
  1. Node builds the frontend.
  2. Go builds a static binary (`CGO_ENABLED=0`).
  3. A minimal runtime image gets the binary and `dist/`, with `STATIC_DIR` set.
  `docker build -t calculator . && docker run -p 8080:8080 calculator`.
- GitHub Actions: on every push to `main` and every PR, run gofmt, `go vet`, oxlint and
  `tsc`, and both test suites with coverage.
- `README.md`: overview, prerequisites, running locally (two terminals), running with
  Docker, running tests and coverage, API examples with `curl` (success and each error),
  design decisions and assumptions (summarized from this document), possible
  improvements.
- `PROMPTS.md`: the main prompts per phase, and what was delegated to AI versus decided
  and reviewed by the author.

## 10. Requirements traceability

| Requirement | Where it is covered |
|---|---|
| Add, subtract, multiply, divide | §5 API, §7 keys |
| Optional: power, sqrt, percentage | §5 API, §7 keys |
| Intuitive UI for input and results | §7 keypad + keyboard + display |
| Frontend input validation and error handling | §7 input validation, errors |
| Responsive design | §7 responsive |
| REST endpoints for operations | §5 |
| Backend validation, edge cases (÷0, invalid data) | §5 status table, §6 decoding |
| JSON responses | §5 (success and error, always JSON) |
| Clean, idiomatic code | §6 stdlib + small packages; §7 no extra libraries |
| Unit tests for both layers | §8 |
| Coverage report | §8 `make coverage`, CI |
| Docs: setup, API usage, design rationale | §9 README |
| Optional Dockerfile for full stack | §9 |
| Git repository | GitHub, public |
| Shared prompts | §9 `PROMPTS.md` |

## 11. Left to the builder

- Exact Go and Node versions: the latest stable at setup time.
- Exact error message wording.
- File-level naming inside the packages above.
- Font-shrink breakpoints for long values.
