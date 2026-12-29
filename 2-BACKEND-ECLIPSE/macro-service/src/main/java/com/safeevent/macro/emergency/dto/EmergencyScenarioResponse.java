package com.safeevent.macro.emergency.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class EmergencyScenarioResponse {
    private Long id;
    private String scenarioId;
    private String label;
    private String color;
    private String riskLevel;
    private String instructions;
    private String safeRoutes;
    private String gates;
    private Long eventId;
}
