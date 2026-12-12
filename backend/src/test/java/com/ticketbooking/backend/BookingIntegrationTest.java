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
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class BookingIntegrationTest {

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
    private String otherUserToken;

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
        userToken = registerAndGetToken("User One", "user1@example.com", "UserPass123!");
        otherUserToken = registerAndGetToken("User Two", "user2@example.com", "UserPass123!");
    }

    @Test
    void allBookingEndpoints_shouldRequireAuthentication() throws Exception {
        long eventId = createFutureEvent("EVT-AUTH", "Auth Show", new BigDecimal("500.00"), 10);

        mockMvc.perform(post("/api/events/" + eventId + "/book")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"tickets\": 1}"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/events/" + eventId + "/add-seats")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"seats\": 10}"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/bookings/me"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/bookings/1/cancel"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void bookEvent_shouldCreateConfirmedBookingAndDecreaseSeats() throws Exception {
        long eventId = createFutureEvent("EVT-BOOK", "Rock Night", new BigDecimal("750.50"), 10);

        mockMvc.perform(post("/api/events/" + eventId + "/book")
                        .header("Authorization", "Bearer " + userToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"tickets\": 2}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").isNumber())
                .andExpect(jsonPath("$.eventId").value(eventId))
                .andExpect(jsonPath("$.eventCode").value("EVT-BOOK"))
                .andExpect(jsonPath("$.tickets").value(2))
                .andExpect(jsonPath("$.totalPrice").value(1501.00))
                .andExpect(jsonPath("$.bookedAt").isNotEmpty())
                .andExpect(jsonPath("$.status").value("CONFIRMED"));

        assertThat(getSeatsAvailable(eventId)).isEqualTo(8);
    }

    @Test
    void bookEvent_shouldRejectInvalidTicketPayloadsWithoutChangingSeats() throws Exception {
        long eventId = createFutureEvent("EVT-VAL", "Validation Show", new BigDecimal("400.00"), 10);

        List<String> invalidBodies = List.of(
                "{\"tickets\": 0}",
                "{\"tickets\": -3}",
                "{\"tickets\": 2.5}",
                "{\"tickets\": \"2\"}",
                "{}",
                "{\"tickets\": null}"
        );

        for (String body : invalidBodies) {
            mockMvc.perform(post("/api/events/" + eventId + "/book")
                            .header("Authorization", "Bearer " + userToken)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(body))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.message").isNotEmpty());
        }

        assertThat(getSeatsAvailable(eventId)).isEqualTo(10);
        assertThat(countBookingsForEvent(eventId)).isZero();
    }

    @Test
    void bookEvent_shouldRejectWhenInsufficientSeatsOrPastEvent() throws Exception {
        long eventId = createFutureEvent("EVT-CAP", "Small Show", new BigDecimal("300.00"), 3);

        mockMvc.perform(post("/api/events/" + eventId + "/book")
                        .header("Authorization", "Bearer " + userToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"tickets\": 4}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").isNotEmpty());
        assertThat(getSeatsAvailable(eventId)).isEqualTo(3);

        long pastEventId = insertPastEvent("EVT-PAST", "Old Show", new BigDecimal("200.00"), 20);
        mockMvc.perform(post("/api/events/" + pastEventId + "/book")
                        .header("Authorization", "Bearer " + userToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"tickets\": 1}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").isNotEmpty());
        assertThat(getSeatsAvailable(pastEventId)).isEqualTo(20);
    }

    @Test
    void addSeats_shouldBeAdminOnlyAndRequireWholePositiveNumber() throws Exception {
        long eventId = createFutureEvent("EVT-SEATS", "Seat Show", new BigDecimal("500.00"), 10);

        mockMvc.perform(post("/api/events/" + eventId + "/add-seats")
                        .header("Authorization", "Bearer " + userToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"seats\": 50}"))
                .andExpect(status().isForbidden());

        List<String> invalidBodies = List.of(
                "{\"seats\": 0}",
                "{\"seats\": -5}",
                "{\"seats\": 2.5}",
                "{\"seats\": \"2\"}",
                "{}"
        );
        for (String body : invalidBodies) {
            mockMvc.perform(post("/api/events/" + eventId + "/add-seats")
                            .header("Authorization", "Bearer " + adminToken)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(body))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.message").isNotEmpty());
        }
        assertThat(getSeatsAvailable(eventId)).isEqualTo(10);

        mockMvc.perform(post("/api/events/" + eventId + "/add-seats")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"seats\": 50}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.seatsAvailable").value(60));
    }

    @Test
    void myBookings_shouldReturnOnlyCurrentUsersBookingsAndPreserveTotalPriceAfterEventPriceChanges() throws Exception {
        long eventId = createFutureEvent("EVT-PRICE", "Price Show", new BigDecimal("500.00"), 20);

        mockMvc.perform(post("/api/events/" + eventId + "/book")
                        .header("Authorization", "Bearer " + userToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"tickets\": 2}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.totalPrice").value(1000.00));

        mockMvc.perform(post("/api/events/" + eventId + "/book")
                        .header("Authorization", "Bearer " + otherUserToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"tickets\": 1}"))
                .andExpect(status().isCreated());

        String priceUpdate = objectMapper.writeValueAsString(Map.of(
                "eventCode", "EVT-PRICE",
                "name", "Price Show",
                "venue", "Main Hall",
                "category", "concert",
                "eventDateTime", LocalDateTime.now().plusDays(10).withNano(0).format(ISO_FORMAT),
                "ticketPrice", new BigDecimal("900.00"),
                "seatsAvailable", 17
        ));
        mockMvc.perform(put("/api/events/" + eventId)
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(priceUpdate))
                .andExpect(status().isOk());

        MvcResult result = mockMvc.perform(get("/api/bookings/me")
                        .header("Authorization", "Bearer " + userToken))
                .andExpect(status().isOk())
                .andReturn();

        JsonNode bookings = objectMapper.readTree(result.getResponse().getContentAsString());
        assertThat(bookings.size()).isEqualTo(1);
        assertThat(bookings.get(0).get("tickets").asInt()).isEqualTo(2);
        assertThat(bookings.get(0).get("totalPrice").decimalValue()).isEqualByComparingTo("1000.00");
        assertThat(bookings.get(0).get("status").asString()).isEqualTo("CONFIRMED");
    }

    @Test
    void cancelBooking_shouldReturnSeatsOnceAndRejectOtherUserOrAfterStart() throws Exception {
        long eventId = createFutureEvent("EVT-CAN", "Cancel Show", new BigDecimal("250.00"), 10);
        long bookingId = bookAndReturnId(eventId, userToken, 3);
        assertThat(getSeatsAvailable(eventId)).isEqualTo(7);

        mockMvc.perform(post("/api/bookings/" + bookingId + "/cancel")
                        .header("Authorization", "Bearer " + otherUserToken))
                .andExpect(status().isForbidden());
        assertThat(getSeatsAvailable(eventId)).isEqualTo(7);

        mockMvc.perform(post("/api/bookings/" + bookingId + "/cancel")
                        .header("Authorization", "Bearer " + userToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CANCELLED"));
        assertThat(getSeatsAvailable(eventId)).isEqualTo(10);

        mockMvc.perform(post("/api/bookings/" + bookingId + "/cancel")
                        .header("Authorization", "Bearer " + userToken))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").isNotEmpty());
        assertThat(getSeatsAvailable(eventId)).isEqualTo(10);

        long futureThenPastEventId = createFutureEvent("EVT-START", "Started Show", new BigDecimal("250.00"), 10);
        long startedBookingId = bookAndReturnId(futureThenPastEventId, userToken, 2);
        jdbcTemplate.update(
                "UPDATE events SET event_date_time = ? WHERE id = ?",
                LocalDateTime.now().minusMinutes(5).withNano(0),
                futureThenPastEventId
        );

        mockMvc.perform(post("/api/bookings/" + startedBookingId + "/cancel")
                        .header("Authorization", "Bearer " + userToken))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").isNotEmpty());
        assertThat(getSeatsAvailable(futureThenPastEventId)).isEqualTo(8);
    }

    @Test
    void deleteEvent_shouldRejectWhenEventHasBookings() throws Exception {
        long eventId = createFutureEvent("EVT-NODEL", "Booked Show", new BigDecimal("600.00"), 10);
        bookAndReturnId(eventId, userToken, 2);

        mockMvc.perform(delete("/api/events/" + eventId)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").isNotEmpty());

        Integer eventCount = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM events WHERE id = ?", Integer.class, eventId);
        assertThat(eventCount).isEqualTo(1);
    }

    @Test
    void concurrentBookingsForLastSeats_shouldNotOverbook() throws Exception {
        long eventId = createFutureEvent("EVT-RACE", "Hot Show", new BigDecimal("500.00"), 3);
        int threadCount = 6;
        ExecutorService executor = Executors.newFixedThreadPool(threadCount);
        CyclicBarrier barrier = new CyclicBarrier(threadCount);

        try {
            List<Callable<Integer>> tasks = new ArrayList<>();
            for (int i = 0; i < threadCount; i++) {
                String token = (i % 2 == 0) ? userToken : otherUserToken;
                tasks.add(() -> {
                    barrier.await();
                    return mockMvc.perform(post("/api/events/" + eventId + "/book")
                                    .header("Authorization", "Bearer " + token)
                                    .contentType(MediaType.APPLICATION_JSON)
                                    .content("{\"tickets\": 1}"))
                            .andReturn()
                            .getResponse()
                            .getStatus();
                });
            }

            List<Future<Integer>> futures = executor.invokeAll(tasks);
            List<Integer> statuses = new ArrayList<>();
            for (Future<Integer> future : futures) {
                statuses.add(future.get());
            }

            assertThat(statuses.stream().filter(s -> s == 201).count()).isEqualTo(3);
            assertThat(statuses.stream().filter(s -> s == 400).count()).isEqualTo(3);
            assertThat(getSeatsAvailable(eventId)).isZero();

            Integer bookedTickets = jdbcTemplate.queryForObject(
                    "SELECT COALESCE(SUM(tickets), 0) FROM bookings WHERE event_id = ? AND status = 'CONFIRMED'",
                    Integer.class, eventId);
            assertThat(bookedTickets).isEqualTo(3);
        } finally {
            executor.shutdownNow();
        }
    }

    @Test
    void concurrentCancelTwice_shouldReturnSeatsOnlyOnce() throws Exception {
        long eventId = createFutureEvent("EVT-RACE-CAN", "Double Cancel Show", new BigDecimal("500.00"), 10);
        long bookingId = bookAndReturnId(eventId, userToken, 4);
        assertThat(getSeatsAvailable(eventId)).isEqualTo(6);

        ExecutorService executor = Executors.newFixedThreadPool(2);
        CyclicBarrier barrier = new CyclicBarrier(2);

        try {
            Callable<Integer> cancelTask = () -> {
                barrier.await();
                return mockMvc.perform(post("/api/bookings/" + bookingId + "/cancel")
                                .header("Authorization", "Bearer " + userToken))
                        .andReturn()
                        .getResponse()
                        .getStatus();
            };

            List<Future<Integer>> futures = executor.invokeAll(List.of(cancelTask, cancelTask));
            List<Integer> statuses = List.of(futures.get(0).get(), futures.get(1).get());

            assertThat(statuses).containsExactlyInAnyOrder(200, 400);
            assertThat(getSeatsAvailable(eventId)).isEqualTo(10);
        } finally {
            executor.shutdownNow();
        }
    }

    @Test
    void concurrentAdminUpdateAndBooking_shouldNotOverwriteBooking() throws Exception {
        ExecutorService executor = Executors.newFixedThreadPool(2);
        try {
            for (int attempt = 0; attempt < 5; attempt++) {
                String code = "EVT-UPD-" + attempt;
                long eventId = createFutureEvent(code, "Original Show", new BigDecimal("100.00"), 10);
                String updateBody = objectMapper.writeValueAsString(Map.of(
                        "eventCode", code,
                        "name", "Updated Show",
                        "venue", "Main Hall",
                        "category", "concert",
                        "eventDateTime", LocalDateTime.now().plusDays(10).withNano(0).format(ISO_FORMAT),
                        "ticketPrice", new BigDecimal("150.00"),
                        "seatsAvailable", 10
                ));

                CyclicBarrier barrier = new CyclicBarrier(2);
                Callable<Integer> bookTask = () -> {
                    barrier.await();
                    return mockMvc.perform(post("/api/events/" + eventId + "/book")
                                    .header("Authorization", "Bearer " + userToken)
                                    .contentType(MediaType.APPLICATION_JSON)
                                    .content("{\"tickets\": 3}"))
                            .andReturn()
                            .getResponse()
                            .getStatus();
                };
                Callable<Integer> updateTask = () -> {
                    barrier.await();
                    return mockMvc.perform(put("/api/events/" + eventId)
                                    .header("Authorization", "Bearer " + adminToken)
                                    .contentType(MediaType.APPLICATION_JSON)
                                    .content(updateBody))
                            .andReturn()
                            .getResponse()
                            .getStatus();
                };

                List<Future<Integer>> futures = executor.invokeAll(List.of(bookTask, updateTask));
                int bookStatus = futures.get(0).get();
                int updateStatus = futures.get(1).get();
                assertThat(bookStatus).isEqualTo(201);
                assertThat(updateStatus).isIn(200, 409);

                assertThat(getSeatsAvailable(eventId)).isEqualTo(7);
                Map<String, Object> row = jdbcTemplate.queryForMap(
                        "SELECT name, ticket_price FROM events WHERE id = ?", eventId);
                if (updateStatus == 200) {
                    assertThat(row.get("name")).isEqualTo("Updated Show");
                    assertThat((BigDecimal) row.get("ticket_price")).isEqualByComparingTo("150.00");
                } else {
                    assertThat(row.get("name")).isEqualTo("Original Show");
                    assertThat((BigDecimal) row.get("ticket_price")).isEqualByComparingTo("100.00");
                }
                assertThat(countBookingsForEvent(eventId)).isEqualTo(1);
            }
        } finally {
            executor.shutdownNow();
        }
    }

    @Test
    void updateEvent_whenEventHasBookings_shouldRejectChangedSeatsWith409AndSaveNothing_whileAllowingUnchangedSeats() throws Exception {
        long eventId = createFutureEvent("EVT-SEAT-LOCK", "Before Update", new BigDecimal("200.00"), 10);
        bookAndReturnId(eventId, userToken, 3);
        assertThat(getSeatsAvailable(eventId)).isEqualTo(7);

        String changedSeatsBody = objectMapper.writeValueAsString(Map.of(
                "eventCode", "EVT-SEAT-LOCK",
                "name", "Should Not Save",
                "venue", "Changed Venue",
                "category", "theatre",
                "eventDateTime", LocalDateTime.now().plusDays(12).withNano(0).format(ISO_FORMAT),
                "ticketPrice", new BigDecimal("999.00"),
                "seatsAvailable", 15
        ));

        MvcResult conflictResult = mockMvc.perform(put("/api/events/" + eventId)
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(changedSeatsBody))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").isNotEmpty())
                .andReturn();

        String errorMessage = objectMapper.readTree(conflictResult.getResponse().getContentAsString())
                .get("message").asString().toLowerCase();
        assertThat(errorMessage).contains("add-seats");

        Map<String, Object> unchangedRow = jdbcTemplate.queryForMap(
                "SELECT name, venue, ticket_price, seats_available FROM events WHERE id = ?", eventId);
        assertThat(unchangedRow.get("name")).isEqualTo("Before Update");
        assertThat(unchangedRow.get("venue")).isEqualTo("Main Hall");
        assertThat((BigDecimal) unchangedRow.get("ticket_price")).isEqualByComparingTo("200.00");
        assertThat(unchangedRow.get("seats_available")).isEqualTo(7);

        String sameSeatsBody = objectMapper.writeValueAsString(Map.of(
                "eventCode", "EVT-SEAT-LOCK",
                "name", "Updated Details",
                "venue", "Updated Venue",
                "category", "concert",
                "eventDateTime", LocalDateTime.now().plusDays(12).withNano(0).format(ISO_FORMAT),
                "ticketPrice", new BigDecimal("250.00"),
                "seatsAvailable", 7
        ));

        mockMvc.perform(put("/api/events/" + eventId)
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(sameSeatsBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Updated Details"))
                .andExpect(jsonPath("$.seatsAvailable").value(7));
    }

    private String registerAndGetToken(String name, String email, String password) throws Exception {
        String body = objectMapper.writeValueAsString(Map.of(
                "name", name,
                "email", email,
                "password", password
        ));
        MvcResult result = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).get("token").asString();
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

    private long createFutureEvent(String code, String name, BigDecimal price, int seats) throws Exception {
        String body = objectMapper.writeValueAsString(Map.of(
                "eventCode", code,
                "name", name,
                "venue", "Main Hall",
                "category", "concert",
                "eventDateTime", LocalDateTime.now().plusDays(10).withNano(0).format(ISO_FORMAT),
                "ticketPrice", price,
                "seatsAvailable", seats
        ));
        MvcResult result = mockMvc.perform(post("/api/events")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).get("id").asLong();
    }

    private long insertPastEvent(String code, String name, BigDecimal price, int seats) {
        jdbcTemplate.update(
                "INSERT INTO events (event_code, name, venue, category, event_date_time, ticket_price, seats_available) VALUES (?, ?, ?, ?, ?, ?, ?)",
                code, name, "Main Hall", "concert", LocalDateTime.now().minusDays(1).withNano(0), price, seats
        );
        Long id = jdbcTemplate.queryForObject(
                "SELECT id FROM events WHERE event_code = ?", Long.class, code);
        assertThat(id).isNotNull();
        return id;
    }

    private long bookAndReturnId(long eventId, String token, int tickets) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/events/" + eventId + "/book")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"tickets\": " + tickets + "}"))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).get("id").asLong();
    }

    private int getSeatsAvailable(long eventId) {
        Integer seats = jdbcTemplate.queryForObject(
                "SELECT seats_available FROM events WHERE id = ?", Integer.class, eventId);
        assertThat(seats).isNotNull();
        return seats;
    }

    private int countBookingsForEvent(long eventId) {
        Integer count = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM bookings WHERE event_id = ?", Integer.class, eventId);
        assertThat(count).isNotNull();
        return count;
    }
}
