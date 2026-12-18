# Prompts

Phase 1 (planning and design) prompts were written in Spanish; they are translated and
summarized. Phase 2 (implementation) prompts are verbatim, including follow-ups and
approvals.

## Phase 1: Planning and design (2026-12-16)

### 1. Initial request

**Prompt** (with the full assignment pasted): Let's plan this assignment before
writing any code. The goal is to cover every requirement with a complete,
high-quality solution.

**What the AI produced:** an analysis of the assignment and three UI approaches: a
keypad, a form, and a free-text expression.

**What I decided or changed:** to plan before writing any code. The approach was
chosen in the next prompt.

### 2. Approach and scope

**Prompt:** Cover every requirement, prioritizing correctness over extra features.
Use TDD and spec-driven development.

**What the AI produced:** TDD and an OpenAPI contract as the way of working, with the
focus on correctness rather than extra features.

**What I decided or changed:** correctness over feature count, with TDD and a spec
written before the code.

### 3. UI choice and design request

**Prompt:** Go with option A. Write the design document and confirm it covers every
requirement in the assignment.

**What the AI produced:** `docs/design.md`, with the approaches considered, the API
contract, the edge cases and a traceability table against the assignment.

**What I decided or changed:** option A, a classic keypad with immediate execution.

### 4. Process

**Prompt:** Before writing any code, propose a step-by-step workflow for this project,
from requirements to implementation.

**What the AI produced:** a workflow (requirements → design → plan → contract →
implementation with TDD → docs) and numbered rules (A1–A11, U1–U14) so that each rule
traces to a test.

**What I decided or changed:** I adopted that workflow and the numbered rules for the
rest of the project.

## Phase 2: Implementation

### Block 0: Setup (2026-12-17)

**Prompt:**

````markdown
## Context
The folder ~/Dev/calculator contains the approved design (docs/design.md) and is not
yet a git repository. This prompt covers Block 0 (Task 0) only.

## Goal
Initialize the repository and publish it as a private GitHub repository, with the
design document as the first commit.

## Requirements
- Initialize git with `main` as the default branch.
- Create a .gitignore covering: node_modules/, dist/, coverage/, *.out, coverage.html,
  .env*, .DS_Store.
- The initial commit on main contains exactly docs/design.md and .gitignore, with the
  message `docs: add design document`.
- Create the GitHub repository `calculator` under my account as private, and push main.

## Checkpoints
- Before committing: stage the two files and wait for my approval.
- Before creating the GitHub repository: wait for my explicit OK.

## Out of scope
Do not create any other files or branches. Do not start Block 1.

## Done when
- `git log --oneline` shows a single commit: `docs: add design document`.
- `git status` is clean, and CLAUDE.local.md does not appear (it is ignored globally).
- `gh repo view paulakunning/calculator` shows a private repository with that commit
  on main.
````

**What the AI produced:** the initial commit and the private repository
`paulakunning/calculator`.

**What I decided or changed:** I approved at both checkpoints.

### Block 1: OpenAPI contract (2026-12-17)

**Prompt:**

````markdown
## Context
Block 0 is done: main contains the approved design. The API contract is described in
docs/design.md §5 (operations, request and response shapes, status table, rules
A1–A11). This prompt covers Block 1 (Task 1 in the implementation plan) only.

## Goal
Write the OpenAPI specification that both the Go backend and the React frontend will
be built and tested against.

## Requirements
- Work on a new branch `docs/openapi-spec` created from main.
- Create `api/openapi.yaml` using OpenAPI 3.1.
- One explicit POST path per operation: /api/v1/add, /api/v1/subtract,
  /api/v1/multiply, /api/v1/divide, /api/v1/power, /api/v1/sqrt, /api/v1/percentage.
  Also document GET /healthz.
- Reusable components:
  - BinaryRequest (`a` and `b` required) and UnaryRequest (`a` required), both with
    `additionalProperties: false`.
  - Result and Error (`code` and `message`).
  - Shared error responses.
- Every operation documents 200, 400, 413 and 422, with realistic examples taken from
  design §5: divide → DIVISION_BY_ZERO, sqrt → INVALID_OPERAND, power →
  UNDEFINED_RESULT and RESULT_OUT_OF_RANGE.
- `info.description` documents what cannot be expressed per path:
  - 404 UNKNOWN_OPERATION, 405 METHOD_NOT_ALLOWED (with `Allow: POST`) and
    500 INTERNAL_ERROR;
  - rules A2, A7, A8, A9 and A10.
- The spec must not contradict docs/design.md. If you find a gap or a contradiction,
  stop and ask me instead of deciding.

## Checkpoints
- When the file lints cleanly, stage it and wait for my review before committing.
- After my approval: commit with `docs: add OpenAPI specification`, push the branch
  and open the PR. I merge it myself.

## Out of scope
No backend or frontend code, and no new dependencies in the repository. Do not start
Block 2.

