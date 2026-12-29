package com.safeevent.macro.report.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class DashboardStatsResponse {
    private Integer totalEvents;
    private Integer totalStaff;
    private Integer totalVolunteers;
    private Integer totalZones;
    private Integer totalPeoplePredicted;
    private Integer avgConfidence;
    private Integer activeEvents;
    private Integer openIssues;
    private Integer pendingAcknowledgements;
    private List<ChartPointResponse> chartData;
}
