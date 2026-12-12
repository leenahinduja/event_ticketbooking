package com.ticketbooking.backend.dto;

public record AuthResponse(
        String token,
        UserDto user
) {
}
