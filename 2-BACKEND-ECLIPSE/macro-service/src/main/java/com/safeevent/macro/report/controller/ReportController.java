package com.safeevent.macro.report.controller;

import com.safeevent.macro.report.dto.ChartPointResponse;
import com.safeevent.macro.report.dto.DashboardStatsResponse;
import com.safeevent.macro.report.dto.EventSummaryResponse;
import com.safeevent.macro.report.dto.SuccessMetricResponse;
import com.safeevent.macro.report.service.ReportService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * Frontend contract (src/app/api.js):
 *   GET /api/reports/event-summary    -> apiGetEventSummary()
 *   GET /api/reports/success-metrics  -> apiGetSuccessMetrics()
 *   GET /api/reports/dashboard-stats  -> apiGetDashboardStats()
 *   GET /api/reports/chart-data       -> apiGetChartData()
 */
@RestController
@RequestMapping("/api/reports")
public class ReportController {

    private final ReportService reportService;

    public ReportController(ReportService reportService) {
        this.reportService = reportService;
    }

    /** One row per event. 200 OK / 401. */
    @GetMapping("/event-summary")
    public ResponseEntity<List<EventSummaryResponse>> getEventSummary() {
        return ResponseEntity.ok(reportService.getEventSummary());
    }

    /** Five DB-derived percentages. 200 OK / 401. */
    @GetMapping("/success-metrics")
    public ResponseEntity<List<SuccessMetricResponse>> getSuccessMetrics() {
        return ResponseEntity.ok(reportService.getSuccessMetrics());
    }

    /** Dashboard counters plus the attendance chart. 200 OK / 401. */
    @GetMapping("/dashboard-stats")
    public ResponseEntity<DashboardStatsResponse> getDashboardStats() {
        return ResponseEntity.ok(reportService.getDashboardStats());
    }

    /** Predicted vs actual attendance by month. 200 OK / 401. */
    @GetMapping("/chart-data")
    public ResponseEntity<List<ChartPointResponse>> getChartData() {
        return ResponseEntity.ok(reportService.getChartData());
    }
}
