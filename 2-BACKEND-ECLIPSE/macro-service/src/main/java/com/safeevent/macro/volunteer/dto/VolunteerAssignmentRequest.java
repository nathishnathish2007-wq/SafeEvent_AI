package com.safeevent.macro.volunteer.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

/**
 * Body of PUT /api/volunteers/{id}/assign — the organiser's "Assign Volunteer"
 * form.
 *
 * The volunteer is identified by the path variable, so it is not repeated here.
 * Everything else is optional except the zone: an assignment that does not say
 * where the person should stand is not an assignment.
 *
 * All three optional fields persist to real columns:
 *   eventId         -> volunteers.event_id
 *   assignedStaffId -> volunteers.assigned_staff_id
 *   shift           -> volunteers.shift
 */
@Data
public class VolunteerAssignmentRequest {

    @NotBlank(message = "Please choose a zone for this volunteer")
    private String zone;

    /** Move the volunteer to another event. Null leaves the current event. */
    private Long eventId;

    /** staff.id of the supervising staff member. Null clears nothing; see service. */
    private Long assignedStaffId;

    /** Optional shift change made as part of the reassignment. */
    private String shift;
}
