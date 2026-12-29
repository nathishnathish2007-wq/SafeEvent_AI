package com.safeevent.macro.report.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * One row of the success-metrics chart. Matches the { metric, value } shape the
 * frontend's SUCCESS_DATA fallback uses; `value` is a percentage, 0-100.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class SuccessMetricResponse {
    private String metric;
    private Integer value;
}
