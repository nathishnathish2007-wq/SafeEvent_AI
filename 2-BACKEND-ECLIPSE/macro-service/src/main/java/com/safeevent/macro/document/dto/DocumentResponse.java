package com.safeevent.macro.document.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;

/**
 * Outbound document shape. mapDoc() in App.jsx reads docId, id, title,
 * category, version, uploadDate, status and description.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class DocumentResponse {
    private Long id;
    private String docId;
    private String title;
    private String category;
    private String version;
    private LocalDate uploadDate;
    private String status;
    private String description;
    private Long eventId;
}
