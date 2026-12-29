package com.safeevent.macro.acknowledgement.repository;

import com.safeevent.macro.acknowledgement.entity.Acknowledgement;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface AcknowledgementRepository extends JpaRepository<Acknowledgement, Long> {

    List<Acknowledgement> findByEventId(Long eventId);

    List<Acknowledgement> findByUserId(Long userId);

    Optional<Acknowledgement> findByAckId(String ackId);

    long countByEventId(Long eventId);

    long countByEventIdAndStatus(Long eventId, String status);

    boolean existsByAckId(String ackId);
}
