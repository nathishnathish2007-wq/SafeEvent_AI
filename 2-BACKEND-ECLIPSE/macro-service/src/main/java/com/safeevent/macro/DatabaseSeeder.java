
package com.safeevent.macro;

import org.springframework.boot.CommandLineRunner;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.io.InputStream;
import java.nio.charset.StandardCharsets;

@Component
public class DatabaseSeeder implements CommandLineRunner {

    private final JdbcTemplate jdbcTemplate;

    public DatabaseSeeder(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @Override
    public void run(String... args) throws Exception {
        Integer count = jdbcTemplate.queryForObject(
            "SELECT COUNT(*) FROM staff", Integer.class
        );

        if (count != null && count < 600) {
            System.out.println("Seeding database with staff expansion...");

            ClassPathResource resource =
                new ClassPathResource("db/migration_v5_staff_expansion.sql");

            String sql;

            try (InputStream inputStream = resource.getInputStream()) {
                sql = new String(
                    inputStream.readAllBytes(),
                    StandardCharsets.UTF_8
                );
            }

            for (String statement : sql.split(";")) {
                if (!statement.trim().isEmpty()) {
                    jdbcTemplate.execute(statement);
                }
            }

            Integer newCount = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM staff", Integer.class
            );

            System.out.println(
                "VERIFICATION: Staff count is now: " + newCount
            );
        } else {
            System.out.println(
                "VERIFICATION: Staff count is already: " + count
            );
        }
    }
}
