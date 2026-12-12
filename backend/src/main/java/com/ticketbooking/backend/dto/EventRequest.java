package com.ticketbooking.backend.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record EventRequest(
        @NotBlank(message = "Event code is required")
        @Size(max = 30, message = "Event code must be at most 30 characters")
        String eventCode,

        @NotBlank(message = "Event name is required")
        @Size(max = 150, message = "Event name must be at most 150 characters")
        String name,

        @NotBlank(message = "Venue is required")
        @Size(max = 150, message = "Venue must be at most 150 characters")
        String venue,

        @NotBlank(message = "Category is required")
        @Size(max = 30, message = "Category must be at most 30 characters")
        String category,

        @NotNull(message = "Event date and time is required")
        LocalDateTime eventDateTime,

        @NotNull(message = "Ticket price is required")
        @DecimalMin(value = "0.00", message = "Ticket price cannot be negative")
        BigDecimal ticketPrice,

        @NotNull(message = "Seats available is required")
        @Min(value = 0, message = "Seats available cannot be negative")
        Integer seatsAvailable
) {
}
