package com.safeevent.micro.user.dto;

import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

/**
 * Partial update for PUT /api/users/me. Every field is optional - the frontend
 * sends only what the user actually edited - so nothing here is @NotBlank.
 * A null field means "leave unchanged"; see UserService.updateUser.
 *
 * Note that email, password and role are intentionally absent: changing an
 * identity's login address or privilege level is not a profile edit.
 */
@Data
public class UserUpdateRequest {

    @Size(min = 2, max = 100, message = "Name must be between 2 and 100 characters")
    private String name;

    @Size(max = 50, message = "Phone must be at most 50 characters")
    private String phone;

    @Pattern(regexp = "Active|Inactive|Suspended",
             message = "Status must be one of: Active, Inactive, Suspended")
    private String status;
}
