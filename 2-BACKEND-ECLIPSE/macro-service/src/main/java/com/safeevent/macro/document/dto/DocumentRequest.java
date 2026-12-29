package com.safeevent.macro.document.dto;

import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

/**
 * Body of POST /api/events/{eventId}/documents and PUT /api/documents/{id}.
 *
 * The upload dialog sends { title, category, version, description } and
 * substitutes its own defaults for blanks, so nothing here is mandatory.
 */
@Data
public class DocumentRequest {

    @Size(max = 255, message = "Title must be at most 255 characters")
    private String title;

    private String category;

    @Pattern(regexp = "^\\d+(\\.\\d+)*$", message = "Version must look like 1.0 or 2.1.3")
    private String version;

    private String description;
}
