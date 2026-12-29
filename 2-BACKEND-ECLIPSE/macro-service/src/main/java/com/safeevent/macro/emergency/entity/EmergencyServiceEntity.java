package com.safeevent.macro.emergency.entity;

import jakarta.persistence.*;
import lombok.*;

/**
 * Maps the existing `emergency_services` table - the dialable numbers shown on
 * the emergency panel (police 100, fire 101, ambulance 108, ...).
 *
 * Named ...Entity to avoid colliding with Spring's @Service annotation in
 * readers' heads, and with the EmergencyManagementService class.
 */
@Entity
@Table(name = "emergency_services")
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class EmergencyServiceEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String label;

    @Column(name = "phone_number")
    private String phoneNumber;

    private String color;

    @Column(name = "event_id")
    private Long eventId;
}
