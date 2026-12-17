// Package calculator implements the calculator operations as pure functions on
// float64. Every result is finite: a NaN result returns ErrUndefined, an
// infinite one returns ErrOutOfRange, and negative zero is returned as 0.
package calculator

import (
	"errors"
	"math"
)

var (
	// ErrDivisionByZero is returned by Divide when the divisor is 0.
	ErrDivisionByZero = errors.New("cannot divide by zero")
	// ErrNegativeSqrt is returned by Sqrt when the operand is negative.
	ErrNegativeSqrt = errors.New("cannot take the square root of a negative number")
	// ErrUndefined is returned when a result is NaN, e.g. Power(-8, 0.5).
	ErrUndefined = errors.New("result is undefined")
	// ErrOutOfRange is returned when a result overflows float64 to ±Inf.
	ErrOutOfRange = errors.New("result is out of range")
)

// Add returns a + b. It returns ErrOutOfRange if the sum overflows.
func Add(a, b float64) (float64, error) { return checkResult(a + b) }

// Subtract returns a - b. It returns ErrOutOfRange if the difference overflows.
func Subtract(a, b float64) (float64, error) { return checkResult(a - b) }

// Multiply returns a × b. It returns ErrOutOfRange if the product overflows.
func Multiply(a, b float64) (float64, error) { return checkResult(a * b) }

// Divide returns a / b. It returns ErrDivisionByZero if b is 0, and
// ErrOutOfRange if the quotient overflows.
func Divide(a, b float64) (float64, error) {
	// a / 0 yields ±Inf or NaN, which checkResult would report with the wrong error;
	// b == 0 also matches -0.
	if b == 0 {
		return 0, ErrDivisionByZero
	}
	return checkResult(a / b)
}

// Power returns a raised to b, following math.Pow, so Power(0, 0) is 1. It
// returns ErrUndefined if the result is NaN and ErrOutOfRange if it is
// infinite, as in Power(0, -1).
func Power(a, b float64) (float64, error) { return checkResult(math.Pow(a, b)) }

// Sqrt returns the square root of a. It returns ErrNegativeSqrt if a is
// negative.
func Sqrt(a float64) (float64, error) {
	// Checked before computing so the error names the operand, not a generic NaN.
	if a < 0 {
		return 0, ErrNegativeSqrt
	}
	return checkResult(math.Sqrt(a))
}

// Percentage returns a / 100. It never returns an error.
func Percentage(a float64) (float64, error) { return checkResult(a / 100) }

func checkResult(r float64) (float64, error) {
	switch {
	case math.IsNaN(r):
		return 0, ErrUndefined
	case math.IsInf(r, 0):
		return 0, ErrOutOfRange
	case r == 0:
		// Collapses -0 into 0 (A7), since JSON would otherwise encode it as -0.
		return 0, nil
	}
	return r, nil
}
