package com.safeevent.micro.user.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/**
 * Outbound user shape. Notably has no password field of any kind.
 * `status` is the approval state: PENDING, APPROVED or REJECTED.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UserResponse {
    private Long id;
    private String email;
    private String name;
    private String role;
    private String phone;
    private String status;
    private LocalDateTime createdAt;
}
