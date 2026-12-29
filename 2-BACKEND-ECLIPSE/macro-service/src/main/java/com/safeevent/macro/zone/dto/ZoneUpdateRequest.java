package com.safeevent.macro.zone.dto;

import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import lombok.Data;

/**
 * Body of PUT /api/events/{eventId}/zones/{id}. Fully partial - live crowd
 * updates typically send only currentPeople.
 */
@Data
public class ZoneUpdateRequest {

    private String zoneId;

    private String name;

    @Positive(message = "Zone capacity must be greater than zero")
    private Integer capacity;

    @PositiveOrZero(message = "Current people cannot be negative")
    private Integer currentPeople;

    @Pattern(regexp = "LOW|MEDIUM|HIGH|CRITICAL",
             message = "Risk level must be one of: LOW, MEDIUM, HIGH, CRITICAL")
    private String riskLevel;
}
