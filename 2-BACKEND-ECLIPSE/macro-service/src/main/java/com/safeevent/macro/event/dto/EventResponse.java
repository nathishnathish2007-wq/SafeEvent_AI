package com.safeevent.macro.event.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.time.LocalDateTime;

/**
 * Outbound event shape.
 *
 * Field names are pinned by the frontend's mapEvent() in App.jsx, which reads:
 * id, eventId, name, type, city, state, date, venue, capacity, zonesCount,
 * entryGates, exitGates, lat, lng, status, attendancePredicted, crowdDensity,
 * confidence, staffRequired, volunteersRequired, attendanceActual, staffUsed,
 * volunteersUsed, description, startTime, endTime. Do not rename those.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class EventResponse {
    private Long id;
    private String eventId;
    private String name;
    private String type;
    private String city;
    private String state;
    private LocalDate date;
    private String venue;
    private String address;
    private String country;
    private Integer capacity;
    private Integer zonesCount;
    private Integer entryGates;
    private Integer exitGates;
    private Double lat;
    private Double lng;
    private String dims;
    private String status;
    private Integer attendancePredicted;
    private String crowdDensity;
    private Integer confidence;
    private Integer staffRequired;
    private Integer volunteersRequired;
    private Integer attendanceActual;
    private Integer staffUsed;
    private Integer volunteersUsed;
    private String description;
    private String organizerDetails;
    private String emergencyContact;
    private String medicalAvailability;
    private String securityAvailability;
    private String startTime;
    private String endTime;
    private String dayType;
    private Long createdById;
    private String createdByName;
    private LocalDateTime createdAt;
}
