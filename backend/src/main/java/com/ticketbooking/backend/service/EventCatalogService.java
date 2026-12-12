package com.ticketbooking.backend.service;

import com.ticketbooking.backend.dto.EventRequest;
import com.ticketbooking.backend.dto.EventResponse;
import com.ticketbooking.backend.entity.Event;
import com.ticketbooking.backend.exception.BadRequestException;
import com.ticketbooking.backend.exception.DuplicateResourceException;
import com.ticketbooking.backend.exception.ResourceNotFoundException;
import com.ticketbooking.backend.repository.EventRepository;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

@Service
@Transactional(readOnly = true)
public class EventCatalogService {

    private final EventRepository eventRepository;
    private final EventMapper eventMapper;

    public EventCatalogService(EventRepository eventRepository, EventMapper eventMapper) {
        this.eventRepository = eventRepository;
        this.eventMapper = eventMapper;
    }

    @Transactional
    public EventResponse create(EventRequest req) {
        String code = req.eventCode().trim();
        if (eventRepository.existsByEventCode(code)) {
            throw new DuplicateResourceException("An event with code '" + code + "' already exists");
        }
        Event event = new Event();
        eventMapper.applyRequest(event, req);
        return eventMapper.toDto(eventRepository.save(event));
    }

    public List<EventResponse> findUpcoming() {
        return eventRepository.findByEventDateTimeAfterOrderByEventDateTimeAsc(LocalDateTime.now())
                .stream()
                .map(eventMapper::toDto)
                .toList();
    }

    public List<EventResponse> searchUpcoming(
            String name,
            String venue,
            String category,
            LocalDateTime from,
            LocalDateTime to,
            BigDecimal minPrice,
            BigDecimal maxPrice
    ) {
        if (from != null && to != null && from.isAfter(to)) {
            throw new BadRequestException("'from' date-time must not be after 'to' date-time");
        }
        if (minPrice != null && maxPrice != null && minPrice.compareTo(maxPrice) > 0) {
            throw new BadRequestException("minPrice must not exceed maxPrice");
        }

        Specification<Event> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            predicates.add(cb.greaterThan(root.get("eventDateTime"), LocalDateTime.now()));

            if (hasText(name)) {
                predicates.add(cb.like(
                        cb.lower(root.get("name")),
                        "%" + name.trim().toLowerCase(Locale.ROOT) + "%"
                ));
            }
            if (hasText(venue)) {
                predicates.add(cb.like(
                        cb.lower(root.get("venue")),
                        "%" + venue.trim().toLowerCase(Locale.ROOT) + "%"
                ));
            }
            if (hasText(category)) {
                predicates.add(cb.equal(
                        cb.lower(root.get("category")),
                        category.trim().toLowerCase(Locale.ROOT)
                ));
            }
            if (from != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("eventDateTime"), from));
            }
            if (to != null) {
                predicates.add(cb.lessThanOrEqualTo(root.get("eventDateTime"), to));
            }
            if (minPrice != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("ticketPrice"), minPrice));
            }
            if (maxPrice != null) {
                predicates.add(cb.lessThanOrEqualTo(root.get("ticketPrice"), maxPrice));
            }

            return cb.and(predicates.toArray(Predicate[]::new));
        };

        return eventRepository.findAll(spec, Sort.by(Sort.Direction.ASC, "eventDateTime"))
                .stream()
                .map(eventMapper::toDto)
                .toList();
    }

    private boolean hasText(String value) {
        return value != null && !value.isBlank();
    }

    @Transactional
    public EventResponse update(Long id, EventRequest req) {
        Event event = loadById(id);
        String code = req.eventCode().trim();
        if (eventRepository.existsByEventCodeAndIdNot(code, id)) {
            throw new DuplicateResourceException("An event with code '" + code + "' already exists");
        }
        eventMapper.applyRequest(event, req);
        return eventMapper.toDto(eventRepository.save(event));
    }

    @Transactional
    public void remove(Long id) {
        Event event = loadById(id);
        eventRepository.delete(event);
    }

    public Event loadById(Long id) {
        return eventRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("No event found for id " + id));
    }
}
