package com.safeevent.macro.event.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

/**
 * Response for POST /api/events/{id}/predict.
 *
 * The five original fields are unchanged in name, type and meaning, so the
 * existing frontend contract still holds exactly. The only addition is
 * {@code zoneAllocations}.
 *
 * zoneAllocations is RESPONSE-ONLY. It is computed fresh on every prediction and
 * is deliberately not persisted - storing it would require a new table, and the
 * database schema is not being changed.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AIPredictionResponse {

    private Integer attendancePredicted;

    /** "Low", "Medium" or "High" - unchanged String type, as events.crowd_density stores. */
    private String crowdDensity;

    /** 0-100 - unchanged Integer type, as the ConfidenceRing component expects. */
    private Integer confidence;

    private Integer staffRequired;

    private Integer volunteersRequired;

    /**
     * NEW. How the required staff and volunteers should be spread across this
     * event's real zones.
     *
     * Never null - an event with no zones defined gets an empty list, so the
     * frontend can render it without a null check. Guaranteed invariant:
     * the staff entries sum to staffRequired and the volunteer entries sum to
     * volunteersRequired.
     */
    private List<ZoneAllocation> zoneAllocations;

    /**
     * One zone's share of the deployment.
     *
     * zoneId is the numeric zones.id primary key. zoneCode and zoneName carry
     * zones.zone_id ("A") and zones.name ("Zone A") so the UI can label the row
     * with what the operator actually calls that zone rather than a database id.
     * Both are filled in by macro-service from the zone entities it already
     * loaded - the AI service is never sent zone names.
     */
    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ZoneAllocation {
        private Long zoneId;
        private String zoneCode;
        private String zoneName;
        private Integer staff;
        private Integer volunteers;
    }
}