## Done when
- `npx --yes @redocly/cli@latest lint api/openapi.yaml` reports no errors. Warnings
  from optional rules (such as license or security) are acceptable: list them for me.
- A PR from `docs/openapi-spec` to main is open, with a short description: what, why,
  and how to verify.
````

**What the AI produced:** it stopped at three gaps in the design. Then it wrote the
spec, which Redocly lints with no errors. I accepted three warnings: `info-license`,
`no-server-example.com` and `operation-4xx-response` on `/healthz`. Result: PR #1,
`docs: add OpenAPI specification`, merged.

**What I decided or changed:** I chose option 1 for all three gaps:

- `percentage` does not document a 422, because one cannot occur.
- `Content-Type` is not enforced.
- The A6 limit is 1024 bytes.

I had first picked a 415 response by mistake, and sent this correction:

````markdown
Correction: for the Content-Type question I meant option 1, not enforced. The
design's status table stays unchanged; do not add a 415 response.
````

### Block 2: Calculation core (2026-12-17)

**Prompt:**

````markdown
## Context
PR #1 (OpenAPI specification) is merged into main. This prompt covers Block 2 (Task 2
in the implementation plan) only: the pure Go calculator package, the first Go
code in the repository. The rules come from docs/design.md (§5 rules A7–A10, §6
backend design), and the error messages from the examples in api/openapi.yaml.

## Goal
Implement the calculator package with TDD: pure functions for the seven operations,
with sentinel errors for every invalid result.

## Requirements
- Switch to main, pull, delete the local branch docs/openapi-spec, and create
  `feat/calculator-core`.
- Initialize the Go module in `backend/` as
  `github.com/paulakunning/calculator/backend`.
- Package `backend/internal/calculator`, with exactly the public API from plan
  Task 2:
  - Add, Subtract, Multiply, Divide, Power: `(a, b float64) (float64, error)`
  - Sqrt, Percentage: `(a float64) (float64, error)`
  - Sentinel errors ErrDivisionByZero, ErrNegativeSqrt, ErrUndefined and
    ErrOutOfRange, whose messages match the error examples in api/openapi.yaml.
- Every result goes through one private helper: NaN → ErrUndefined, ±Inf →
  ErrOutOfRange, negative zero → 0 (A7).
- Table-driven tests with t.Run, covering every case listed in plan Task 2. Test
  names include the rule ID when there is one.
- Standard library only.

## TDD
1. Write the tests first, run `go test ./...` and show me the failure before
   writing any implementation.
2. Write the minimal implementation and run the tests again.

## Checkpoints
- When the tests pass, stage everything and wait for my review.
- After my approval, make two commits:
  1. `test: add calculator operation tests` (go.mod and the test file);
  2. `feat: implement calculator operations`.
  Then push the branch and open the PR. I merge it myself.

## Out of scope
No HTTP code, no main package, no frontend. Do not start Block 3.

## Done when
- `go test ./... -cover` passes, with 100% coverage for the calculator package.
- `gofmt -l .` prints nothing and `go vet ./...` reports no issues.
- A PR from `feat/calculator-core` to main is open, with a short description: what,
  why, and how to verify.
````

