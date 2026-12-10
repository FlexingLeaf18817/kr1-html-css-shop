package main

import "testing"

func TestCalculateDiscount(t *testing.T) {
	got, err := CalculateDiscount(1000, 15)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if got != 850 {
		t.Fatalf("expected 850, got %.2f", got)
	}
}

func TestCalculateLoyaltyPoints(t *testing.T) {
	got, err := CalculateLoyaltyPoints(1250)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if got != 12 {
		t.Fatalf("expected 12 points, got %d", got)
	}
}
