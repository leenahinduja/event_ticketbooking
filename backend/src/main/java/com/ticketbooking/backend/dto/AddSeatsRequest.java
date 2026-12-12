package com.ticketbooking.backend.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import tools.jackson.databind.annotation.JsonDeserialize;

public record AddSeatsRequest(
        @NotNull(message = "Seats must be a whole number of at least 1")
        @Min(value = 1, message = "Seats must be at least 1")
        @JsonDeserialize(using = StrictWholeIntegerDeserializer.class)
        Integer seats
) {
}
