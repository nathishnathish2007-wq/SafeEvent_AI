package com.safeevent.macro.issue.dto;

import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

/**
 * Body of PUT /api/issues/{id}. Every field is optional, so a control-room
 * operator can move an issue to "Resolved" without resubmitting its whole body.
 */
@Data
public class IssueUpdateRequest {

    private String type;

    @Pattern(regexp = "Low|Medium|High|Critical",
             message = "Priority must be one of: Low, Medium, High, Critical")
    private String priority;

    @Size(max = 255, message = "Title must be at most 255 characters")
    private String title;

    private String zone;

    private String description;

    @Pattern(regexp = "Submitted|In Progress|Resolved|Closed",
             message = "Status must be one of: Submitted, In Progress, Resolved, Closed")
    private String status;
}
