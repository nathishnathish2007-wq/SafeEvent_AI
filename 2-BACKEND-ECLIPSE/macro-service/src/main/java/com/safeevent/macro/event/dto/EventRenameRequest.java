package com.safeevent.macro.event.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

/**
 * Body of PUT /api/events/{id}/rename. The frontend sends exactly { name }
 * (see apiRenameEvent in api.js), which is why this is a typed DTO rather than
 * the untyped Map<String,String> the single-service version used.
 */
@Data
public class EventRenameRequest {

    @NotBlank(message = "Event name is required")
    @Size(max = 255, message = "Event name must be at most 255 characters")
    private String name;
}
