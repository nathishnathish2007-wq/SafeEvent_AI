package com.safeevent.macro.exception;

/**
 * The Python AI service on :5000 could not be reached, timed out, or answered
 * with an error.
 *
 * Deliberately its own type rather than reusing an existing exception, because
 * it maps to 503 SERVICE UNAVAILABLE - "the AI is down, try again" - which is a
 * genuinely different situation from a 400 (your request was wrong) or a 500
 * (SafeEvent itself is broken). The organiser needs to be able to tell those
 * apart, and every other part of SafeEvent keeps working while this one is
 * failing.
 *
 * It is NOT caught and papered over with fallback numbers: a prediction the user
 * believes came from the model, but did not, is worse than an honest error.
 */
public class AiServiceUnavailableException extends RuntimeException {

    public AiServiceUnavailableException(String message) {
        super(message);
    }

    public AiServiceUnavailableException(String message, Throwable cause) {
        super(message, cause);
    }
}
