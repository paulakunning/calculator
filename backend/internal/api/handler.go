// Package api exposes the calculator package as the JSON REST API described in
// api/openapi.yaml.
package api

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strings"

	"github.com/paulakunning/calculator/backend/internal/calculator"
)

const maxBodyBytes = 1024

type operation struct {
	unary bool
	apply func(a, b float64) (float64, error)
}

var operations = map[string]operation{
	"add":        {apply: calculator.Add},
	"subtract":   {apply: calculator.Subtract},
	"multiply":   {apply: calculator.Multiply},
	"divide":     {apply: calculator.Divide},
	"power":      {apply: calculator.Power},
	"sqrt":       {unary: true, apply: func(a, _ float64) (float64, error) { return calculator.Sqrt(a) }},
	"percentage": {unary: true, apply: func(a, _ float64) (float64, error) { return calculator.Percentage(a) }},
}

// Pointers tell a missing operand apart from an operand equal to 0 (A3).
type request struct {
	A *float64 `json:"a"`
	B *float64 `json:"b"`
}

var calcErrors = []struct {
	err  error
	code string
}{
	{calculator.ErrDivisionByZero, "DIVISION_BY_ZERO"},
	{calculator.ErrNegativeSqrt, "INVALID_OPERAND"},
	{calculator.ErrUndefined, "UNDEFINED_RESULT"},
	{calculator.ErrOutOfRange, "RESULT_OUT_OF_RANGE"},
}

// NewHandler returns the handler for the /api/ routes and GET /healthz.
func NewHandler() http.Handler {
	mux := http.NewServeMux()
	// Registered without a method: a method pattern would make the mux answer a
	// wrong method with a plain-text 405, which breaks A11.
	mux.HandleFunc("/api/v1/{operation}", handleOperation)
	mux.HandleFunc("/api/", func(w http.ResponseWriter, r *http.Request) {
		writeError(w, http.StatusNotFound, "UNKNOWN_OPERATION", fmt.Sprintf("unknown path %q", r.URL.Path))
	})
	mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
	})
	return mux
}

func handleOperation(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		w.Header().Set("Allow", http.MethodPost)
		writeError(w, http.StatusMethodNotAllowed, "METHOD_NOT_ALLOWED", fmt.Sprintf("method %s is not allowed", r.Method))
		return
	}
	name := r.PathValue("operation")
	op, ok := operations[name]
	if !ok {
		writeError(w, http.StatusNotFound, "UNKNOWN_OPERATION", fmt.Sprintf("unknown operation %q", name))
		return
	}

	req, err := decode(http.MaxBytesReader(w, r.Body, maxBodyBytes))
	if err != nil {
		writeDecodeError(w, err)
		return
	}
	if req == nil {
		writeError(w, http.StatusBadRequest, "INVALID_REQUEST", "request body must be a JSON object")
		return
	}

	var msg string
	switch {
	case req.A == nil:
		msg = `missing operand "a"`
	case op.unary && req.B != nil:
		msg = `unexpected operand "b"`
	case !op.unary && req.B == nil:
		msg = `missing operand "b"`
	}
	if msg != "" {
		writeError(w, http.StatusBadRequest, "INVALID_REQUEST", msg)
		return
	}

	var b float64
	if req.B != nil {
		b = *req.B
	}
	result, err := op.apply(*req.A, b)
	if err != nil {
		for _, c := range calcErrors {
			if errors.Is(err, c.err) {
				writeError(w, http.StatusUnprocessableEntity, c.code, err.Error())
				return
			}
		}
		writeError(w, http.StatusInternalServerError, "INTERNAL_ERROR", "internal server error")
		return
	}
	writeJSON(w, http.StatusOK, map[string]float64{"result": result})
}

var errTrailingData = errors.New("trailing data after the JSON value")

func decode(body io.Reader) (*request, error) {
	dec := json.NewDecoder(body)
	dec.DisallowUnknownFields()
	// A pointer stays nil for a null body, which is not a JSON object either.
	var req *request
	if err := dec.Decode(&req); err != nil {
		return nil, err
	}
	// RawMessage accepts any value, so trailing data is never misreported as an
	// unknown field or a type error.
	var extra json.RawMessage
	if err := dec.Decode(&extra); err != io.EOF {
		var tooLarge *http.MaxBytesError
		if errors.As(err, &tooLarge) {
			return nil, err
		}
		return nil, errTrailingData
	}
	return req, nil
}

func writeDecodeError(w http.ResponseWriter, err error) {
	var tooLarge *http.MaxBytesError
	var typeErr *json.UnmarshalTypeError
	msg := "request body is not valid JSON"
	switch {
	case errors.As(err, &tooLarge):
		writeError(w, http.StatusRequestEntityTooLarge, "PAYLOAD_TOO_LARGE",
			fmt.Sprintf("request body must not exceed %d bytes", maxBodyBytes))
		return
	case errors.As(err, &typeErr) && typeErr.Field == "":
		msg = "request body must be a JSON object"
	case errors.As(err, &typeErr):
		msg = fmt.Sprintf("operand %q must be a valid number", typeErr.Field)
	default:
		// encoding/json reports unknown fields only as text: `json: unknown field "c"`.
		if field, ok := strings.CutPrefix(err.Error(), "json: unknown field "); ok {
			msg = "unknown field " + field
		}
	}
	writeError(w, http.StatusBadRequest, "INVALID_REQUEST", msg)
}

func writeError(w http.ResponseWriter, status int, code, message string) {
	writeJSON(w, status, map[string]any{"error": map[string]string{"code": code, "message": message}})
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(v)
}
