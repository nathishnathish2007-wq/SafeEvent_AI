package com.safeevent.macro.issue.service;

import com.safeevent.macro.event.repository.EventRepository;
import com.safeevent.macro.exception.ResourceNotFoundException;
import com.safeevent.macro.issue.dto.IssueRequest;
import com.safeevent.macro.issue.dto.IssueResponse;
import com.safeevent.macro.issue.dto.IssueUpdateRequest;
import com.safeevent.macro.issue.entity.Issue;
import com.safeevent.macro.issue.repository.IssueRepository;
import com.safeevent.macro.userref.UserDirectory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class IssueService {

    private final IssueRepository issueRepository;
    private final EventRepository eventRepository;
    private final UserDirectory userDirectory;

    public IssueService(IssueRepository issueRepository,
                        EventRepository eventRepository,
                        UserDirectory userDirectory) {
        this.issueRepository = issueRepository;
        this.eventRepository = eventRepository;
        this.userDirectory = userDirectory;
    }

    @Transactional(readOnly = true)
    public List<IssueResponse> getIssuesByEventId(Long eventId) {
        requireEvent(eventId);
        List<Issue> issues = issueRepository.findByEventId(eventId);
        Map<Long, String> names = userDirectory.namesFor(issues, Issue::getReporterId);
        return issues.stream()
                .map(issue -> mapToResponse(issue, names.get(issue.getReporterId())))
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public IssueResponse getIssueById(Long id) {
        Issue issue = findIssue(id);
        return mapToResponse(issue, userDirectory.nameOf(issue.getReporterId()));
    }

    /**
     * @param reporterUserId users.id from the caller's JWT, written to
     *                       issues.reporter_id. Taken from the token rather
     *                       than the body so an issue cannot be filed in
     *                       someone else's name.
     */
    @Transactional
    public IssueResponse createIssue(Long eventId, IssueRequest request, Long reporterUserId, String reporterName) {
        requireEvent(eventId);

        Issue issue = Issue.builder()
                .issueId(nextIssueId())
                .type(request.getType())
                .priority(request.getPriority() != null ? request.getPriority() : "Medium")
                .title(request.getTitle())
                .zone(request.getZone())
                .description(request.getDescription())
                .status("Submitted")
                .eventId(eventId)
                .reporterId(reporterUserId)
                .build();

        return mapToResponse(issueRepository.save(issue), reporterName);
    }

    /** Partial update, including status transitions. */
    @Transactional
    public IssueResponse updateIssue(Long id, IssueUpdateRequest request) {
        Issue issue = findIssue(id);

        if (request.getType() != null) issue.setType(request.getType());
        if (request.getPriority() != null) issue.setPriority(request.getPriority());
        if (request.getTitle() != null) issue.setTitle(request.getTitle());
        if (request.getZone() != null) issue.setZone(request.getZone());
        if (request.getDescription() != null) issue.setDescription(request.getDescription());
        if (request.getStatus() != null) issue.setStatus(request.getStatus());

        Issue saved = issueRepository.save(issue);
        return mapToResponse(saved, userDirectory.nameOf(saved.getReporterId()));
    }

    /** Next ISS-nnn; issue_id is UNIQUE so the sequence is global. */
    private String nextIssueId() {
        long total = issueRepository.count();
        int next = (int) total + 1;
        String candidate = String.format("ISS-%03d", next);
        while (issueRepository.existsByIssueId(candidate)) {
            next++;
            candidate = String.format("ISS-%03d", next);
        }
        return candidate;
    }

    private void requireEvent(Long eventId) {
        if (!eventRepository.existsById(eventId)) {
            throw new ResourceNotFoundException("Event not found with id: " + eventId);
        }
    }

    private Issue findIssue(Long id) {
        return issueRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Issue not found with id: " + id));
    }

    private IssueResponse mapToResponse(Issue issue, String reporterName) {
        return IssueResponse.builder()
                .id(issue.getId())
                .issueId(issue.getIssueId())
                .type(issue.getType())
                .priority(issue.getPriority())
                .title(issue.getTitle())
                .zone(issue.getZone())
                .description(issue.getDescription())
                .status(issue.getStatus())
                .reporterId(issue.getReporterId())
                .reporterName(reporterName)
                .eventId(issue.getEventId())
                .createdAt(issue.getCreatedAt())
                .build();
    }
}
