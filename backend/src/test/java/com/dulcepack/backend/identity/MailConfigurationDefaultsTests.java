package com.dulcepack.backend.identity;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.boot.env.YamlPropertySourceLoader;
import org.springframework.core.env.PropertySource;
import org.springframework.core.io.ClassPathResource;

class MailConfigurationDefaultsTests {

    @Test
    void passwordResetLinkTargetsTheFrontendRecoveryRouteByDefault() throws IOException {
        List<PropertySource<?>> sources = new YamlPropertySourceLoader()
                .load("application", new ClassPathResource("application.yml"));

        assertThat(sources)
                .extracting(source -> source.getProperty("app.mail.reset-base-url"))
                .contains("${PASSWORD_RESET_BASE_URL:http://localhost:5173/recuperar}");
    }
}
