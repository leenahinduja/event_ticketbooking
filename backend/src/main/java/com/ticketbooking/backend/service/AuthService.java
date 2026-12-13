package com.ticketbooking.backend.service;

import com.ticketbooking.backend.dto.AuthResponse;
import com.ticketbooking.backend.dto.LoginRequest;
import com.ticketbooking.backend.dto.RegisterRequest;
import com.ticketbooking.backend.dto.UserDto;
import com.ticketbooking.backend.entity.Role;
import com.ticketbooking.backend.entity.User;
import com.ticketbooking.backend.exception.BadRequestException;
import com.ticketbooking.backend.exception.DuplicateResourceException;
import com.ticketbooking.backend.repository.UserRepository;
import com.ticketbooking.backend.security.JwtService;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Handles user registration and authentication.
 */
@Service
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final AuthenticationManager authenticationManager;

    public AuthService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            AuthenticationManager authenticationManager
    ) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.authenticationManager = authenticationManager;
    }

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        String normalizedEmail = request.email().trim().toLowerCase();
        if (userRepository.existsByEmail(normalizedEmail)) {
            throw new DuplicateResourceException("An account with this email already exists");
        }

        Role assignedRole = request.accountType() != null ? request.accountType() : Role.USER;
        User user = new User(
                request.name().trim(),
                normalizedEmail,
                passwordEncoder.encode(request.password()),
                assignedRole
        );
        User saved = userRepository.save(user);
        String token = jwtService.generateToken(saved);
        return new AuthResponse(token, UserDto.from(saved));
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request) {
        String normalizedEmail = request.email().trim().toLowerCase();
        authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(normalizedEmail, request.password())
        );

        User user = userRepository.findByEmail(normalizedEmail)
                .orElseThrow();
        if (request.accountType() != null && user.getRole() != request.accountType()) {
            String expectedTab = user.getRole() == Role.ADMIN ? "Admin" : "User";
            throw new BadRequestException(
                    "This account is registered as " + user.getRole().name()
                            + ". Please sign in on the " + expectedTab + " tab."
            );
        }
        String token = jwtService.generateToken(user);
        return new AuthResponse(token, UserDto.from(user));
    }
}
