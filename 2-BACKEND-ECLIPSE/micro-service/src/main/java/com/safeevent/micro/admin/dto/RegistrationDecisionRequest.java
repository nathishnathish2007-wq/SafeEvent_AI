package com.safeevent.micro.admin.dto;

import jakarta.validation.constraints.Size;
import lombok.Data;

/**
 * Optional body for approve/reject. Both endpoints work with no body at all;
 * this exists so an administrator can record why a request was refused.
 */
@Data
public class RegistrationDecisionRequest {

    @Size(max = 500, message = "Note must be at most 500 characters")
    private String note;
}
