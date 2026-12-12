package com.autohublanka.inventory.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

/**
 * The editable part of a stock record. The quantity is never typed in - it changes only through
 * goods receipts, orders and claims, so every change is recorded as a stock movement.
 */
public record InventoryRequest(
        @NotNull(message = "Reorder level is required")
        @PositiveOrZero(message = "Reorder level cannot be negative")
        @Max(value = 100000, message = "Reorder level is too large")
        Integer reorderLevel,

        @Size(max = 80, message = "Location can have at most 80 characters")
        String location
) {
}
