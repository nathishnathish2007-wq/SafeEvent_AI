package com.safeevent.macro.report.service;

import com.safeevent.macro.acknowledgement.repository.AcknowledgementRepository;
import com.safeevent.macro.event.entity.Event;
import com.safeevent.macro.event.repository.EventRepository;
import com.safeevent.macro.issue.entity.Issue;
import com.safeevent.macro.issue.repository.IssueRepository;
import com.safeevent.macro.report.dto.ChartPointResponse;
import com.safeevent.macro.report.dto.DashboardStatsResponse;
import com.safeevent.macro.report.dto.EventSummaryResponse;
import com.safeevent.macro.report.dto.SuccessMetricResponse;
import com.safeevent.macro.staff.entity.Staff;
import com.safeevent.macro.staff.repository.StaffRepository;
import com.safeevent.macro.volunteer.entity.Volunteer;
import com.safeevent.macro.volunteer.repository.VolunteerRepository;
import com.safeevent.macro.zone.entity.Zone;
import com.safeevent.macro.zone.repository.ZoneRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.TreeMap;
import java.util.stream.Collectors;

/**
 * Reporting and dashboard aggregation.
 *
 * Every figure below is computed from rows actually in safeevent_db. The
 * single-service version returned a hardcoded seven-point chart and four
 * invented success metrics regardless of the data; those are gone.
 */
@Service
public class ReportService {

    private static final DateTimeFormatter MONTH_LABEL =
            DateTimeFormatter.ofPattern("MMM", Locale.ENGLISH);

    /** How many trailing months the attendance chart covers. */
    private static final int CHART_MONTHS = 6;

    private final EventRepository eventRepository;
    private final VolunteerRepository volunteerRepository;
    private final StaffRepository staffRepository;
    private final ZoneRepository zoneRepository;
    private final IssueRepository issueRepository;
    private final AcknowledgementRepository acknowledgementRepository;

    public ReportService(EventRepository eventRepository,
                         VolunteerRepository volunteerRepository,
                         StaffRepository staffRepository,
                         ZoneRepository zoneRepository,
                         IssueRepository issueRepository,
                         AcknowledgementRepository acknowledgementRepository) {
        this.eventRepository = eventRepository;
        this.volunteerRepository = volunteerRepository;
        this.staffRepository = staffRepository;
        this.zoneRepository = zoneRepository;
        this.issueRepository = issueRepository;
        this.acknowledgementRepository = acknowledgementRepository;
    }

    /** One row per event, for the reports table. */
    @Transactional(readOnly = true)
    public List<EventSummaryResponse> getEventSummary() {
        return eventRepository.findAll().stream()
                .map(event -> EventSummaryResponse.builder()
                        .id(event.getId())
                        .eventId(event.getEventId())
                        .name(event.getName())
                        .attendancePredicted(event.getAttendancePredicted())
                        .attendanceActual(event.getAttendanceActual())
                        .staffRequired(event.getStaffRequired())
                        .volunteersRequired(event.getVolunteersRequired())
                        .crowdDensity(event.getCrowdDensity())
                        .status(event.getStatus())
                        .build())
                .collect(Collectors.toList());
    }

    /**
     * Platform health as five percentages, each derived from real rows.
     * The metric names match the labels the frontend already renders.
     */
    @Transactional(readOnly = true)
    public List<SuccessMetricResponse> getSuccessMetrics() {
        List<SuccessMetricResponse> metrics = new ArrayList<>();
        metrics.add(metric("Prediction Accuracy", predictionAccuracy()));
        metrics.add(metric("Crowd Management", crowdManagement()));
        metrics.add(metric("Staff Performance", staffPerformance()));
        metrics.add(metric("Volunteer Perf.", volunteerPerformance()));
        metrics.add(metric("Emergency Response", emergencyResponse()));
        return metrics;
    }

    /**
     * Predicted vs actual attendance for the last {@value #CHART_MONTHS} months
     * that contain events. Months with events but no recorded actuals report
     * actual = 0, which is honest: nothing has been reconciled yet.
     */
    @Transactional(readOnly = true)
    public List<ChartPointResponse> getChartData() {
        Map<YearMonth, int[]> byMonth = new TreeMap<>();

        for (Event event : eventRepository.findAll()) {
            LocalDate date = event.getDate();
            if (date == null) {
                continue;
            }
            YearMonth month = YearMonth.from(date);
            int[] totals = byMonth.computeIfAbsent(month, key -> new int[2]);
            totals[0] += event.getAttendancePredicted() != null ? event.getAttendancePredicted() : 0;
            totals[1] += event.getAttendanceActual() != null ? event.getAttendanceActual() : 0;
        }

        List<Map.Entry<YearMonth, int[]>> entries = new ArrayList<>(byMonth.entrySet());
        if (entries.size() > CHART_MONTHS) {
            entries = entries.subList(entries.size() - CHART_MONTHS, entries.size());
        }

        return entries.stream()
                .map(entry -> {
                    String label = entry.getKey().atDay(1).format(MONTH_LABEL);
                    return ChartPointResponse.builder()
                            .label(label)
                            .name(label)
                            .predicted(entry.getValue()[0])
                            .actual(entry.getValue()[1])
                            .build();
                })
                .collect(Collectors.toList());
    }

