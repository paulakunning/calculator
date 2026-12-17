package calculator

import (
	"errors"
	"math"
	"testing"
)

// check also compares sign bits, because -0 == 0 would hide an A7 regression.
func check(t *testing.T, got, want float64, err, wantErr error) {
	t.Helper()
	if !errors.Is(err, wantErr) {
		t.Fatalf("err = %v, want %v", err, wantErr)
	}
	if got != want || math.Signbit(got) != math.Signbit(want) {
		t.Fatalf("got %v, want %v", got, want)
	}
}

func TestBinary(t *testing.T) {
	tests := []struct {
		name    string
		fn      func(a, b float64) (float64, error)
		a, b    float64
		want    float64
		wantErr error
	}{
		{"add", Add, 2, 3, 5, nil},
		{"A10 add keeps float artifacts", Add, 0.1, 0.2, 0.30000000000000004, nil},
		{"add overflow", Add, math.MaxFloat64, math.MaxFloat64, 0, ErrOutOfRange},
		{"subtract", Subtract, 5, 8, -3, nil},
		{"subtract overflow", Subtract, -math.MaxFloat64, math.MaxFloat64, 0, ErrOutOfRange},
		{"multiply", Multiply, 4, 2.5, 10, nil},
		{"multiply overflow", Multiply, 1e308, 10, 0, ErrOutOfRange},
		{"A7 negative zero is returned as 0", Multiply, -1, 0, 0, nil},
		{"divide", Divide, 10, 4, 2.5, nil},
		{"divide by zero", Divide, 1, 0, 0, ErrDivisionByZero},
		{"divide zero by zero", Divide, 0, 0, 0, ErrDivisionByZero},
		{"divide by negative zero", Divide, 1, math.Copysign(0, -1), 0, ErrDivisionByZero},
		{"divide overflow", Divide, 1e308, 0.1, 0, ErrOutOfRange},
		{"power", Power, 2, 10, 1024, nil},
		{"power negative exponent", Power, 2, -1, 0.5, nil},
		{"A8 zero to the zero is 1", Power, 0, 0, 1, nil},
		{"power undefined", Power, -8, 0.5, 0, ErrUndefined},
		{"power overflow", Power, 10, 400, 0, ErrOutOfRange},
		{"power zero to negative", Power, 0, -1, 0, ErrOutOfRange},
	}
	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			got, err := tc.fn(tc.a, tc.b)
			check(t, got, tc.want, err, tc.wantErr)
		})
	}
}

func TestUnary(t *testing.T) {
	tests := []struct {
		name    string
		fn      func(a float64) (float64, error)
		a       float64
		want    float64
		wantErr error
	}{
		{"sqrt", Sqrt, 9, 3, nil},
		{"sqrt irrational", Sqrt, 2, 1.4142135623730951, nil},
		{"sqrt zero", Sqrt, 0, 0, nil},
		{"sqrt negative", Sqrt, -1, 0, ErrNegativeSqrt},
		{"A9 percentage", Percentage, 50, 0.5, nil},
		{"A9 percentage negative", Percentage, -20, -0.2, nil},
	}
	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			got, err := tc.fn(tc.a)
			check(t, got, tc.want, err, tc.wantErr)
		})
	}
}
