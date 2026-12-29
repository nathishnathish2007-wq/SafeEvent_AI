package com.safeevent.macro.issue.repository;

import com.safeevent.macro.issue.entity.Issue;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface IssueRepository extends JpaRepository<Issue, Long> {

    List<Issue> findByEventId(Long eventId);

    List<Issue> findByReporterId(Long reporterId);

    Optional<Issue> findByIssueId(String issueId);

    long countByEventId(Long eventId);

    long countByEventIdAndStatus(Long eventId, String status);

    long countByStatus(String status);

    boolean existsByIssueId(String issueId);
}
