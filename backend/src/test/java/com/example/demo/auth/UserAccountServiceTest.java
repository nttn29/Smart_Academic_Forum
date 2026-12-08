package com.example.demo.auth;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.mock;
import com.example.demo.admin.auth.AdminAuthFilter;
import com.example.demo.admin.auth.AdminAuthService;
import com.example.demo.chat.auth.ChatTokenService;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.boot.DefaultApplicationArguments;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.ObjectMapper;

class UserAccountServiceTest {
    private JdbcTemplate jdbc;
    private UserAccountService accounts;

    @BeforeEach void setup() {
        var dataSource = new DriverManagerDataSource("jdbc:h2:mem:" + UUID.randomUUID() + ";DB_CLOSE_DELAY=-1", "sa", "");
        jdbc = new JdbcTemplate(dataSource);
        jdbc.execute("CREATE TABLE user_accounts(id BIGINT PRIMARY KEY, email VARCHAR(255), role VARCHAR(20), password_hash VARCHAR(255), is_active BOOLEAN, status VARCHAR(32) DEFAULT 'ACTIVE', activated_at TIMESTAMP, last_login_at TIMESTAMP)");
        jdbc.execute("CREATE TABLE admin_users(account_id BIGINT, email VARCHAR(255), name VARCHAR(100), code VARCHAR(100), unit VARCHAR(100))");
        jdbc.execute("CREATE TABLE students(account_id BIGINT, email VARCHAR(255), full_name VARCHAR(100), student_id VARCHAR(100), faculty VARCHAR(100), avatar_url VARCHAR(255))");
        jdbc.execute("CREATE TABLE lecturers(account_id BIGINT, email VARCHAR(255), full_name VARCHAR(100), lecturer_code VARCHAR(100), faculty VARCHAR(100), avatar_url VARCHAR(255))");
        jdbc.update("INSERT INTO user_accounts(id,email,role,is_active) VALUES (1,'student@example.test','STUDENT',false), (2,'lecturer@example.test','LECTURER',false), (3,'admin@example.test','ADMIN',false), (4,'other@example.test','STUDENT',false)");
        jdbc.update("INSERT INTO students VALUES (NULL,'student@example.test','Student','S1','Faculty',NULL)");
        jdbc.update("INSERT INTO lecturers VALUES (2,'lecturer@example.test','Lecturer','L1','Faculty',NULL)");
        jdbc.update("INSERT INTO admin_users(account_id,name,code,unit) VALUES (3,'Admin','A1','Faculty')");
        accounts = new UserAccountService(jdbc, new ChatTokenService(new ObjectMapper(), "test-signing-key-at-least-32-bytes"));
    }

    private void bootstrap(String profile) throws Exception {
        var env = new MockEnvironment().withProperty("SAF_DEMO_PASSWORD", "demo-password")
                .withProperty("SAF_DEMO_STUDENT_EMAIL", "student@example.test")
                .withProperty("SAF_DEMO_LECTURER_EMAIL", "lecturer@example.test")
                .withProperty("SAF_DEMO_ADMIN_EMAIL", "admin@example.test");
        env.setActiveProfiles(profile);
        new DemoAccountBootstrap(jdbc, env, true).run(new DefaultApplicationArguments(new String[0]));
    }

    @Test void loginThreeRolesAndRejectWrongPassword() throws Exception {
        bootstrap("local");
        for (String role : new String[]{"student", "lecturer", "admin"}) {
            var login = accounts.login(role + "@example.test", "demo-password");
            assertEquals(role, login.role());
            if (role.equals("student")) assertEquals("S1", login.studentId());
            if (role.equals("lecturer")) assertEquals("L1", login.studentId());
            assertEquals(role, accounts.authenticate("Bearer " + login.token()).role());
        }
        assertThrows(ResponseStatusException.class, () -> accounts.login("student@example.test", "wrong"));
        assertFalse(jdbc.queryForObject("SELECT is_active FROM user_accounts WHERE id=4", Boolean.class));
    }

    @Test void studentCannotAccessAdminAndLogoutRevokesSession() throws Exception {
        bootstrap("dev");
        String header = "Bearer " + accounts.login("student@example.test", "demo-password").token();
        var filter = new AdminAuthFilter(mock(AdminAuthService.class), accounts);
        var request = new MockHttpServletRequest("GET", "/api/admin/bootstrap");
        request.addHeader("Authorization", header);
        var response = new MockHttpServletResponse();
        filter.doFilter(request, response, new MockFilterChain());
        assertEquals(401, response.getStatus());
        accounts.logout(header);
        assertThrows(ResponseStatusException.class, () -> accounts.authenticate(header));
    }

    @Test void bootstrapIsDisabledByDefaultAndRejectsProduction() throws Exception {
        new DemoAccountBootstrap(jdbc, new MockEnvironment(), false).run(new DefaultApplicationArguments(new String[0]));
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM user_accounts WHERE is_active=true", Integer.class));
        assertThrows(IllegalStateException.class, () -> bootstrap("prod"));
    }

    @Test void refusesToOverwriteExistingPassword() throws Exception {
        bootstrap("local");
        String original = jdbc.queryForObject("SELECT password_hash FROM user_accounts WHERE id=1", String.class);
        bootstrap("local");
        assertEquals(original, jdbc.queryForObject("SELECT password_hash FROM user_accounts WHERE id=1", String.class));
        jdbc.update("UPDATE user_accounts SET is_active=false WHERE id=1");
        assertThrows(ResponseStatusException.class, () -> accounts.login("student@example.test", "demo-password"));
    }
}
