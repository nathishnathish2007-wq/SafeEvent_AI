package com.safeevent.macro.event.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

/**
 * Body of PUT /api/events/{id}/complete.
 *
 * The head-count that actually turned up, entered by the organiser when the
 * event closes. It is written to events.attendance_actual, which the existing
 * ViewEventModal and ReportService already read to compute prediction accuracy —
 * so no new storage is introduced for it.
 */
@Data
public class EventCompleteRequest {

    @NotNull(message = "actualAttendance is required")
    @Min(value = 0, message = "actualAttendance cannot be negative")
    private Integer actualAttendance;
}
