package com.safeevent.micro.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

/**
 * BCrypt, matching the $2b$10$... hashes already stored in the `users` table by
 * 1-DATABASE-SQL/data.sql and fix_passwords.sql. Changing the algorithm or the
 * strength here would invalidate every existing demo login.
 */
@Configuration
public class PasswordEncoderConfig {

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }
}
