package com.ticketbooking.backend;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class EventCrudIntegrationTest {

    private static final DateTimeFormatter ISO_FORMAT = DateTimeFormatter.ISO_LOCAL_DATE_TIME;

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private PasswordEncoder passwordEncoder;

    private String adminToken;
    private String userToken;

    @BeforeEach
    void setUp() throws Exception {
        jdbcTemplate.execute("DELETE FROM bookings");
        jdbcTemplate.execute("DELETE FROM events");
        jdbcTemplate.execute("DELETE FROM users");

        jdbcTemplate.update(
                "INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)",
                "Admin User",
                "admin@example.com",
                passwordEncoder.encode("AdminPass123!"),
                "ADMIN"
        );
        adminToken = loginAndGetToken("admin@example.com", "AdminPass123!");

        String registerBody = objectMapper.writeValueAsString(Map.of(
                "name", "Normal User",
                "email", "user@example.com",
                "password", "UserPass123!"
        ));
        MvcResult regResult = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(registerBody))
                .andExpect(status().isCreated())
                .andReturn();
        userToken = objectMapper.readTree(regResult.getResponse().getContentAsString()).get("token").asString();
    }

    private String loginAndGetToken(String email, String password) throws Exception {
        String body = objectMapper.writeValueAsString(Map.of("email", email, "password", password));
        MvcResult result = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).get("token").asString();
    }

    @Test
    void getEvents_shouldRequireAuthentication() throws Exception {
        mockMvc.perform(get("/api/events"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void createEvent_shouldBeForbiddenForNormalUser() throws Exception {
        String body = eventPayload("EVT-101", "Rock Night", "Mumbai Arena", "concert",
                LocalDateTime.now().plusDays(10), new BigDecimal("1499.00"), 100);

        mockMvc.perform(post("/api/events")
                        .header("Authorization", "Bearer " + userToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isForbidden());
    }

    @Test
    void createEvent_shouldSucceedForAdmin() throws Exception {
        LocalDateTime eventDate = LocalDateTime.now().plusDays(10).withNano(0);
        String body = eventPayload("EVT-101", "Rock Night", "Mumbai Arena", "concert",
                eventDate, new BigDecimal("1499.50"), 250);

        mockMvc.perform(post("/api/events")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").isNumber())
                .andExpect(jsonPath("$.eventCode").value("EVT-101"))
                .andExpect(jsonPath("$.name").value("Rock Night"))
                .andExpect(jsonPath("$.venue").value("Mumbai Arena"))
                .andExpect(jsonPath("$.category").value("concert"))
                .andExpect(jsonPath("$.ticketPrice").value(1499.50))
                .andExpect(jsonPath("$.seatsAvailable").value(250));
    }

    @Test
    void createEvent_shouldRejectDuplicateEventCode() throws Exception {
        String first = eventPayload("EVT-DUP", "First Event", "Hall A", "conference",
                LocalDateTime.now().plusDays(5), new BigDecimal("500.00"), 50);
        String second = eventPayload("EVT-DUP", "Second Event", "Hall B", "conference",
                LocalDateTime.now().plusDays(6), new BigDecimal("600.00"), 60);

        mockMvc.perform(post("/api/events")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(first))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/events")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(second))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").isNotEmpty());
    }

    @Test
    void createEvent_shouldRejectInvalidFields() throws Exception {
        String body = eventPayload("", "", "Arena", "concert",
                LocalDateTime.now().plusDays(3), new BigDecimal("-10.00"), -5);

        mockMvc.perform(post("/api/events")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").isNotEmpty());
    }

    @Test
    void getEvents_shouldReturnOnlyUpcomingEventsSortedByDate() throws Exception {
        jdbcTemplate.update(
                "INSERT INTO events (event_code, name, venue, category, event_date_time, ticket_price, seats_available) VALUES (?, ?, ?, ?, ?, ?, ?)",
                "EVT-PAST", "Old Show", "Old Hall", "theatre",
                LocalDateTime.now().minusDays(2).withNano(0), new BigDecimal("200.00"), 10
        );
        jdbcTemplate.update(
                "INSERT INTO events (event_code, name, venue, category, event_date_time, ticket_price, seats_available) VALUES (?, ?, ?, ?, ?, ?, ?)",
                "EVT-LATER", "Later Show", "Hall B", "concert",
                LocalDateTime.now().plusDays(15).withNano(0), new BigDecimal("900.00"), 40
        );
        jdbcTemplate.update(
                "INSERT INTO events (event_code, name, venue, category, event_date_time, ticket_price, seats_available) VALUES (?, ?, ?, ?, ?, ?, ?)",
                "EVT-SOON", "Soon Show", "Hall A", "sports",
                LocalDateTime.now().plusDays(3).withNano(0), new BigDecimal("400.00"), 20
        );

        MvcResult result = mockMvc.perform(get("/api/events")
                        .header("Authorization", "Bearer " + userToken))
                .andExpect(status().isOk())
                .andReturn();

        JsonNode list = objectMapper.readTree(result.getResponse().getContentAsString());
        assertThat(list.size()).isEqualTo(2);
        assertThat(list.get(0).get("eventCode").asString()).isEqualTo("EVT-SOON");
        assertThat(list.get(1).get("eventCode").asString()).isEqualTo("EVT-LATER");
    }

    @Test
    void updateEvent_shouldUpdateDetailsAndRejectCollidingEventCode() throws Exception {
        long id1 = createEventAndReturnId("EVT-1", "Show One", "Venue 1", "concert",
                LocalDateTime.now().plusDays(5), new BigDecimal("300.00"), 100);
        createEventAndReturnId("EVT-2", "Show Two", "Venue 2", "sports",
                LocalDateTime.now().plusDays(7), new BigDecimal("450.00"), 80);

        String validUpdate = eventPayload("EVT-1", "Show One Updated", "New Venue", "theatre",
                LocalDateTime.now().plusDays(8).withNano(0), new BigDecimal("350.00"), 120);
        mockMvc.perform(put("/api/events/" + id1)
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(validUpdate))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Show One Updated"))
                .andExpect(jsonPath("$.venue").value("New Venue"))
                .andExpect(jsonPath("$.seatsAvailable").value(120));

        String collidingUpdate = eventPayload("EVT-2", "Show One", "Venue 1", "concert",
                LocalDateTime.now().plusDays(8).withNano(0), new BigDecimal("350.00"), 120);
        mockMvc.perform(put("/api/events/" + id1)
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(collidingUpdate))
                .andExpect(status().isConflict());

        mockMvc.perform(put("/api/events/" + id1)
                        .header("Authorization", "Bearer " + userToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(validUpdate))
                .andExpect(status().isForbidden());

        mockMvc.perform(put("/api/events/999999")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(validUpdate))
                .andExpect(status().isNotFound());
    }

    @Test
    void deleteEvent_shouldDeleteForAdminAndReturn404WhenMissing() throws Exception {
        long id = createEventAndReturnId("EVT-DEL", "Temp Event", "Temp Venue", "conference",
                LocalDateTime.now().plusDays(4), new BigDecimal("199.00"), 30);

        mockMvc.perform(delete("/api/events/" + id)
                        .header("Authorization", "Bearer " + userToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(delete("/api/events/" + id)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isNoContent());

        mockMvc.perform(delete("/api/events/" + id)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isNotFound());
    }

    private long createEventAndReturnId(
            String code,
            String name,
            String venue,
            String category,
            LocalDateTime dateTime,
            BigDecimal price,
            int seats
    ) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/events")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(eventPayload(code, name, venue, category, dateTime, price, seats)))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).get("id").asLong();
    }

    private String eventPayload(
            String code,
            String name,
            String venue,
            String category,
            LocalDateTime dateTime,
            BigDecimal price,
            int seats
    ) {
        return objectMapper.writeValueAsString(Map.of(
                "eventCode", code,
                "name", name,
                "venue", venue,
                "category", category,
                "eventDateTime", dateTime.withNano(0).format(ISO_FORMAT),
                "ticketPrice", price,
                "seatsAvailable", seats
        ));
    }
}
