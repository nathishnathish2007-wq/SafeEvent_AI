package com.safeevent.macro.emergency.repository;

import com.safeevent.macro.emergency.entity.EmergencyScenario;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface EmergencyScenarioRepository extends JpaRepository<EmergencyScenario, Long> {

    List<EmergencyScenario> findByEventId(Long eventId);
}
