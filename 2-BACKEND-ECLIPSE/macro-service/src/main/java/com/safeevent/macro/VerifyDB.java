package com.safeevent.macro;

import org.springframework.boot.CommandLineRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

@Component
public class VerifyDB implements CommandLineRunner {

    private final JdbcTemplate jdbcTemplate;

    public VerifyDB(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @Override
    public void run(String... args) throws Exception {
        Integer count = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM staff", Integer.class);
        System.out.println("VERIFICATION_COUNT: " + count);
        
        Integer nullCount = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM staff WHERE event_id IS NULL", Integer.class);
        System.out.println("VERIFICATION_NULL_COUNT: " + nullCount);
        
        Integer oldStaffCount = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM staff WHERE id <= 6", Integer.class);
        System.out.println("VERIFICATION_OLD_STAFF_COUNT: " + oldStaffCount);
    }
}
