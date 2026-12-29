package com.safeevent.macro.emergency.service;

import com.safeevent.macro.emergency.dto.EmergencyScenarioResponse;
import com.safeevent.macro.emergency.dto.EmergencyServiceResponse;
import com.safeevent.macro.emergency.entity.EmergencyScenario;
import com.safeevent.macro.emergency.entity.EmergencyServiceEntity;
import com.safeevent.macro.emergency.repository.EmergencyScenarioRepository;
import com.safeevent.macro.emergency.repository.EmergencyServiceRepository;
import com.safeevent.macro.event.repository.EventRepository;
import com.safeevent.macro.exception.ResourceNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;

@Service
public class EmergencyManagementService {

    private final EmergencyScenarioRepository scenarioRepository;
    private final EmergencyServiceRepository serviceRepository;
    private final EventRepository eventRepository;

    public EmergencyManagementService(EmergencyScenarioRepository scenarioRepository,
                                      EmergencyServiceRepository serviceRepository,
                                      EventRepository eventRepository) {
        this.scenarioRepository = scenarioRepository;
        this.serviceRepository = serviceRepository;
        this.eventRepository = eventRepository;
    }

    @Transactional(readOnly = true)
    public List<EmergencyScenarioResponse> getScenariosByEventId(Long eventId) {
        requireEvent(eventId);
        return scenarioRepository.findByEventId(eventId).stream()
                .map(this::mapToScenarioResponse)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<EmergencyServiceResponse> getServicesByEventId(Long eventId) {
        requireEvent(eventId);
        return serviceRepository.findByEventId(eventId).stream()
                .map(this::mapToServiceResponse)
                .collect(Collectors.toList());
    }

    private void requireEvent(Long eventId) {
        if (!eventRepository.existsById(eventId)) {
            throw new ResourceNotFoundException("Event not found with id: " + eventId);
        }
    }

    private EmergencyScenarioResponse mapToScenarioResponse(EmergencyScenario scenario) {
        return EmergencyScenarioResponse.builder()
                .id(scenario.getId())
                .scenarioId(scenario.getScenarioId())
                .label(scenario.getLabel())
                .color(scenario.getColor())
                .riskLevel(scenario.getRiskLevel())
                .instructions(scenario.getInstructions())
                .safeRoutes(scenario.getSafeRoutes())
                .gates(scenario.getGates())
                .eventId(scenario.getEventId())
                .build();
    }

    private EmergencyServiceResponse mapToServiceResponse(EmergencyServiceEntity service) {
        return EmergencyServiceResponse.builder()
                .id(service.getId())
                .label(service.getLabel())
                .phoneNumber(service.getPhoneNumber())
                .color(service.getColor())
                .eventId(service.getEventId())
                .build();
    }
}
