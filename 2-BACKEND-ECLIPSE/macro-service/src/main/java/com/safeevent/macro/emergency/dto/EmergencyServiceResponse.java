package com.safeevent.macro.emergency.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class EmergencyServiceResponse {
    private Long id;
    private String label;
    private String phoneNumber;
    private String color;
    private Long eventId;
}
