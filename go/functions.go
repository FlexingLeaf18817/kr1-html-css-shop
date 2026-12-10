package main

import (
	"errors"
	"math"
)

// CalculateDiscount calculates the final price after applying a discount.
// price is the original price in rubles; discountPercent must be from 0 to 100.
func CalculateDiscount(price float64, discountPercent float64) (float64, error) {
	if price < 0 {
		return 0, errors.New("price cannot be negative")
	}
	if discountPercent < 0 || discountPercent > 100 {
		return 0, errors.New("discount must be between 0 and 100 percent")
	}

	finalPrice := price * (1 - discountPercent/100)
	return math.Round(finalPrice*100) / 100, nil
}

// CalculateLoyaltyPoints awards 1 loyalty point for every complete 100 rubles spent.
func CalculateLoyaltyPoints(purchaseAmount float64) (int, error) {
	if purchaseAmount < 0 {
		return 0, errors.New("purchase amount cannot be negative")
	}

	points := int(purchaseAmount / 100)
	return points, nil
}
