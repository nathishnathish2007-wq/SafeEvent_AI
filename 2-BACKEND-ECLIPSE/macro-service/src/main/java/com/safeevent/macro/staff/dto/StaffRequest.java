package com.safeevent.macro.staff.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import lombok.Data;

/**
 * Body of POST /api/events/{eventId}/staff.
 *
 * The frontend's "add staff" form sends
 * { name, email, phone, department, role, zone } and defaults department to
 * "Operations" and zone to "Zone A" client-side, so only name is required here.
 */
@Data
public class StaffRequest {

    @NotBlank(message = "Staff name is required")
    private String name;

    @Email(message = "Invalid email format")
    private String email;

    private String phone;
    private String department;
    private String role;
    private String zone;

    @Pattern(regexp = "On Duty|Off Duty|Break|Absent",
             message = "Status must be one of: On Duty, Off Duty, Break, Absent")
    private String status;
}
