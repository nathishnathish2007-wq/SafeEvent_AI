package com.safeevent.macro.emergency.entity;

import jakarta.persistence.*;
import lombok.*;

/** Maps the existing `emergency_scenarios` table. */
@Entity
@Table(name = "emergency_scenarios")
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class EmergencyScenario {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** Slug the frontend keys its icons off, e.g. fire, stampede, medical. */
    @Column(name = "scenario_id")
    private String scenarioId;

    private String label;

    private String color;

    private String riskLevel;

    @Column(columnDefinition = "TEXT")
    private String instructions;

    private String safeRoutes;

    private String gates;

    @Column(name = "event_id")
    private Long eventId;
}