**What the AI produced:** the calculator package, with 25 subtests, 100% coverage,
and clean `gofmt` and `go vet`. Result: PR #2, `feat: implement calculator
operations` (the `test:` commit before the `feat:` commit), merged.

**What I decided or changed:** during review, a mutation test on a copy of the code
confirmed that the A7 test fails when the negative-zero normalization is removed. I
asked for doc comments, and added the doc comment exception to the project
instructions:

````markdown
Before committing: add a package comment and a doc comment to every exported
identifier, following Go conventions (a full sentence that starts with the
identifier's name, e.g. `// Divide returns a / b. It returns ErrDivisionByZero if
b is 0.`). Run the tests again, re-stage, and wait for my approval.

Also re-read CLAUDE.local.md: the comment rule now requires Go doc comments on
exported identifiers, so apply it in the next blocks too.
````

Approval:

````markdown
Approved. Make the two commits (test first, then feat), push the branch and open the PR.
````

### Block 3: HTTP API and server (2026-12-17)

**Prompt:**

````markdown
## Context
PR #2 (calculator package) is merged into main. This prompt covers Block 3 (Tasks 3
and 4 in the implementation plan) only: the HTTP layer and the server. The API
contract is api/openapi.yaml; the rules are in docs/design.md (§5 status table, rules
A1–A11).

## Goal
Expose the calculator package as the REST API described in the spec, with TDD, and
add a production-ready server binary.

## Requirements
- Switch to main, pull, delete the local branch feat/calculator-core, and create
  `feat/http-api`.
- Task 3: package `backend/internal/api` exactly as described in plan Task 3
  (`NewHandler() http.Handler`, operations table, `*float64` request fields,
  validation order, MaxBytesReader of 1024 bytes, errors.Is / errors.As mapping).
- Additions to plan Task 3:
  - Register a catch-all `/api/` route that returns 404 UNKNOWN_OPERATION, so any
    unmatched API path (e.g. `/api/v1/add/extra`, `/api/v1/`) still gets a JSON
    error (A11).
  - Error messages are exactly these (the first four already appear in the spec):

    | Case                                            | Code                | Message                                   |
    |-------------------------------------------------|---------------------|-------------------------------------------|
    | malformed JSON, empty body, trailing data       | INVALID_REQUEST     | request body is not valid JSON            |
    | missing operand                                 | INVALID_REQUEST     | missing operand "b"                       |
    | unknown field                                   | INVALID_REQUEST     | unknown field "c"                         |
    | body over 1024 bytes                            | PAYLOAD_TOO_LARGE   | request body must not exceed 1024 bytes   |
    | body is not a JSON object (e.g. `[1]`)          | INVALID_REQUEST     | request body must be a JSON object        |
    | operand of the wrong type or out of range       | INVALID_REQUEST     | operand "a" must be a valid number        |
    | unary operation given `b`                       | INVALID_REQUEST     | unexpected operand "b"                    |
    | unknown operation                               | UNKNOWN_OPERATION   | unknown operation "modulo"                |
    | unmatched API path                              | UNKNOWN_OPERATION   | unknown path "/api/v1/add/extra"          |
    | method other than POST                          | METHOD_NOT_ALLOWED  | method GET is not allowed                 |
    | unexpected error                                | INTERNAL_ERROR      | internal server error                     |

    The 422 messages come from the calculator sentinel errors (`err.Error()`).
  - Tests compare the exact JSON body for every case, errors included, and add
    `body is not an object` (`[1]`) and `A11 unmatched API path returns JSON`
    (`POST /api/v1/add/extra`) to the list in plan Task 3.
- Task 4: `backend/cmd/server/main.go` exactly as described in plan Task 4 (PORT
  default 8080, STATIC_DIR, timeouts, graceful shutdown on SIGINT/SIGTERM, log/slog,
  `run(ctx) error`).
- Standard library only.

## TDD
1. Write the handler tests first, run `go test ./...` and show me the failure before
   writing any implementation.
2. Write the minimal implementation and run the tests again.

## Checkpoints
- When the tests pass and the manual check from plan Task 4 Step 2 works, stage
  everything and wait for my review. Show me the curl outputs and the shutdown log.
- After my approval, make three commits:
  1. `test: add HTTP handler tests`;
  2. `feat: add calculator HTTP handler`;
  3. `feat: add HTTP server with graceful shutdown`.
  Then push the branch and open the PR. I merge it myself.

## Out of scope
No frontend, no Dockerfile, no changes to the calculator package or the spec. If the
spec and this prompt disagree, stop and ask me. Do not start Block 4.

## Done when
- `go test ./... -cover` passes: calculator stays at 100%, api is at least 90%.
- `gofmt -l .` prints nothing and `go vet ./...` reports no issues.
- The server answers the curl checks from plan Task 4 and stops cleanly on Ctrl+C.
- A PR from `feat/http-api` to main is open, with a short description: what, why,
  and how to verify.
````

**What the AI produced:** the HTTP handler and the server, with `api` and
`calculator` at 100% coverage. Result: PR #3, `feat: add calculator HTTP API and
server` (6 commits), merged.

**What I decided or changed:** reviewing the open PR, I found a contract bug: v1
`encoding/json` accepted `"A"` as `"a"` and accepted duplicate keys. I asked for a
fix with TDD:

````markdown
Before I merge PR #3, there is a contract bug. encoding/json (v1) matches field names
case-insensitively and keeps the last duplicate, so `{"A":2,"B":3}` returns 200 and
`{"a":1,"A":5,"b":1}` returns 6. The spec only allows `a` and `b`
(`additionalProperties: false`).

Fix it with TDD on the same branch:
1. Add two failing cases to the handler table and show me the failure:
   - `A5 field names are case-sensitive`: add `{"A":2,"b":3}` → 400
     `unknown field "A"`
   - `A5 duplicate field`: add `{"a":1,"a":5,"b":1}` → 400
     `request body is not valid JSON`
2. Switch decoding to `encoding/json/v2` (stable in the standard library since this
   Go version): read the body with `io.ReadAll` over the MaxBytesReader, then
   `json.Unmarshal` with `json.RejectUnknownMembers(true)`. Unmarshal already rejects
   trailing data, so remove the second Decode and errTrailingData. Map errors with
   `*json.SemanticError` (unknown member via `json.ErrUnknownName` and its
   JSONPointer; empty pointer → "request body must be a JSON object"; otherwise the
   operand from the pointer) and `*jsontext.SyntacticError` → "request body is not
   valid JSON". All existing messages and tests must stay unchanged.
3. In docs/design.md, extend rule A5: field names are case-sensitive, and duplicate
   names are rejected as invalid JSON.

Stage everything and wait for my review. After my approval, three commits:
`test: reject case-variant and duplicate fields`,
`fix: decode request bodies with encoding/json/v2`,
`docs: clarify field name rules in A5`. Then push to the same PR.
````

Then I asked not to mix JSON packages:

````markdown
One change before committing: don't mix JSON packages. v2 covers both reasons in the
comment: `json.Deterministic(true)` sorts map keys, and the tests already trim the
trailing newline. Replace the v1 encoder with
`json.MarshalWrite(w, v, json.Deterministic(true))`, remove the `jsonv1` import and
its comment, run the tests several times (`go test ./... -count=5`), re-stage, and
wait for my approval.
````

Approval:

````markdown
Approved. Make the three commits (test, fix, docs), push to the same branch, and
confirm the PR is updated.
````

The first three commits of this block were made without a review first. From then
on, every block was staged, reviewed and approved before any commit.

### Block 4: Frontend logic (2026-12-17)

**Prompt:**

````markdown
## Context
PR #3 (HTTP API and server) is merged into main. This prompt covers Block 4 (Tasks 5
and 6 in the implementation plan) only: the frontend scaffold, the typed API
client and the calculator reducer. There is no UI in this block. The rules are in
docs/design.md §7 (U1–U14) and the API contract is api/openapi.yaml.

## Goal
Build the frontend logic with TDD: a typed client that never throws, and a pure
reducer that implements the keypad rules and describes API calls as data.

## Requirements
- Switch to main, pull, delete the local branch feat/http-api, and create
  `feat/frontend-logic`.
- Task 5 exactly as described in the plan: Vite + React + TypeScript scaffold in
  `frontend/`, dev proxy for `/api`, Vitest with jsdom and Testing Library, the test
  and coverage scripts, and `src/api/types.ts` + `src/api/client.ts` with the exact
  types and overloads from the plan's Interfaces block.
- Remove the whole template demo (logos, assets, App.css, counter). `App.tsx` renders
  an empty `<main>` until Block 5. Set the page title to `Calculator`.
- Task 6 exactly as described in the plan: `src/calculator/reducer.ts` with the exact
  `Key`, `Action`, `PendingRequest` and `State` types, `initialState`,
  `formatNumber` and `calculatorReducer`.
- Decisions the plan does not cover:
  - U7 counts digit characters only: `-` and `.` do not count, a leading `0` (as in
    `0.5`) does.
  - `⌫` on a result does nothing.
  - `±` on a result toggles its sign, and the next digit still starts a new number.
  Add a test for each. If you find any other case the plan and the design do not
  cover, stop and ask me instead of deciding.
- Test names include the rule ID when there is one. No UI or state libraries.

## TDD
For each task: write the tests first, run `npm test` and show me the failure, then
write the minimal implementation and run the tests again.

## Checkpoints
- When both tasks pass, stage everything and wait for my review. Do not commit
  before I approve.
- After my approval, make five commits:
  1. `chore: scaffold frontend with Vite, React and Vitest`;
  2. `test: add API client tests`;
  3. `feat: add typed API client`;
  4. `test: add calculator reducer tests`;
  5. `feat: add calculator state reducer`.
  Then push the branch and open the PR. I merge it myself.

## Out of scope
No components, no hook, no styles, no backend changes. Do not start Block 5.

## Done when
- `npm test` passes and `npm run coverage` shows 100% line coverage for
  `src/calculator/reducer.ts` and `src/api/client.ts`.
- `npm run lint` and `npm run build` (which runs `tsc -b`) report no errors.
- A PR from `feat/frontend-logic` to main is open, with a short description: what,
  why, and how to verify.
````

**What the AI produced:** it stopped at four gaps. Then it built the scaffold, the
client and the reducer: 42 tests, `client.ts` and `reducer.ts` at 100%, and clean
oxlint and build. TypeScript 7 has strict mode on by default (verified). Result:
PR #4, `feat: add frontend API client and calculator reducer` (5 commits), merged.

**What I decided or changed:** I took the AI's recommended option for each gap:

- `⌫` right after an operator does nothing.
- `.` after a result starts `0.`.
- `±` on `0.` gives `-0.`.
- The project keeps oxlint, the Vite template's linter, instead of ESLint. I updated
  the project instructions to match.

Reviewing the client, I started Vite without the backend and found that the plan was
wrong about 502:

````markdown
One fix before committing, with TDD. The plan was wrong about 502: when the backend
is down, the Vite dev proxy answers 502 Bad Gateway with an empty text body (I
checked), and so do reverse proxies and load balancers in production (502, 503 or
504). The client currently shows "Unexpected server response"; U11 says it must
show "Can't reach the server".

1. Change the `unexpected response` test to use a 500 with a text body (still
   INTERNAL_ERROR, "Unexpected server response").
2. Add a failing test `U11 gateway error`: 502, 503 and 504 with a text body →
   `{ ok: false, code: 'NETWORK_ERROR', message: "Can't reach the server" }`.
   Show me the failure.
3. Make it pass: check for 502–504 before parsing the body, with a short comment
   explaining why.

Run tests, coverage, lint and build again, re-stage, and wait for my approval.
````

Approval:

````markdown
Approved. Make the five commits from the prompt (the 502–504 fix goes in the client
test and feat commits), push the branch and open the PR.
````

### Block 5: User interface (2026-12-18)

**Prompt:**

````markdown
## Context
PR #4 (API client and reducer) is merged into main. This prompt covers Block 5
(Tasks 7 and 8 in the implementation plan) only: the useCalculator hook, the
components, the keyboard and the styles. The rules are in docs/design.md §7
(U1–U14).

## Goal
Build the calculator UI with TDD on top of the existing reducer and client, with a
soft UI (neumorphic) look that stays accessible.

## Requirements
- Switch to main, pull, delete the local branch feat/frontend-logic, and create
  `feat/calculator-ui`.
- Task 7 and Task 8 as described in the plan (hook with a cancellation flag,
  Display, Keypad, Calculator, exact accessible names, keyboard map, the listed
  tests), with these changes and additions:
  - Keypad layout, 4 columns, 22 keys; `=` spans 2 rows and `0` spans 2 columns:
    ```
    AC  ⌫   %   ÷
    √   xʸ  ±   ×
    7   8   9   −
    4   5   6   +
    1   2   3   =
    0   0   .   =
    ```
    Visible symbols are the user-facing ones (`÷ × −`, not `/ * -`); accessible
    names stay as in the plan.
  - Pending operation line: above the value, the display shows the pending
    operation in smaller text, e.g. `2 +`, built from `accumulator` (formatted with
    `formatNumber`) and the symbol of `pendingOp`. It stays while the second
    operand is typed and disappears when there is no pending operation. Derive it
    from the state; do not change the reducer. It is plain text outside the live
    region. Test: `shows the pending operation`.
  - Keyboard: also `r` → square root and `n` → toggle sign, so every key has a
    keyboard equivalent (U14). Ignore any key pressed with Ctrl, Meta or Alt, so
    browser shortcuts like Cmd+R keep working. Tests: `U14 r and n keys` and
    `ignores keys with modifiers`.
- Styles (use the frontend-design skill), in `src/components/calculator.css`:
  - Page background `#eeccff`. A centered card `#fafafc` with large rounded corners
    and a soft shadow; full width up to 480 px.
  - Display `#ebf3f2` with an inset shadow, rounded, value right-aligned and large.
    The font shrinks past 10 and again past 14 characters.
  - Round keys `#ecf0f2` with a double soft shadow (light top-left, darker
    bottom-right). `=` is a pink `#e1adcb` vertical pill; `0` is a wide pill.
  - Pressed keys invert the shadow (inset). Visible `:focus-visible` ring.
    Disabled keys (U12) look clearly disabled (reduced opacity). Transitions respect
    `prefers-reduced-motion`.
  - Key text dark enough for WCAG AA contrast (4.5:1); error text in a dark red
    that also meets AA on the display color.
  - System font stack, no external fonts; tabular numbers in the display.
