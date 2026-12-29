package com.safeevent.macro.userref;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Collection;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Resolves users.id -> display name for response DTOs.
 *
 * Deliberately batch-oriented: list endpoints resolve every name in a single
 * query rather than one query per row, which is what an N+1 lazy association
 * would have cost.
 */
@Service
public class UserDirectory {

    private final UserRefRepository userRefRepository;

    public UserDirectory(UserRefRepository userRefRepository) {
        this.userRefRepository = userRefRepository;
    }

    /** Names for a batch of user ids. Missing or null ids are simply absent from the map. */
    @Transactional(readOnly = true)
    public Map<Long, String> namesByUserId(Collection<Long> userIds) {
        List<Long> ids = userIds.stream()
                .filter(Objects::nonNull)
                .distinct()
                .collect(Collectors.toList());

        if (ids.isEmpty()) {
            return Collections.emptyMap();
        }

        return userRefRepository.findByIdIn(ids).stream()
                .collect(Collectors.toMap(UserRef::getId, UserRef::getName, (a, b) -> a));
    }

    /** Name for a single user id, or null if unknown. */
    @Transactional(readOnly = true)
    public String nameOf(Long userId) {
        if (userId == null) {
            return null;
        }
        return userRefRepository.findById(userId).map(UserRef::getName).orElse(null);
    }

    /** Convenience for mapping a list of entities in one pass. */
    public <T> Map<Long, String> namesFor(Collection<T> items, Function<T, Long> userIdExtractor) {
        return namesByUserId(items.stream().map(userIdExtractor).collect(Collectors.toList()));
    }
}
