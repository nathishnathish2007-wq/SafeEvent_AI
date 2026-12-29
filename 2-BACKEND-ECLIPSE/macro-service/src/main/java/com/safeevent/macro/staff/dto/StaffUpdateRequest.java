package com.safeevent.macro.staff.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Pattern;
import lombok.Data;

/**
 * Body of PUT /api/staff/{id}. Every field is optional.
 *
 * Exists for the same reason as VolunteerUpdateRequest: the duty toggle in the
 * staff roster calls apiUpdateStaff(id, { status: "Absent" }) and nothing else,
 * which the @NotBlank-heavy StaffRequest rejected with a 400.
 */
@Data
public class StaffUpdateRequest {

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