- Update docs/design.md §7: add the pending operation line, add `r` and `n` to the
  Keyboard list, and replace "Visual style: to be defined" with a short description
  of this style.
- If you find a case the plan, the design and this prompt do not cover, stop and
  ask me instead of deciding.

## TDD
Write the UI tests first, run `npm test` and show me the failure, then implement
and run the tests again.

## Checkpoints
- When everything passes, start the backend (`go run ./cmd/server`) and the
  frontend (`npm run dev`), leave both running, and give me the URL so I can check
  it in the browser. Stage everything and wait for my review. Do not commit before
  I approve.
- After my approval, make four commits:
  1. `test: add calculator UI tests`;
  2. `feat: add calculator hook and components`;
  3. `feat: add soft UI responsive styles`;
  4. `docs: update UI design with pending operation and shortcuts`.
  Then push the branch and open the PR. I merge it myself.

## Out of scope
No changes to the reducer, the client or the backend. No Dockerfile. Do not start
Block 6.

## Done when
- `npm test` passes and `npm run coverage` shows at least 90% line coverage for
  `src/`.
- `npm run lint` and `npm run build` report no errors.
- A PR from `feat/calculator-ui` to main is open, with a short description: what,
  why, and how to verify.
````

**What the AI produced:** it stopped at four gaps. Then it built the hook, the
components, the keyboard handling and the styles: 57 tests, 99% line coverage in
`src/`, and clean oxlint and build. I tested it in the browser: desktop, mobile,
keyboard, focus and division by zero. Result: PR #5, `feat: add calculator UI with
soft UI styles` (4 commits), merged.

**What I decided or changed:** I took the AI's recommended option for each gap:

- The pending line shows `^` for power (`2 ^`).
- Long error messages use a smaller font and wrap onto two lines.
- U12 uses `aria-disabled` instead of `disabled`, so a focused key keeps its focus.
- The pending line uses `String(accumulator)` instead of `formatNumber`. This
  corrected a mistake in my prompt: `formatNumber` rounded a typed 15-digit number
  and broke U13.

After testing in the browser, I asked for changes to the size, the design doc and
the favicon:

````markdown
Two changes before committing:

1. Size: on desktop the calculator is taller than the viewport and the page
   scrolls, because the card is up to 480 px wide and the keys are square, so its
   height grows with its width. Make the card at most 360 px wide, and also limit
   its width by the viewport height (e.g. `min(100%, 360px, calc((100dvh - Xpx) /
   ratio))`, with X and ratio derived from the actual layout) so the whole card
   fits without scrolling at 1280×720 and 1440×800. Keep the mobile layout as it
   is.
2. docs/design.md: re-wrap the Display paragraph; one line is much longer than the
   rest.
3. Favicon: there is none, so the tab shows the browser default and the console
   logs a 404. Add `frontend/public/favicon.svg`, a simple icon in the calculator's
   palette (e.g. a lilac `#eeccff` rounded square with a pink `#e1adcb` equals
   sign), and link it in `index.html` with
   `<link rel="icon" type="image/svg+xml" href="/favicon.svg" />`. Include it in the
   styles commit.

