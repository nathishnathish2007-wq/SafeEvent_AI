package com.safeevent.macro.event.dto;

import jakarta.validation.constraints.*;
import lombok.Data;

import java.time.LocalDate;

/** Body of POST /api/events - matches apiCreateEvent(payload). */
@Data
public class EventRequest {

    @NotBlank(message = "Event name is required")
    @Size(max = 255, message = "Event name must be at most 255 characters")
    private String name;

    @NotBlank(message = "Event type is required")
    private String type;

    @NotNull(message = "Event date is required")
    private LocalDate date;

    @NotBlank(message = "Venue is required")
    private String venue;

    @NotBlank(message = "City is required")
    private String city;

    private String state;
    private String country;
    private String address;

    @Positive(message = "Capacity must be greater than zero")
    @Max(value = 10_000_000, message = "Capacity is unrealistically large")
    private Integer capacity;

    @PositiveOrZero(message = "Zone count cannot be negative")
    private Integer zonesCount;

    @PositiveOrZero(message = "Entry gate count cannot be negative")
    private Integer entryGates;

    @PositiveOrZero(message = "Exit gate count cannot be negative")
    private Integer exitGates;

    @DecimalMin(value = "-90.0", message = "Latitude must be between -90 and 90")
    @DecimalMax(value = "90.0", message = "Latitude must be between -90 and 90")
    private Double lat;

    @DecimalMin(value = "-180.0", message = "Longitude must be between -180 and 180")
    @DecimalMax(value = "180.0", message = "Longitude must be between -180 and 180")
    private Double lng;

    private String dims;
    private String description;
    private String organizerDetails;
    private String emergencyContact;
    private String medicalAvailability;
    private String securityAvailability;

    @Pattern(regexp = "^([01]\\d|2[0-3]):[0-5]\\d$", message = "Start time must be in HH:mm format")
    private String startTime;

    @Pattern(regexp = "^([01]\\d|2[0-3]):[0-5]\\d$", message = "End time must be in HH:mm format")
    private String endTime;

    private String dayType;

    private Long allocatedOrganizerId;
}
