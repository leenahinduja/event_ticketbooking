package com.ticketbooking.backend;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import tools.jackson.databind.ObjectMapper;

import java.math.BigDecimal;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class BookingHttpIntegrationTest {

    @LocalServerPort
    private int port;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private PasswordEncoder passwordEncoder;

    private final HttpClient http = HttpClient.newHttpClient();

    @BeforeEach
    void setUp() {
        jdbcTemplate.execute("DELETE FROM bookings");
        jdbcTemplate.execute("DELETE FROM events");
        jdbcTemplate.execute("DELETE FROM users");
    }

    @Test
    void bookEvent_overRealHttpTomcat_shouldSucceedWith201AndNotTurnErrorsInto401() throws Exception {
        String registerBody = objectMapper.writeValueAsString(Map.of(
                "name", "Http User",
                "email", "httpuser@example.com",
                "password", "Password123!",
                "accountType", "USER"
        ));
        HttpResponse<String> regRes = post("/api/auth/register", registerBody, null);
        assertThat(regRes.statusCode()).isEqualTo(201);
        String userToken = objectMapper.readTree(regRes.body()).get("token").asString();

        jdbcTemplate.update(
                "INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)",
                "Admin", "admin@example.com", passwordEncoder.encode("AdminPass123!"), "ADMIN"
        );
        String adminLoginBody = objectMapper.writeValueAsString(Map.of(
                "email", "admin@example.com",
                "password", "AdminPass123!"
        ));
        HttpResponse<String> adminRes = post("/api/auth/login", adminLoginBody, null);
        String adminToken = objectMapper.readTree(adminRes.body()).get("token").asString();

        String eventBody = objectMapper.writeValueAsString(Map.of(
                "eventCode", "EVT-HTTP",
                "name", "HTTP Show",
                "venue", "Main Arena",
                "category", "concert",
                "eventDateTime", LocalDateTime.now().plusDays(5).withNano(0).format(DateTimeFormatter.ISO_LOCAL_DATE_TIME),
                "ticketPrice", new BigDecimal("500.00"),
                "seatsAvailable", 50
        ));
        HttpResponse<String> eventRes = post("/api/events", eventBody, adminToken);
        assertThat(eventRes.statusCode()).isEqualTo(201);
        long eventId = objectMapper.readTree(eventRes.body()).get("id").asLong();

        HttpResponse<String> bookRes = post("/api/events/" + eventId + "/book", "{\"tickets\": 2}", userToken);
        assertThat(bookRes.statusCode()).isEqualTo(201);
    }

    @Test
    void authenticatedErrors_shouldNotBeTurnedInto401ViaErrorDispatch() throws Exception {
        String registerBody = objectMapper.writeValueAsString(Map.of(
                "name", "Error User",
                "email", "erruser@example.com",
                "password", "Password123!",
                "accountType", "USER"
        ));
        HttpResponse<String> regRes = post("/api/auth/register", registerBody, null);
        assertThat(regRes.statusCode()).isEqualTo(201);
        String userToken = objectMapper.readTree(regRes.body()).get("token").asString();

        HttpResponse<String> notFoundRes = get("/api/does-not-exist", userToken);
        assertThat(notFoundRes.statusCode()).isEqualTo(404);

        HttpResponse<String> badIdRes = post("/api/events/not-a-number/book", "{\"tickets\": 1}", userToken);
        assertThat(badIdRes.statusCode()).isEqualTo(400);
    }

    private HttpResponse<String> get(String path, String token) throws Exception {
        HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create("http://localhost:" + port + path))
                .header("Authorization", "Bearer " + token)
                .GET()
                .build();
        return http.send(request, HttpResponse.BodyHandlers.ofString());
    }

    private HttpResponse<String> post(String path, String jsonBody, String token) throws Exception {
        HttpRequest.Builder builder = HttpRequest.newBuilder()
                .uri(URI.create("http://localhost:" + port + path))
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(jsonBody));
        if (token != null) {
            builder.header("Authorization", "Bearer " + token);
        }
        return http.send(builder.build(), HttpResponse.BodyHandlers.ofString());
    }
}