Run tests, lint and build again, keep both servers running, re-stage, and wait for
my approval.
````

Approval:

````markdown
Approved. Make the four commits from the prompt (the size fix and the favicon go in
the styles commit), push the branch and open the PR. You can stop both servers.
````

### Block 6: Delivery: Docker, Makefile and CI (2026-12-18)

**Prompt:**

````markdown
## Context
PR #5 (calculator UI) is merged into main. This prompt covers Block 6 (Task 9 in
the implementation plan) only: packaging the app in a Docker image, a Makefile
with the common commands, and a GitHub Actions workflow. The server already serves
the built frontend when STATIC_DIR is set, reads PORT (default 8080), exposes
GET /healthz and shuts down cleanly on SIGTERM. The frontend calls the API with
relative /api paths, so frontend and API share one origin inside the container.

## Goal
Anyone with Docker can build and run the whole app with one command, anyone with
Go and Node can run tests and coverage with `make`, and every push to main and every
PR runs the checks on GitHub.

## Requirements
- Branch `chore/docker-and-ci` from main.
- `.dockerignore`: `**/node_modules`, `**/dist`, `**/coverage`, `.git`, plus anything
  else that should not reach the build (for example `CLAUDE.local.md`).
- `Dockerfile` with three stages:
  1. `node:24-alpine`: in `frontend/`, copy `package.json` and `package-lock.json`
     first, run `npm ci`, then copy the rest and run `npm run build`.
  2. `golang:<the exact version in backend/go.mod>-alpine`: copy `go.mod` first, then
     the source, and build with `CGO_ENABLED=0 go build -o /server ./cmd/server`.
  3. `alpine` pinned to the current 3.x release (check which one is current; do not
     use `latest`): a non-root user, `/server`, the frontend `dist` at `/app/public`,
     `ENV STATIC_DIR=/app/public PORT=8080`, `EXPOSE 8080`, and
     `HEALTHCHECK CMD wget -qO- http://localhost:8080/healthz || exit 1`.
  Copying the dependency files before the source is deliberate: it lets Docker reuse
  the cached install step when only the code changes.
