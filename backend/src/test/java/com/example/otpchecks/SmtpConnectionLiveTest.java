package com.example.otpchecks;

import com.example.demo.auth.RegistrationService;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.mail.javamail.JavaMailSenderImpl;

@EnabledIfEnvironmentVariable(named = "SAF_LIVE_SMTP", matches = "true")
@SpringBootTest(classes = OtpSmtpLiveTest.LiveConfiguration.class,
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "spring.datasource.url=jdbc:h2:mem:smtp-connection-live;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa", "spring.datasource.password=",
        "spring.jpa.hibernate.ddl-auto=none"
})
class SmtpConnectionLiveTest {
    @Autowired RegistrationService registration;
    @Autowired JavaMailSenderImpl sender;

    @Test void authenticateWithRealSmtpServer() throws Exception {
        registration.validateConfiguration();
        sender.testConnection();
    }
}
