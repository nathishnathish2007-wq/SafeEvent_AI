package com.safeevent.macro.staff.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Outbound staff shape. mapStaff() in App.jsx reads staffId, id, name, email,
 * phone, department (mapped to `dept`), role, zone and status.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class StaffResponse {
    private Long id;
    private String staffId;
    private String name;
    private String email;
    private String phone;
    private String department;
    private String role;
    private String zone;
    private String status;
    private Long eventId;
    private Long userId;
}
