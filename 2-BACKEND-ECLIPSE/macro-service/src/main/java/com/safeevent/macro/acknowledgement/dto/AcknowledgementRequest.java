package com.safeevent.macro.acknowledgement.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import lombok.Data;

/** Body of POST /api/events/{eventId}/acknowledgements. */
@Data
public class AcknowledgementRequest {

    @NotBlank(message = "Type is required")
    private String type;

    @NotBlank(message = "Message is required")
    private String message;

    /** Defaults to "Admin Control" when the caller omits it. */
    private String sender;

    @Pattern(regexp = "^([01]\\d|2[0-3]):[0-5]\\d(:[0-5]\\d)?$",
             message = "Time must be in HH:mm or HH:mm:ss format")
    private String time;

    /** Optional recipient. Null broadcasts to everyone on the event. */
    private Long userId;
}
