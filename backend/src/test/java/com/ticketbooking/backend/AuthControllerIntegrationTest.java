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

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class AuthControllerIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @BeforeEach
    void cleanDatabase() {
        jdbcTemplate.execute("DELETE FROM bookings");
        jdbcTemplate.execute("DELETE FROM events");
        jdbcTemplate.execute("DELETE FROM users");
    }

    @Test
    void register_shouldCreateUserWithUserRoleAndReturnJwtToken() throws Exception {
        String body = objectMapper.writeValueAsString(Map.of(
                "name", "Alice",
                "email", "alice@example.com",
                "password", "Password123!"
        ));

        MvcResult result = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andExpect(jsonPath("$.user.id").isNumber())
                .andExpect(jsonPath("$.user.name").value("Alice"))
                .andExpect(jsonPath("$.user.email").value("alice@example.com"))
                .andExpect(jsonPath("$.user.role").value("USER"))
                .andReturn();

        JsonNode json = objectMapper.readTree(result.getResponse().getContentAsString());
        assertThat(json.get("token").asText()).contains(".");

        Map<String, Object> dbUser = jdbcTemplate.queryForMap(
                "SELECT role, password FROM users WHERE email = ?",
                "alice@example.com"
        );
        assertThat(dbUser.get("role")).isEqualTo("USER");
        assertThat((String) dbUser.get("password")).startsWith("$2");
    }

    @Test
    void register_shouldCreateAdminWhenAccountTypeAdminIsProvided() throws Exception {
        String body = objectMapper.writeValueAsString(Map.of(
                "name", "Admin Alice",
                "email", "admin.alice@example.com",
                "password", "Password123!",
                "accountType", "ADMIN"
        ));

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.user.role").value("ADMIN"));

        String dbRole = jdbcTemplate.queryForObject(
                "SELECT role FROM users WHERE email = ?",
                String.class,
                "admin.alice@example.com"
        );
        assertThat(dbRole).isEqualTo("ADMIN");
    }

    @Test
    void login_shouldRejectWrongAccountTypeTab() throws Exception {
        String registerBody = objectMapper.writeValueAsString(Map.of(
                "name", "Admin Bob",
                "email", "admin.bob@example.com",
                "password", "SecretPass99!",
                "accountType", "ADMIN"
        ));
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(registerBody))
                .andExpect(status().isCreated());

        String wrongTabLogin = objectMapper.writeValueAsString(Map.of(
                "email", "admin.bob@example.com",
                "password", "SecretPass99!",
                "accountType", "USER"
        ));
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(wrongTabLogin))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").isNotEmpty());
    }

    @Test
    void register_shouldRejectDuplicateEmail() throws Exception {
        String body = objectMapper.writeValueAsString(Map.of(
                "name", "Alice",
                "email", "alice@example.com",
                "password", "Password123!"
        ));

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").isNotEmpty());
    }

    @Test
    void register_shouldRejectInvalidInput() throws Exception {
        String body = objectMapper.writeValueAsString(Map.of(
                "name", "",
                "email", "not-an-email",
                "password", "123"
        ));

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").isNotEmpty());
    }

    @Test
    void login_shouldReturnJwtTokenForValidCredentials() throws Exception {
        String registerBody = objectMapper.writeValueAsString(Map.of(
                "name", "Bob",
                "email", "bob@example.com",
                "password", "SecretPass99!"
        ));
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(registerBody))
                .andExpect(status().isCreated());

        String loginBody = objectMapper.writeValueAsString(Map.of(
                "email", "bob@example.com",
                "password", "SecretPass99!"
        ));
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(loginBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andExpect(jsonPath("$.user.email").value("bob@example.com"))
                .andExpect(jsonPath("$.user.role").value("USER"));
    }

    @Test
    void login_shouldReturn401ForInvalidCredentials() throws Exception {
        String registerBody = objectMapper.writeValueAsString(Map.of(
                "name", "Bob",
                "email", "bob@example.com",
                "password", "SecretPass99!"
        ));
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(registerBody))
                .andExpect(status().isCreated());

        String wrongPasswordBody = objectMapper.writeValueAsString(Map.of(
                "email", "bob@example.com",
                "password", "WrongPassword!"
        ));
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(wrongPasswordBody))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").isNotEmpty());
    }
}