- `Makefile` with `.PHONY` targets:
  - `test`: `go test ./...` in `backend/` and `npm test` in `frontend/`.
  - `coverage`: in `backend/`, `go test ./... -coverprofile=coverage.out`, then
    `go tool cover -func=coverage.out` and `go tool cover -html=coverage.out -o
    coverage.html`; in `frontend/`, `npm run coverage`.
  - `docker-run`: `docker build -t calculator .` and
    `docker run --rm -p 8080:8080 calculator`.
- `.github/workflows/ci.yml`, triggered on push to main and on pull requests, with
  two jobs:
  - `backend` (working directory `backend/`): `actions/setup-go` with
    `go-version-file: backend/go.mod`; fail if `gofmt -l .` prints anything;
    `go vet ./...`; `go test -cover ./...`.
  - `frontend` (working directory `frontend/`): `actions/setup-node` with Node 24 and
    npm cache keyed on `frontend/package-lock.json`; `npm ci`, `npm run lint`,
    `npx tsc -b`, `npm run coverage`.
  Use the current major version of each action.
- If you find a case the plan, the design and this prompt do not cover, stop and ask
  me instead of deciding.

## Checkpoints
- Docker Desktop must be running; if `docker info` fails, tell me and wait.
- When everything works locally, start the container with `make docker-run` in the
  background, leave it running, and give me the URL so I can check it in the
  browser. Also show me the image size (`docker images calculator`) and
  `docker ps` reporting `healthy`. Stage everything and wait for my review. Do not
  commit before I approve.
