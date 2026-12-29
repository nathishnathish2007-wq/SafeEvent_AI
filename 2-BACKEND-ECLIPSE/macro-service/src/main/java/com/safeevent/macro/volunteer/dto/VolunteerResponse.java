package com.safeevent.macro.volunteer.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Outbound volunteer shape. mapVol() in App.jsx reads volunteerId, id, name,
 * email, phone, role, zone, shift, attendance and status.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class VolunteerResponse {
    private Long id;
    private String volunteerId;
    private String name;
    private String email;
    private String phone;
    private String role;
    private String zone;
    private String shift;
    private String attendance;
    private String status;
    private Long eventId;
    private Long userId;
    private String sessionDeviceId;

    /** staff.id of the supervising staff member, or null. */
    private Long assignedStaffId;

    /** Display name of that staff member, resolved for the roster table. */
    private String assignedStaffName;

    /**
     * True when this volunteer has been posted to a zone on an event.
     * Derived, not stored - it is exactly (eventId != null && zone is set) -
     * so the roster can show Assigned / Unassigned without the client
     * re-implementing the rule.
     */
    private Boolean assigned;
}
