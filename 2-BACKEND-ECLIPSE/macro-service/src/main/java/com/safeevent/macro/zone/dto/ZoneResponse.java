package com.safeevent.macro.zone.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Outbound zone shape. mapZone() in App.jsx reads zoneId, id, name, capacity,
 * currentPeople and riskLevel.
 *
 * volunteersCount / staffCount are real counts of people assigned to this zone,
 * not the hardcoded zeroes the single-service version returned.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ZoneResponse {
    private Long id;
    private String zoneId;
    private String name;
    private Integer capacity;
    private Integer currentPeople;
    private String riskLevel;
    private Long eventId;
    private Integer volunteersCount;
    private Integer staffCount;
}
