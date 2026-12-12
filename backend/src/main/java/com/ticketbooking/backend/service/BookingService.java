package com.ticketbooking.backend.service;

import com.ticketbooking.backend.dto.BookingResponse;
import com.ticketbooking.backend.entity.Booking;
import com.ticketbooking.backend.entity.BookingStatus;
import com.ticketbooking.backend.entity.Event;
import com.ticketbooking.backend.entity.User;
import com.ticketbooking.backend.exception.BadRequestException;
import com.ticketbooking.backend.exception.ResourceNotFoundException;
import com.ticketbooking.backend.repository.BookingRepository;
import com.ticketbooking.backend.repository.EventRepository;
import com.ticketbooking.backend.repository.UserRepository;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.List;

/**
 * Handles ticket booking, listing user bookings, and booking cancellation with pessimistic row locking.
 */
@Service
public class BookingService {

    private final BookingRepository bookingRepository;
    private final EventRepository eventRepository;
    private final UserRepository userRepository;

    public BookingService(
            BookingRepository bookingRepository,
            EventRepository eventRepository,
            UserRepository userRepository
    ) {
        this.bookingRepository = bookingRepository;
        this.eventRepository = eventRepository;
        this.userRepository = userRepository;
    }

    @Transactional
    public BookingResponse book(String userEmail, Long eventId, int tickets) {
        if (tickets < 1) {
            throw new BadRequestException("Tickets must be at least 1");
        }

        User user = loadUserByEmail(userEmail);
        Event event = eventRepository.findByIdForUpdate(eventId)
                .orElseThrow(() -> new ResourceNotFoundException("No event found for id " + eventId));

        if (!event.getEventDateTime().isAfter(LocalDateTime.now())) {
            throw new BadRequestException("Cannot book an event whose date and time have passed");
        }
        if (tickets > event.getSeatsAvailable()) {
            throw new BadRequestException("Requested tickets exceed available seats");
        }

        event.setSeatsAvailable(event.getSeatsAvailable() - tickets);
        eventRepository.save(event);

        BigDecimal totalPrice = event.getTicketPrice()
                .multiply(BigDecimal.valueOf(tickets))
                .setScale(2, RoundingMode.HALF_UP);

        Booking booking = new Booking(user, event, tickets, totalPrice);
        Booking saved = bookingRepository.save(booking);
        return BookingResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public List<BookingResponse> getMyBookings(String userEmail) {
        User user = loadUserByEmail(userEmail);
        return bookingRepository.findByUserIdWithDetailsOrderByBookedAtDesc(user.getId())
                .stream()
                .map(BookingResponse::from)
                .toList();
    }

    @Transactional
    public BookingResponse cancel(String userEmail, Long bookingId) {
        User user = loadUserByEmail(userEmail);
        Booking booking = bookingRepository.findByIdForUpdate(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("No booking found for id " + bookingId));

        if (!booking.getUser().getId().equals(user.getId())) {
            throw new AccessDeniedException("Only the booking owner can cancel this booking");
        }
        if (booking.getStatus() == BookingStatus.CANCELLED) {
            throw new BadRequestException("Booking is already cancelled");
        }

        Event event = eventRepository.findByIdForUpdate(booking.getEvent().getId())
                .orElseThrow(() -> new ResourceNotFoundException("No event found for booking " + bookingId));

        if (!event.getEventDateTime().isAfter(LocalDateTime.now())) {
            throw new BadRequestException("Cannot cancel a booking after the event has started");
        }

        booking.setStatus(BookingStatus.CANCELLED);
        event.setSeatsAvailable(event.getSeatsAvailable() + booking.getTickets());
        eventRepository.save(event);
        Booking saved = bookingRepository.save(booking);
        return BookingResponse.from(saved);
    }

    private User loadUserByEmail(String email) {
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
    }
}
