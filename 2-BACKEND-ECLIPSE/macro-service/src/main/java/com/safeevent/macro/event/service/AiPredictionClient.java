package com.safeevent.macro.event.service;

import com.safeevent.macro.event.dto.AiServiceRequest;
import com.safeevent.macro.event.dto.AiServiceResponse;
import com.safeevent.macro.exception.AiServiceUnavailableException;
import com.safeevent.macro.exception.BadRequestException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.web.client.RestTemplateBuilder;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.HttpServerErrorException;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestTemplate;

import java.time.Duration;

/**
 * The only place in macro-service that talks to the Python AI service.
 *
 * Isolated in its own component on purpose: EventService stays business logic
 * and knows nothing about HTTP, timeouts or transport failures, and the AI
 * service's address is a single property rather than a literal scattered
 * through the codebase.
 *
 * Nothing here is a Spring bean of type RestTemplate, so no global RestTemplate
 * bean is introduced into the context that could affect anything else.
 */
@Component
public class AiPredictionClient {

    private static final Logger log = LoggerFactory.getLogger(AiPredictionClient.class);

    private final RestTemplate restTemplate;
    private final String predictUrl;

    public AiPredictionClient(RestTemplateBuilder builder,
                              @Value("${app.ai.base-url:http://localhost:5000}") String baseUrl,
                              @Value("${app.ai.connect-timeout-ms:2000}") long connectTimeoutMs,
                              @Value("${app.ai.read-timeout-ms:8000}") long readTimeoutMs) {
        // Short, explicit timeouts. runAIPrediction is @Transactional, so an
        // unbounded HTTP call would pin a database connection for as long as the
        // AI service felt like hanging. Failing fast is the safer behaviour.
        this.restTemplate = builder
                .setConnectTimeout(Duration.ofMillis(connectTimeoutMs))
                .setReadTimeout(Duration.ofMillis(readTimeoutMs))
                .build();
        this.predictUrl = trimTrailingSlash(baseUrl) + "/predict";
    }

    /**
     * POSTs the event capacity and its real zones to the AI service.
     *
     * @throws BadRequestException              the AI service rejected the payload (400)
     * @throws AiServiceUnavailableException    unreachable, timed out, or 5xx
     */
    public AiServiceResponse predict(AiServiceRequest request) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);

        try {
            ResponseEntity<AiServiceResponse> response = restTemplate.postForEntity(
                    predictUrl, new HttpEntity<>(request, headers), AiServiceResponse.class);

            AiServiceResponse body = response.getBody();
            if (body == null || body.getAttendancePredicted() == null) {
                throw new AiServiceUnavailableException(
                        "AI service returned an empty or unusable prediction");
            }
            return body;

        } catch (HttpClientErrorException ex) {
            // A 4xx means we sent something the model could not use. That is our
            // bug or bad event data, not an outage, so it surfaces as a 400.
            log.warn("AI service rejected the prediction request: {}", ex.getResponseBodyAsString());
            throw new BadRequestException(
                    "The AI service could not process this event: " + ex.getStatusText());

        } catch (HttpServerErrorException ex) {
            log.error("AI service returned {}: {}", ex.getStatusCode(), ex.getResponseBodyAsString());
            throw new AiServiceUnavailableException(
                    "The AI prediction service reported an internal error");

        } catch (ResourceAccessException ex) {
            // Connection refused, DNS failure, or timeout - i.e. Flask is not running.
            log.error("AI service unreachable at {}: {}", predictUrl, ex.getMessage());
            throw new AiServiceUnavailableException(
                    "The AI prediction service is not reachable at " + predictUrl
                            + ". Start it with: python 4-AI-SERVICE/app.py", ex);

        } catch (RestClientException ex) {
            log.error("AI service call failed at {}", predictUrl, ex);
            throw new AiServiceUnavailableException(
                    "The AI prediction service could not be called", ex);
        }
    }

    private static String trimTrailingSlash(String value) {
        return value.endsWith("/") ? value.substring(0, value.length() - 1) : value;
    }
}
