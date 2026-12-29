package com.safeevent.macro.volunteer.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import lombok.Data;

/**
 * Body of POST /api/events/{eventId}/volunteers.
 *
 * Only name is genuinely mandatory: the roster screen lets an organiser add a
 * volunteer with the contact details they have to hand and fill in shift and
 * zone afterwards.
 */
@Data
public class VolunteerRequest {

    @NotBlank(message = "Volunteer name is required")
    private String name;

    @Email(message = "Invalid email format")
    private String email;

    private String phone;
    private String role;
    private String zone;
    private String shift;

    @Pattern(regexp = "Present|Absent|Late",
             message = "Attendance must be one of: Present, Absent, Late")
    private String attendance;

    @Pattern(regexp = "Active|Absent|On Leave|Inactive",
             message = "Status must be one of: Active, Absent, On Leave, Inactive")
    private String status;
}
