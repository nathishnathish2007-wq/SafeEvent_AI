package com.safeevent.macro;

import org.springframework.boot.CommandLineRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.nio.file.Files;
import java.nio.file.Paths;

@Component
public class DatabaseSeeder implements CommandLineRunner {

    private final JdbcTemplate jdbcTemplate;

    public DatabaseSeeder(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @Override
    public void run(String... args) throws Exception {
        Integer count = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM staff", Integer.class);
        if (count != null && count < 600) {
            System.out.println("Seeding database with staff expansion...");
            String sql = new String(Files.readAllBytes(Paths.get("../../1-DATABASE-SQL/migration_v5_staff_expansion.sql")));
            // split by ; to execute multiple statements
            for (String statement : sql.split(";")) {
                if (!statement.trim().isEmpty()) {
                    jdbcTemplate.execute(statement);
                }
            }
            Integer newCount = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM staff", Integer.class);
            System.out.println("VERIFICATION: Staff count is now: " + newCount);
        } else {
            System.out.println("VERIFICATION: Staff count is already: " + count);
        }
    }
}
