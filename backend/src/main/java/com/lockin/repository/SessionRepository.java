package com.lockin.repository;

import com.lockin.entity.SessionEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Optional;

public interface SessionRepository extends JpaRepository<SessionEntity, String> {

    @Query("SELECT s FROM SessionEntity s JOIN FETCH s.user u WHERE s.token = :token")
    Optional<SessionEntity> findByTokenWithUser(@Param("token") String token);

    @Modifying
    @Query("DELETE FROM SessionEntity s WHERE s.user.id = :userId")
    int deleteAllByUserId(@Param("userId") Long userId);

    @Modifying
    @Query("DELETE FROM SessionEntity s WHERE s.expiresAt <= :now")
    int deleteExpired(@Param("now") Instant now);
}
