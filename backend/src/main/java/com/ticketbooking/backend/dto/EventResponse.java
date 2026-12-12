package com.ticketbooking.backend.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record EventResponse(
        Long id,
        String eventCode,
        String name,
        String venue,
        String category,
        LocalDateTime eventDateTime,
        BigDecimal ticketPrice,
        Integer seatsAvailable
) {
}
