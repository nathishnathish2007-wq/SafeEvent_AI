package com.safeevent.macro.event.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

/**
 * Request body sent from macro-service to the Python AI service
 * (POST http://localhost:5000/predict).
 *
 * This is an INTERNAL service-to-service contract. It is never accepted from
 * the browser and never returned to it - the frontend contract is unchanged and
 * still consists of {@link AIPredictionRequest} in and {@link AIPredictionResponse} out.
 *
 * Serialises to exactly:
 * <pre>
 * {
 *   "capacity": 5000,
 *   "zones": [ { "id": 1, "capacity": 1000, "risk_level": "HIGH" } ]
 * }
 * </pre>
 *
 * The snake_case {@code risk_level} comes from a field-level @JsonProperty, NOT
 * from a global Jackson naming strategy. That distinction matters: changing the
 * global strategy would silently rewrite every other JSON response this service
 * produces and break the frontend.
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class AiServiceRequest {

    /** events.capacity for the event being predicted. Always > 0 by this point. */
    private Integer capacity;

    /**
     * The event's real zones, straight from ZoneRepository.findByEventId().
     * May be empty - the AI service accepts an empty list and answers with a
     * full attendance prediction and no zone allocations.
     */
    private List<ZonePayload> zones;

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ZonePayload {

        /** zones.id - the numeric primary key, so the response can be matched back. */
        private Long id;

        /** zones.capacity, defaulted to 0 when the column is null. */
        private Integer capacity;

        /** zones.risk_level - one of LOW, MEDIUM, HIGH, CRITICAL. */
        @JsonProperty("risk_level")
        private String riskLevel;
    }
}
