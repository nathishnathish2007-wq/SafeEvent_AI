package com.safeevent.macro.event.repository;

import com.safeevent.macro.event.entity.Event;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface EventRepository extends JpaRepository<Event, Long> {

    Optional<Event> findByEventId(String eventId);

    List<Event> findByCreatedBy(Long userId);

    List<Event> findByStatus(String status);

    boolean existsByEventId(String eventId);

    long countByStatus(String status);
}
