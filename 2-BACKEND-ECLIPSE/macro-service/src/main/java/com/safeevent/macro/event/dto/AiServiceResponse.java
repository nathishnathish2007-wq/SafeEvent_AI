package com.safeevent.macro.event.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;
import java.util.Map;

/**
 * Response body received from the Python AI service.
 *
 * INTERNAL only. {@link com.safeevent.macro.event.service.EventService} maps this
 * onto the existing {@link AIPredictionResponse}, which is what the frontend
 * actually receives.
 *
 * {@code @JsonIgnoreProperties(ignoreUnknown = true)} is deliberate: the AI
 * service is free to add diagnostic fields to its payload without that turning
 * into a deserialisation failure here.
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@JsonIgnoreProperties(ignoreUnknown = true)
public class AiServiceResponse {

    /** RandomForestRegressor output, clamped to [0, capacity * 1.02]. */
    private Integer attendancePredicted;

    /** ceil(attendancePredicted / 50). */
    private Integer staffRequired;

    /** ceil(attendancePredicted / 25). */
    private Integer volunteersRequired;

    /**
     * Band string - "Low", "Medium" or "High" - matching what
     * events.crowd_density already stores and what the React modal renders.
     */
    private String crowdDensity;

    /**
     * The underlying ratio behind crowdDensity
     * (attendancePredicted / total zone capacity, falling back to venue
     * capacity when the event has no zones). Carried for traceability; the
     * existing frontend contract has no field for it, so it is not forwarded.
     */
    private Double crowdDensityRatio;

    /**
     * 0-100. An ensemble-agreement proxy derived from the spread of the
     * individual forest trees, NOT a calibrated probability. See the
     * predict_attendance docstring in 4-AI-SERVICE/app.py.
     */
    private Integer confidence;

    /** One entry per zone sent, in the order they were sent. Empty when no zones. */
    private List<ZoneAllocationPayload> zoneAllocations;

    /**
     * The SIMULATED social-media figures the model was fed (x_mentions,
     * insta_posts, fb_rsvps, sentiment_score). Diagnostic only - deserialised
     * so it can be logged, never persisted and never sent to the browser.
     */
    private Map<String, Object> modelFeatures;

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class ZoneAllocationPayload {
        /** zones.id, echoed back from the request. */
        private Long zoneId;
        private Integer staff;
        private Integer volunteers;
    }
}
