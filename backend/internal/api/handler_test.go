package api

import (
	"errors"
	"net/http/httptest"
	"strings"
	"testing"
)

func send(t *testing.T, method, path, body string) *httptest.ResponseRecorder {
	t.Helper()
	rec := httptest.NewRecorder()
	NewHandler().ServeHTTP(rec, httptest.NewRequest(method, path, strings.NewReader(body)))
	return rec
}

func invalid(message string) string {
	return `{"error":{"code":"INVALID_REQUEST","message":"` + message + `"}}`
}

var cases = []struct {
	name       string
	method     string
	path       string
	body       string
	wantStatus int
	wantBody   string
	wantAllow  string
}{
	{"add", "POST", "/api/v1/add", `{"a":2,"b":3}`, 200, `{"result":5}`, ""},
	{"subtract", "POST", "/api/v1/subtract", `{"a":5,"b":8}`, 200, `{"result":-3}`, ""},
	{"multiply", "POST", "/api/v1/multiply", `{"a":4,"b":2.5}`, 200, `{"result":10}`, ""},
	{"divide", "POST", "/api/v1/divide", `{"a":10,"b":4}`, 200, `{"result":2.5}`, ""},
	{"power", "POST", "/api/v1/power", `{"a":2,"b":10}`, 200, `{"result":1024}`, ""},
	{"sqrt", "POST", "/api/v1/sqrt", `{"a":9}`, 200, `{"result":3}`, ""},
	{"percentage", "POST", "/api/v1/percentage", `{"a":50}`, 200, `{"result":0.5}`, ""},
	{"A3 zero operands are valid", "POST", "/api/v1/add", `{"a":0,"b":0}`, 200, `{"result":0}`, ""},
	{"A7 negative zero is returned as 0", "POST", "/api/v1/multiply", `{"a":-1,"b":0}`, 200, `{"result":0}`, ""},

	{"A3 missing b", "POST", "/api/v1/add", `{"a":2}`, 400, invalid(`missing operand \"b\"`), ""},
	{"A3 missing a", "POST", "/api/v1/sqrt", `{}`, 400, invalid(`missing operand \"a\"`), ""},
	{"A4 unary rejects b", "POST", "/api/v1/sqrt", `{"a":9,"b":1}`, 400, invalid(`unexpected operand \"b\"`), ""},
	{"A5 unknown field", "POST", "/api/v1/add", `{"a":1,"b":2,"c":3}`, 400, invalid(`unknown field \"c\"`), ""},
	{"A5 trailing data", "POST", "/api/v1/add", `{"a":1,"b":2}{}`, 400, invalid("request body is not valid JSON"), ""},
	{"A5 field names are case-sensitive", "POST", "/api/v1/add", `{"A":2,"b":3}`, 400, invalid(`unknown field \"A\"`), ""},
	{"A5 duplicate field", "POST", "/api/v1/add", `{"a":1,"a":5,"b":1}`, 400, invalid("request body is not valid JSON"), ""},
	{"A1 malformed JSON is 400", "POST", "/api/v1/add", `{"a":`, 400, invalid("request body is not valid JSON"), ""},
	{"empty body", "POST", "/api/v1/add", ``, 400, invalid("request body is not valid JSON"), ""},
	{"null body", "POST", "/api/v1/add", `null`, 400, invalid("request body must be a JSON object"), ""},
	{"body is not an object", "POST", "/api/v1/add", `[1]`, 400, invalid("request body must be a JSON object"), ""},
	{"string operand", "POST", "/api/v1/add", `{"a":"1","b":2}`, 400, invalid(`operand \"a\" must be a valid number`), ""},
	{"A2 overflowing literal", "POST", "/api/v1/add", `{"a":1e400,"b":1}`, 400, invalid(`operand \"a\" must be a valid number`), ""},

	{"A6 oversized body", "POST", "/api/v1/add", `{"a":1,` + strings.Repeat(" ", 1100) + `"b":2}`, 413,
		`{"error":{"code":"PAYLOAD_TOO_LARGE","message":"request body must not exceed 1024 bytes"}}`, ""},
	{"A6 oversized trailing whitespace", "POST", "/api/v1/add", `{"a":1,"b":2}` + strings.Repeat(" ", 1100), 413,
		`{"error":{"code":"PAYLOAD_TOO_LARGE","message":"request body must not exceed 1024 bytes"}}`, ""},

	{"unknown operation", "POST", "/api/v1/modulo", `{"a":1,"b":2}`, 404,
		`{"error":{"code":"UNKNOWN_OPERATION","message":"unknown operation \"modulo\""}}`, ""},
	{"A11 unmatched API path returns JSON", "POST", "/api/v1/add/extra", `{"a":1,"b":2}`, 404,
		`{"error":{"code":"UNKNOWN_OPERATION","message":"unknown path \"/api/v1/add/extra\""}}`, ""},
	{"method not allowed", "GET", "/api/v1/add", ``, 405,
		`{"error":{"code":"METHOD_NOT_ALLOWED","message":"method GET is not allowed"}}`, "POST"},

	{"A1 divide by zero is 422", "POST", "/api/v1/divide", `{"a":1,"b":0}`, 422,
		`{"error":{"code":"DIVISION_BY_ZERO","message":"cannot divide by zero"}}`, ""},
	{"sqrt negative", "POST", "/api/v1/sqrt", `{"a":-1}`, 422,
		`{"error":{"code":"INVALID_OPERAND","message":"cannot take the square root of a negative number"}}`, ""},
	{"power undefined", "POST", "/api/v1/power", `{"a":-8,"b":0.5}`, 422,
		`{"error":{"code":"UNDEFINED_RESULT","message":"result is undefined"}}`, ""},
	{"power overflow", "POST", "/api/v1/power", `{"a":10,"b":400}`, 422,
		`{"error":{"code":"RESULT_OUT_OF_RANGE","message":"result is out of range"}}`, ""},

	{"healthz", "GET", "/healthz", ``, 200, `{"status":"ok"}`, ""},
}

func TestHandler(t *testing.T) {
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			rec := send(t, tc.method, tc.path, tc.body)
			if rec.Code != tc.wantStatus {
				t.Errorf("status = %d, want %d", rec.Code, tc.wantStatus)
			}
			if got := strings.TrimSpace(rec.Body.String()); got != tc.wantBody {
				t.Errorf("body = %s, want %s", got, tc.wantBody)
			}
			if got := rec.Header().Get("Allow"); got != tc.wantAllow {
				t.Errorf("Allow = %q, want %q", got, tc.wantAllow)
			}
		})
	}
}

func TestA11EveryResponseIsJSON(t *testing.T) {
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			rec := send(t, tc.method, tc.path, tc.body)
			if got := rec.Header().Get("Content-Type"); got != "application/json" {
				t.Errorf("Content-Type = %q, want application/json", got)
			}
		})
	}
}

func TestUnexpectedErrorReturns500(t *testing.T) {
	// The calculator returns only known sentinels, so an unknown error has to be injected.
	operations["fail"] = operation{apply: func(a, b float64) (float64, error) {
		return 0, errors.New("boom")
	}}
	t.Cleanup(func() { delete(operations, "fail") })

	rec := send(t, "POST", "/api/v1/fail", `{"a":1,"b":2}`)
	want := `{"error":{"code":"INTERNAL_ERROR","message":"internal server error"}}`
	if rec.Code != 500 || strings.TrimSpace(rec.Body.String()) != want {
		t.Errorf("got %d %s, want 500 %s", rec.Code, rec.Body.String(), want)
	}
}
