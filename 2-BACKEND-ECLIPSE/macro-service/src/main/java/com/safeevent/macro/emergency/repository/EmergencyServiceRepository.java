package com.safeevent.macro.emergency.repository;

import com.safeevent.macro.emergency.entity.EmergencyServiceEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface EmergencyServiceRepository extends JpaRepository<EmergencyServiceEntity, Long> {

    List<EmergencyServiceEntity> findByEventId(Long eventId);
}
