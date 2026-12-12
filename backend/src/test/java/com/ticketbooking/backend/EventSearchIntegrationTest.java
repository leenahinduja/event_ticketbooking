package com.ticketbooking.backend;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class EventSearchIntegrationTest {

    private static final DateTimeFormatter ISO_FORMAT = DateTimeFormatter.ISO_LOCAL_DATE_TIME;

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    private String userToken;
    private LocalDateTime baseTime;

    @BeforeEach
    void setUp() throws Exception {
        jdbcTemplate.execute("DELETE FROM bookings");
        jdbcTemplate.execute("DELETE FROM events");
        jdbcTemplate.execute("DELETE FROM users");

        String registerBody = objectMapper.writeValueAsString(Map.of(
                "name", "Search User",
                "email", "searchuser@example.com",
                "password", "UserPass123!"
        ));
        MvcResult regResult = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(registerBody))
                .andExpect(status().isCreated())
                .andReturn();
        userToken = objectMapper.readTree(regResult.getResponse().getContentAsString()).get("token").asString();

        baseTime = LocalDateTime.now().withNano(0);

        insertEvent("EVT-PAST", "Rock Past Show", "Mumbai Arena", "concert",
                baseTime.minusDays(2), new BigDecimal("500.00"), 50);
        insertEvent("EVT-2", "Classic Rock Gala", "Navi Mumbai Stadium", "concert",
                baseTime.plusDays(10), new BigDecimal("1500.00"), 100);
        insertEvent("EVT-1", "Rock Night", "Mumbai Arena", "concert",
                baseTime.plusDays(3), new BigDecimal("800.00"), 200);
        insertEvent("EVT-3", "Tech Conference", "Bengaluru Expo", "conference",
                baseTime.plusDays(6), new BigDecimal("1200.00"), 150);
        insertEvent("EVT-4", "Indie Jazz Fest", "Delhi Grounds", "concert",
                baseTime.plusDays(20), new BigDecimal("2500.00"), 80);
    }

    @Test
    void searchEvents_shouldRequireAuthentication() throws Exception {
        mockMvc.perform(get("/api/events/search"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void searchEvents_withNoFilters_shouldReturnAllUpcomingSortedAndExcludePast() throws Exception {
        MvcResult result = mockMvc.perform(get("/api/events/search")
                        .header("Authorization", "Bearer " + userToken))
                .andExpect(status().isOk())
                .andReturn();

        JsonNode list = objectMapper.readTree(result.getResponse().getContentAsString());
        assertThat(list.size()).isEqualTo(4);
        assertThat(list.get(0).get("eventCode").asString()).isEqualTo("EVT-1");
        assertThat(list.get(1).get("eventCode").asString()).isEqualTo("EVT-3");
        assertThat(list.get(2).get("eventCode").asString()).isEqualTo("EVT-2");
        assertThat(list.get(3).get("eventCode").asString()).isEqualTo("EVT-4");
    }

    @Test
    void searchEvents_shouldFilterByPartialCaseInsensitiveNameAndVenue() throws Exception {
        MvcResult result = mockMvc.perform(get("/api/events/search")
                        .header("Authorization", "Bearer " + userToken)
                        .param("name", "rOcK")
                        .param("venue", "mUmBaI"))
                .andExpect(status().isOk())
                .andReturn();

        JsonNode list = objectMapper.readTree(result.getResponse().getContentAsString());
        assertThat(list.size()).isEqualTo(2);
        assertThat(list.get(0).get("eventCode").asString()).isEqualTo("EVT-1");
        assertThat(list.get(1).get("eventCode").asString()).isEqualTo("EVT-2");
    }

    @Test
    void searchEvents_shouldFilterByExactCategory() throws Exception {
        MvcResult result = mockMvc.perform(get("/api/events/search")
                        .header("Authorization", "Bearer " + userToken)
                        .param("category", "conference"))
                .andExpect(status().isOk())
                .andReturn();

        JsonNode list = objectMapper.readTree(result.getResponse().getContentAsString());
        assertThat(list.size()).isEqualTo(1);
        assertThat(list.get(0).get("eventCode").asString()).isEqualTo("EVT-3");
    }

    @Test
    void searchEvents_shouldFilterByDateRangeAndStillExcludePast() throws Exception {
        MvcResult result = mockMvc.perform(get("/api/events/search")
                        .header("Authorization", "Bearer " + userToken)
                        .param("from", baseTime.minusDays(5).format(ISO_FORMAT))
                        .param("to", baseTime.plusDays(10).format(ISO_FORMAT)))
                .andExpect(status().isOk())
                .andReturn();

        JsonNode list = objectMapper.readTree(result.getResponse().getContentAsString());
        assertThat(list.size()).isEqualTo(3);
        assertThat(list.get(0).get("eventCode").asString()).isEqualTo("EVT-1");
        assertThat(list.get(1).get("eventCode").asString()).isEqualTo("EVT-3");
        assertThat(list.get(2).get("eventCode").asString()).isEqualTo("EVT-2");
    }

    @Test
    void searchEvents_shouldFilterByPriceRange() throws Exception {
        MvcResult result = mockMvc.perform(get("/api/events/search")
                        .header("Authorization", "Bearer " + userToken)
                        .param("minPrice", "800.00")
                        .param("maxPrice", "1500.00"))
                .andExpect(status().isOk())
                .andReturn();

        JsonNode list = objectMapper.readTree(result.getResponse().getContentAsString());
        assertThat(list.size()).isEqualTo(3);
        assertThat(list.get(0).get("eventCode").asString()).isEqualTo("EVT-1");
        assertThat(list.get(1).get("eventCode").asString()).isEqualTo("EVT-3");
        assertThat(list.get(2).get("eventCode").asString()).isEqualTo("EVT-2");
    }

    @Test
    void searchEvents_shouldCombineAllFilters() throws Exception {
        MvcResult result = mockMvc.perform(get("/api/events/search")
                        .header("Authorization", "Bearer " + userToken)
                        .param("name", "rock")
                        .param("venue", "arena")
                        .param("category", "concert")
                        .param("from", baseTime.plusDays(1).format(ISO_FORMAT))
                        .param("to", baseTime.plusDays(5).format(ISO_FORMAT))
                        .param("minPrice", "700.00")
                        .param("maxPrice", "900.00"))
                .andExpect(status().isOk())
                .andReturn();

        JsonNode list = objectMapper.readTree(result.getResponse().getContentAsString());
        assertThat(list.size()).isEqualTo(1);
        assertThat(list.get(0).get("eventCode").asString()).isEqualTo("EVT-1");
    }

    @Test
    void searchEvents_shouldRejectInvalidDateOrPriceRange() throws Exception {
        mockMvc.perform(get("/api/events/search")
                        .header("Authorization", "Bearer " + userToken)
                        .param("from", baseTime.plusDays(10).format(ISO_FORMAT))
                        .param("to", baseTime.plusDays(2).format(ISO_FORMAT)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").isNotEmpty());

        mockMvc.perform(get("/api/events/search")
                        .header("Authorization", "Bearer " + userToken)
                        .param("minPrice", "1000.00")
                        .param("maxPrice", "500.00"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").isNotEmpty());
    }

    private void insertEvent(
            String code,
            String name,
            String venue,
            String category,
            LocalDateTime dateTime,
            BigDecimal price,
            int seats
    ) {
        jdbcTemplate.update(
                "INSERT INTO events (event_code, name, venue, category, event_date_time, ticket_price, seats_available) VALUES (?, ?, ?, ?, ?, ?, ?)",
                code, name, venue, category, dateTime, price, seats
        );
    }
}
