package com.ticketbooking.backend.service;

import com.ticketbooking.backend.dto.EventRequest;
import com.ticketbooking.backend.dto.EventResponse;
import com.ticketbooking.backend.entity.Event;
import org.springframework.stereotype.Component;

@Component
public class EventMapper {

    public void applyRequest(Event target, EventRequest source) {
        target.setEventCode(source.eventCode().trim());
        target.setName(source.name().trim());
        target.setVenue(source.venue().trim());
        target.setCategory(source.category().trim());
        target.setEventDateTime(source.eventDateTime());
        target.setTicketPrice(source.ticketPrice());
        target.setSeatsAvailable(source.seatsAvailable());
    }

    public EventResponse toDto(Event entity) {
        return new EventResponse(
                entity.getId(),
                entity.getEventCode(),
                entity.getName(),
                entity.getVenue(),
                entity.getCategory(),
                entity.getEventDateTime(),
                entity.getTicketPrice(),
                entity.getSeatsAvailable()
        );
    }
}
