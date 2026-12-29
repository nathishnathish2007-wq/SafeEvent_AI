package com.safeevent.macro.acknowledgement.service;

import com.safeevent.macro.acknowledgement.dto.AcknowledgementRequest;
import com.safeevent.macro.acknowledgement.dto.AcknowledgementResponse;
import com.safeevent.macro.acknowledgement.entity.Acknowledgement;
import com.safeevent.macro.acknowledgement.repository.AcknowledgementRepository;
import com.safeevent.macro.event.repository.EventRepository;
import com.safeevent.macro.exception.ResourceNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.stream.Collectors;

@Service
public class AcknowledgementService {

    private static final DateTimeFormatter TIME_FORMAT = DateTimeFormatter.ofPattern("HH:mm:ss");

    private final AcknowledgementRepository acknowledgementRepository;
    private final EventRepository eventRepository;

    public AcknowledgementService(AcknowledgementRepository acknowledgementRepository,
                                  EventRepository eventRepository) {
        this.acknowledgementRepository = acknowledgementRepository;
        this.eventRepository = eventRepository;
    }

    @Transactional(readOnly = true)
    public List<AcknowledgementResponse> getByEventId(Long eventId) {
        requireEvent(eventId);
        return acknowledgementRepository.findByEventId(eventId).stream()
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }

    @Transactional
    public AcknowledgementResponse createAcknowledgement(Long eventId, AcknowledgementRequest request) {
        requireEvent(eventId);

        Acknowledgement acknowledgement = Acknowledgement.builder()
                .ackId(nextAckId())
                .type(request.getType())
                .message(request.getMessage())
                .sender(request.getSender() != null && !request.getSender().isBlank()
                        ? request.getSender() : "Admin Control")
                .time(request.getTime() != null && !request.getTime().isBlank()
                        ? request.getTime() : LocalTime.now().format(TIME_FORMAT))
                .status("Pending")
                .eventId(eventId)
                .userId(request.getUserId())
                .build();

        return mapToResponse(acknowledgementRepository.save(acknowledgement));
    }

    /** Recipient has seen the message. */
    @Transactional
    public AcknowledgementResponse acknowledge(Long id) {
        Acknowledgement acknowledgement = findAcknowledgement(id);
        acknowledgement.setStatus("Acknowledged");
        return mapToResponse(acknowledgementRepository.save(acknowledgement));
    }

    /** Recipient has confirmed they have acted on it. */
    @Transactional
    public AcknowledgementResponse confirm(Long id) {
        Acknowledgement acknowledgement = findAcknowledgement(id);
        acknowledgement.setStatus("Confirmed");
        return mapToResponse(acknowledgementRepository.save(acknowledgement));
    }

    /** Next ACK-nnn; ack_id is UNIQUE so the sequence is global. */
    private String nextAckId() {
        long total = acknowledgementRepository.count();
        int next = (int) total + 1;
        String candidate = String.format("ACK-%03d", next);
        while (acknowledgementRepository.existsByAckId(candidate)) {
            next++;
            candidate = String.format("ACK-%03d", next);
        }
        return candidate;
    }

    private void requireEvent(Long eventId) {
        if (!eventRepository.existsById(eventId)) {
            throw new ResourceNotFoundException("Event not found with id: " + eventId);
        }
    }

    private Acknowledgement findAcknowledgement(Long id) {
        return acknowledgementRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Acknowledgement not found with id: " + id));
    }

    private AcknowledgementResponse mapToResponse(Acknowledgement acknowledgement) {
        return AcknowledgementResponse.builder()
                .id(acknowledgement.getId())
                .ackId(acknowledgement.getAckId())
                .type(acknowledgement.getType())
                .message(acknowledgement.getMessage())
                .sender(acknowledgement.getSender())
                .time(acknowledgement.getTime())
                .status(acknowledgement.getStatus())
                .eventId(acknowledgement.getEventId())
                .userId(acknowledgement.getUserId())
                .build();
    }
}
