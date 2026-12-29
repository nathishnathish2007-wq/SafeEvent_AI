package com.safeevent.macro.issue.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

/**
 * Body of POST /api/events/{eventId}/issues.
 *
 * The report form sends { type, priority, title, zone, description } and
 * defaults priority to "Medium" client-side.
 */
@Data
public class IssueRequest {

    @NotBlank(message = "Issue type is required")
    private String type;

    @Pattern(regexp = "Low|Medium|High|Critical",
             message = "Priority must be one of: Low, Medium, High, Critical")
    private String priority;

    @NotBlank(message = "Title is required")
    @Size(max = 255, message = "Title must be at most 255 characters")
    private String title;

    private String zone;

    @NotBlank(message = "Description is required")
    private String description;
}