- After my approval, make three commits:
  1. `build: add multi-stage Dockerfile` (includes `.dockerignore`);
  2. `build: add Makefile`;
  3. `ci: add GitHub Actions workflow`.
  Then push the branch, open the PR and wait until both CI jobs finish. If one
  fails, show me the log and the fix before pushing again. I merge the PR myself.

## Out of scope
No changes to the application code, the tests or docs/design.md. No README (that is
Block 7). No image publishing, no docker-compose, no deployment.

## Done when
- `make test` and `make coverage` pass locally.
- In the container, http://localhost:8080 opens the calculator and it computes;
  `curl -s localhost:8080/healthz` responds; `docker ps` shows `healthy` within about
  30 seconds.
- The image runs as a non-root user (`docker run --rm --entrypoint whoami calculator`
  is not `root`).
- A PR from `chore/docker-and-ci` to main is open with both CI jobs green, and a short
  description: what, why, and how to verify.
````

**What the AI produced:** a 28.6 MB image that runs as a non-root user and reports
`healthy`, the Makefile, and a CI workflow with green `backend` and `frontend` jobs.
I tested the app in the browser on the container. Result: PR #6, `build: add Docker
image, Makefile and CI workflow` (3 commits), merged.

**What I decided or changed:** after review, two changes:

````markdown
Two changes before committing:

1. Dockerfile: remove `COPY backend/go.mod ./`. The backend has no dependencies, so
   there is no download step to cache and the line has no effect.
2. ci.yml: add top-level `permissions: contents: read` so the workflow token is
   read-only.

Rebuild the image, restart the container with `make docker-run` in the background,
confirm `docker ps` reports `healthy`, re-stage, and wait for my approval.
````

Approval:

````markdown
Approved, make the three commits and open the PR
````

### Block 7: Documentation (2026-12-18)

**Prompt** (the paths outside the repository are replaced by descriptions):

````markdown
## Context
PR #6 (Docker, Makefile and CI) is merged into main. This prompt covers Block 7,
Task 10 in the implementation plan, only: the README, PROMPTS.md, and bringing
docs/design.md up to date with the implementation. The final verification (Task 11)
is a separate prompt.

## Goal
A reviewer who opens the repository understands what was built, can run it and its
tests by following the README literally, and can see how AI was used during
development.

## Requirements
- Branch `docs/readme` from main.
- docs/design.md:
  - §6 still describes the v1 decoder (`json.Decoder` with `DisallowUnknownFields`
    and a trailing data check). Update it to match the code: `io.ReadAll` over
    `http.MaxBytesReader`, then `json.Unmarshal` from `encoding/json/v2` with
    `RejectUnknownMembers`.
  - Check that the "Visual style" paragraph in §7 matches the CSS. Fix any other
    statement you find that the code contradicts, and list each one for me.
- README.md, with the CI badge at the top and these section titles, written exactly
  like this:
  - `Setup instructions`: prerequisites with versions (Go from backend/go.mod,
    Node 24, Docker optional, make).
  - `How to run the frontend and backend`: two terminals (backend on 8080, Vite dev
    server with the /api proxy), and the Docker alternative with `make docker-run`.
  - `Running tests and coverage`: `make test` and `make coverage`, with a coverage
    table copied from a real run of `make coverage` (Go per package, frontend
    lines %).
  - `Examples of API calls`: one `curl` for a binary operation, one for a unary
    operation, and one for each error code (400, 404, 405, 413, 422 with each of its
    error codes). Each example shows the real response from the running server, not
    one written by hand.
  - `Design decisions and assumptions`: a summary of design.md §4 and of rules
    A1–A11 and U1–U14 (link to design.md for the details); why float64 and what
    would change for money (decimal or integer minor units); why CORS is not needed
    (same origin in Docker, Vite proxy in development); and why `Content-Type` is not
    required (the body is validated just as strictly; with cookies or auth,
    `application/json` would have to be required to block CSRF through simple
    requests).
  - `Possible improvements`: structured per-request logging, rate limiting, e2e
    tests, generating the frontend types from the OpenAPI spec.
  Keep it concise: short paragraphs and lists, no marketing tone, no emojis.
- PROMPTS.md, built from the prompts log, in English and
  organized by phase:
  - At the top, this note: "Phase 1 (planning and design) prompts were written in
    Spanish; they are translated and summarized. Phase 2 (implementation) prompts
    are verbatim, including follow-ups and approvals."
  - For each prompt: the prompt, what the AI produced, and what I decided or
    changed.
  - Include only prompts and their results. Leave out the log's header notes and
    anything that is not a prompt or its outcome.
  - Wherever a prompt mentions the implementation plan's path, write "the
    implementation plan" instead. No other path outside the repository may appear.
- If you find a case the plan, the design and this prompt do not cover, stop and ask
  me instead of deciding.

## Checkpoints
- Stage everything and wait for my review. Do not commit before I approve.
- After my approval, make three commits:
  1. `docs: update design to match the implementation`;
  2. `docs: add README`;
  3. `docs: add prompts log`.
  Then push the branch, open the PR and wait for CI. I merge the PR myself.

## Out of scope
No changes to code, tests, the Dockerfile, the Makefile or CI. Do not make the
repository public. Do not start Task 11.

## Done when
- Every command in the README works as written, and every response and coverage
  number in it comes from a real run.
- design.md has no statement that the code contradicts.
- A PR from `docs/readme` to main is open with CI green, and a short description:
  what, why, and how to verify.
````

**What the AI produced:** this README, this file, and four corrections to
`docs/design.md`:

- §6 now describes the v2 decoder.
- U7 states the digit count that was implemented.
- The 404 row covers unmatched `/api/` paths.
- §9 states when CI runs and what it checks.

It also confirmed that the "Visual style" paragraph matches the CSS. Then it stopped
at four gaps in this prompt.

**What I decided or changed:** I chose:

- to delete the Block 0 sentence that only gave the plan's path;
- to keep `~/Dev/calculator` in Block 0, since it is the repository itself;
- to include this block;
- to use the Block 6 approval as I typed it.

### Final verification (2026-12-18)

**Prompt:**

````markdown
## Context
PR #7 (README, PROMPTS.md and design update) is merged into main. This prompt covers
Task 11 only, the final check before the repository is made public and submitted.
The reviewer will clone the repository and follow the README.

## Goal
Confirm that a reviewer who follows the README word for word gets exactly what it
documents, that every rule in the design is covered, and that the code is clean
enough to submit.

## Requirements
1. Fresh clone: clone the repository with `gh repo clone paulakunning/calculator`
   into a new temporary folder and follow the README literally from there, in order:
   - every command runs as written;
   - the `make coverage` numbers match the README table;
   - the app works with the two terminals and with `make docker-run`;
   - every `curl` example returns the documented status and body (the `Date` header
     is the only difference allowed).
2. Traceability: check docs/design.md §10 against the code. Every rule (A1–A11,
   U1–U14) and every requirement in the table has a test that exists and passes.
3. Clean-up review of the whole repository, looking for: comments that restate the
   code, dead or unused code, TODOs, leftover debug output, inconsistent naming,
   anything that only made sense during development, and anything the README or
   design states that the code contradicts.
4. Report every finding as a list: file, line, the problem, and the fix you propose.
   Do not change anything before I approve the list. If there are no findings, say
   so.
5. If I approve fixes: branch `fix/<short-description>` from main, apply them, run
   `make test`, stage, and wait for my review. After my approval: atomic commits,
   push, PR, wait for CI. I merge the PR myself.
- If you find a case the plan, the design and this prompt do not cover, stop and ask
  me instead of deciding.

## Checkpoints
- After steps 1–3: the report, then wait.
- Making the repository public: only after my explicit OK, once main has CI green,
  with `gh repo edit paulakunning/calculator --visibility public
  --accept-visibility-change-consequences`. Then confirm it with `gh repo view`.

## Out of scope
No new features or refactors beyond the findings I approve. Do not submit anything.

## Done when
- The fresh clone matches the README in every step.
- Every rule in §10 maps to a passing test.
- All approved fixes are merged and CI is green on main.
- The repository is public.
````

**What the AI produced:** a fresh clone that matched the README in every step:

- `make test` and `make coverage` passed, with the documented numbers.
- The app worked with the two terminals and with `make docker-run`.
- All ten `curl` examples returned the documented responses.

It mapped every rule in §10 to a passing test, and reported six findings:

- No test name carried rule A1.
- The OpenAPI 404 description did not cover unmatched `/api/` paths.
- Leftovers from the Vite template remained in `vite.config.ts`, the tsconfig files
  and `frontend/.gitignore`.
- `App` used a default export.

**What I decided or changed:** I approved all six fixes and the change to public
visibility:

````markdown
Apply all six fixes, no further review needed. Also add this Task 11 prompt to
PROMPTS.md (Phase 2, "Final verification"), taken from prompts-log.md, with this
message as the follow-up; its result: the six fixes in this PR.

1. Branch `fix/final-cleanup` from main, apply the fixes, run `make test`,
   `npm run lint` and `npx tsc -b` in frontend/.
2. Commit, push and open the PR, then wait for CI:
   - `test: tag the 400 vs 422 tests with rule A1`
   - `docs: document 404 for unmatched API paths in OpenAPI`
   - `chore: remove frontend template leftovers` (findings 3, 4 and 5)
   - `refactor: use a named export for App`
   - `docs: add final verification to prompts log`
3. Wait until I merge the PR (check with `gh pr view` every minute). Then switch to
   main, pull, and wait for CI on main to be green.
4. This is my explicit OK to make the repository public at that point:
   `gh repo edit paulakunning/calculator --visibility public
   --accept-visibility-change-consequences`. Confirm with `gh repo view` and give me
   the public URL.
````

Result: the six fixes in this PR.
