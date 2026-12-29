package com.safeevent.macro.acknowledgement.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Outbound acknowledgement shape. mapAck() in App.jsx reads ackId, id, type,
 * message, sender, time and status.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AcknowledgementResponse {
    private Long id;
    private String ackId;
    private String type;
    private String message;
    private String sender;
    private String time;
    private String status;
    private Long eventId;
    private Long userId;
}
