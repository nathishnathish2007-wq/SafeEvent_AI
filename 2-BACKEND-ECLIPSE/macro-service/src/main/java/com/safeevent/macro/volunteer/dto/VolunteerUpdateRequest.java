package com.safeevent.macro.volunteer.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Pattern;
import lombok.Data;

/**
 * Body of PUT /api/volunteers/{id}. Every field is optional.
 *
 * This DTO exists specifically because the frontend's roster toggle calls
 * apiUpdateVolunteer(id, { status: "Absent" }) with nothing else in the body.
 * Reusing VolunteerRequest here - which requires a name - made that toggle fail
 * validation with a 400 in the single-service backend.
 */
@Data
public class VolunteerUpdateRequest {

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

    /** staff.id of the supervising staff member. */
    private Long assignedStaffId;
}
