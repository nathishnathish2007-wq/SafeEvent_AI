package com.safeevent.macro.volunteer.dto;
import jakarta.validation.constraints.NotBlank;
import lombok.Data;
@Data
public class VolunteerJoinRequest {
    @NotBlank(message = "Event ID cannot be blank")
    private String eventId;
}
