package com.safeevent.macro.event.dto;

import lombok.Data;

/**
 * Body of POST /api/events/{id}/predict.
 *
 * Both fields are optional overrides: when present they are used instead of the
 * values already stored on the event, which lets an organiser ask "what would
 * attendance look like if this ran on a Weekend instead?" without editing the
 * event first.
 */
@Data
public class AIPredictionRequest {

    /** Overrides events.type for this run, e.g. Cultural, Conference, Sports. */
    private String eventType;

    /** Overrides events.day_type for this run, e.g. Normal, Weekend, Holiday. */
    private String dayType;
}
