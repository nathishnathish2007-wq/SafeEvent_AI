package com.safeevent.macro.report.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class EventSummaryResponse {
    private Long id;
    private String eventId;
    private String name;
    private Integer attendancePredicted;
    private Integer attendanceActual;
    private Integer staffRequired;
    private Integer volunteersRequired;
    private String crowdDensity;
    private String status;
}
