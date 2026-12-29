package com.safeevent.macro.zone.entity;

import jakarta.persistence.*;
import lombok.*;

/**
 * Maps the existing `zones` table. `event_id` stays a real association because
 * both sides of it live in this service.
 */
@Entity
@Table(name = "zones")
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Zone {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** Short label shown on the map, e.g. "A". */
    @Column(name = "zone_id", nullable = false)
    private String zoneId;

    @Column(nullable = false)
    private String name;

    private Integer capacity;

    @Builder.Default
    private Integer currentPeople = 0;

    @Builder.Default
    private String riskLevel = "LOW";

    @Column(name = "event_id")
    private Long eventId;
}
