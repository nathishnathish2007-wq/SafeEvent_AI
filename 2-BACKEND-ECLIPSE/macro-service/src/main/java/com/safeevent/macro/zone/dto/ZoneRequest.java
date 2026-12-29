package com.safeevent.macro.zone.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import lombok.Data;

/**
 * Body of POST /api/events/{eventId}/zones.
 *
 * zoneId is optional: when the frontend omits it the service assigns the next
 * free letter for that event (A, B, C...), matching how the seed data is laid
 * out. On PUT every field is optional and null means "leave unchanged".
 */
@Data
public class ZoneRequest {

    private String zoneId;

    @NotBlank(message = "Zone name is required")
    private String name;

    @Positive(message = "Zone capacity must be greater than zero")
    private Integer capacity;

    @PositiveOrZero(message = "Current people cannot be negative")
    private Integer currentPeople;

    @Pattern(regexp = "LOW|MEDIUM|HIGH|CRITICAL",
             message = "Risk level must be one of: LOW, MEDIUM, HIGH, CRITICAL")
    private String riskLevel;
}
