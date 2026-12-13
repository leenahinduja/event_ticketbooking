package com.ticketbooking.backend.controller;

import com.ticketbooking.backend.dto.BookEventRequest;
import com.ticketbooking.backend.dto.BookingResponse;
import com.ticketbooking.backend.service.BookingService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * REST endpoints for booking event tickets, viewing personal bookings, and cancelling bookings.
 */
@RestController
@RequestMapping("/api")
public class BookingController {

    private final BookingService bookingService;

    public BookingController(BookingService bookingService) {
        this.bookingService = bookingService;
    }

    @PostMapping("/events/{id}/book")
    public ResponseEntity<BookingResponse> bookEvent(
            @PathVariable("id") Long id,
            @Valid @RequestBody BookEventRequest request,
            Authentication authentication
    ) {
        BookingResponse response = bookingService.book(authentication.getName(), id, request.tickets());
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping("/bookings/me")
    public ResponseEntity<List<BookingResponse>> getMyBookings(Authentication authentication) {
        return ResponseEntity.ok(bookingService.getMyBookings(authentication.getName()));
    }

    @PostMapping("/bookings/{id}/cancel")
    public ResponseEntity<BookingResponse> cancelBooking(
            @PathVariable("id") Long id,
            Authentication authentication
    ) {
        return ResponseEntity.ok(bookingService.cancel(authentication.getName(), id));
    }
}
