package com.ticketbooking.backend.dto;

import com.ticketbooking.backend.entity.Booking;
import com.ticketbooking.backend.entity.BookingStatus;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record BookingResponse(
        Long id,
        Long userId,
        Long eventId,
        String eventCode,
        String eventName,
        String venue,
        LocalDateTime eventDateTime,
        Integer tickets,
        BigDecimal totalPrice,
        LocalDateTime bookedAt,
        BookingStatus status
) {
    public static BookingResponse from(Booking booking) {
        return new BookingResponse(
                booking.getId(),
                booking.getUser().getId(),
                booking.getEvent().getId(),
                booking.getEvent().getEventCode(),
                booking.getEvent().getName(),
                booking.getEvent().getVenue(),
                booking.getEvent().getEventDateTime(),
                booking.getTickets(),
                booking.getTotalPrice(),
                booking.getBookedAt(),
                booking.getStatus()
        );
    }
}