    /** Headline counters for the dashboard tiles. */
    @Transactional(readOnly = true)
    public DashboardStatsResponse getDashboardStats() {
        List<Event> events = eventRepository.findAll();

        int totalPredicted = events.stream()
                .mapToInt(event -> event.getAttendancePredicted() != null ? event.getAttendancePredicted() : 0)
                .sum();

        int avgConfidence = (int) Math.round(events.stream()
                .filter(event -> event.getConfidence() != null && event.getConfidence() > 0)
                .mapToInt(Event::getConfidence)
                .average()
                .orElse(0.0));

        int activeEvents = (int) events.stream()
                .filter(event -> "Active".equalsIgnoreCase(event.getStatus()))
                .count();

        int openIssues = (int) issueRepository.findAll().stream()
                .filter(issue -> !isClosed(issue.getStatus()))
                .count();

        int pendingAcknowledgements = (int) acknowledgementRepository.findAll().stream()
                .filter(ack -> "Pending".equalsIgnoreCase(ack.getStatus()))
                .count();

        long totalHistoricalVols = events.stream()
            .filter(e -> "Completed".equalsIgnoreCase(e.getStatus()) && e.getVolunteersUsed() != null)
            .mapToInt(Event::getVolunteersUsed).sum();

        return DashboardStatsResponse.builder()
                .totalEvents(events.size())
                .totalStaff((int) staffRepository.count())
                .totalVolunteers((int) volunteerRepository.count() + (int) totalHistoricalVols)
                .totalZones((int) zoneRepository.count())
                .totalPeoplePredicted(totalPredicted)
                .avgConfidence(avgConfidence)
                .activeEvents(activeEvents)
                .openIssues(openIssues)
                .pendingAcknowledgements(pendingAcknowledgements)
                .chartData(getChartData())
                .build();
    }

    // ------------------------------------------------------------- metrics

    /**
     * 100 minus the mean absolute percentage error between predicted and actual
     * attendance, over events where both numbers exist. With nothing to compare
     * yet this reports 0 rather than inventing a flattering score.
     */
    private int predictionAccuracy() {
        List<Event> comparable = eventRepository.findAll().stream()
                .filter(event -> event.getAttendancePredicted() != null && event.getAttendancePredicted() > 0)
                .filter(event -> event.getAttendanceActual() != null && event.getAttendanceActual() > 0)
                .toList();

        if (comparable.isEmpty()) {
            return 0;
        }

        double totalError = 0.0;
        for (Event event : comparable) {
            double actual = event.getAttendanceActual();
            double predicted = event.getAttendancePredicted();
            totalError += Math.abs(predicted - actual) / actual;
        }

        double accuracy = 100.0 - (totalError / comparable.size()) * 100.0;
        return clampPercent(accuracy);
    }

    /** Share of zones that are not sitting at HIGH or CRITICAL crowd risk. */
    private int crowdManagement() {
        List<Zone> zones = zoneRepository.findAll();
        if (zones.isEmpty()) {
            return 0;
        }
        long safe = zones.stream()
                .filter(zone -> !"HIGH".equalsIgnoreCase(zone.getRiskLevel())
                        && !"CRITICAL".equalsIgnoreCase(zone.getRiskLevel()))
                .count();
        return clampPercent((safe * 100.0) / zones.size());
    }

    /** Share of staff currently on duty. */
    private int staffPerformance() {
        List<Staff> staff = staffRepository.findAll();
        if (staff.isEmpty()) {
            return 0;
        }
        long onDuty = staff.stream()
                .filter(member -> "On Duty".equalsIgnoreCase(member.getStatus()))
                .count();
        return clampPercent((onDuty * 100.0) / staff.size());
    }

    /** Share of volunteers marked present across current active events and historical completions. */
    private int volunteerPerformance() {
        long total = 0;
        long present = 0;
        
        List<Volunteer> vols = volunteerRepository.findAll();
        total += vols.size();
        present += vols.stream().filter(v -> "Present".equalsIgnoreCase(v.getAttendance())).count();
        
        for (Event event : eventRepository.findAll()) {
            if ("Completed".equalsIgnoreCase(event.getStatus())) {
                total += event.getVolunteersUsed() != null ? event.getVolunteersUsed() : 0;
                present += event.getVolunteersPresent() != null ? event.getVolunteersPresent() : 0;
            }
        }
        
        if (total == 0) {
            return 0;
        }
        return clampPercent((present * 100.0) / total);
    }

    /**
     * Share of reported issues that have been resolved or closed. With no
     * issues logged at all, nothing has gone wrong, so this reports 100.
     */
    private int emergencyResponse() {
        List<Issue> issues = issueRepository.findAll();
        if (issues.isEmpty()) {
            return 100;
        }
        long closed = issues.stream()
                .filter(issue -> isClosed(issue.getStatus()))
                .count();
        return clampPercent((closed * 100.0) / issues.size());
    }

    private boolean isClosed(String status) {
        return "Resolved".equalsIgnoreCase(status) || "Closed".equalsIgnoreCase(status);
    }

    private int clampPercent(double value) {
        return (int) Math.round(Math.max(0.0, Math.min(100.0, value)));
    }

    private SuccessMetricResponse metric(String name, int value) {
        return SuccessMetricResponse.builder().metric(name).value(value).build();
    }
}
