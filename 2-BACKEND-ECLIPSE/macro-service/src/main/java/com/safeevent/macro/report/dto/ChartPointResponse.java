package com.safeevent.macro.report.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * One point on the predicted-vs-actual attendance chart.
 *
 * Both `label` and `name` carry the same month string on purpose: the
 * frontend's CHART_DATA fallback is keyed on `label`, while the previous
 * backend emitted `name`. Sending both means either key works and no chart
 * silently renders blank.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ChartPointResponse {
    private String label;
    private String name;
    private Integer predicted;
    private Integer actual;
}
