package com.safeevent.macro.issue.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class IssueResponse {
    private Long id;
    private String issueId;
    private String type;
    private String priority;
    private String title;
    private String zone;
    private String description;
    private String status;
    private Long reporterId;
    private String reporterName;
    private Long eventId;
    private LocalDateTime createdAt;
}
