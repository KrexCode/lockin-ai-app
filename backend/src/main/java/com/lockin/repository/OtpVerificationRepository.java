package com.lockin.repository;

import com.lockin.entity.OtpPurpose;
import com.lockin.entity.OtpVerificationEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Optional;

public interface OtpVerificationRepository extends JpaRepository<OtpVerificationEntity, Long> {

    Optional<OtpVerificationEntity> findTopByEmailIgnoreCaseAndPurposeOrderByCreatedAtDesc(
            String email, OtpPurpose purpose);

    Optional<OtpVerificationEntity> findTopByEmailIgnoreCaseAndPurposeAndUsedFalseOrderByCreatedAtDesc(
            String email, OtpPurpose purpose);

    @Modifying
    @Query("UPDATE OtpVerificationEntity o SET o.used = true WHERE LOWER(o.email) = LOWER(:email) AND o.purpose = :purpose AND o.used = false")
    int invalidateActiveOtps(@Param("email") String email, @Param("purpose") OtpPurpose purpose);

    @Modifying
    @Query("DELETE FROM OtpVerificationEntity o WHERE o.expiresAt <= :now OR (o.used = true AND o.createdAt <= :usedCutoff)")
    int deleteExpiredOrStale(@Param("now") Instant now, @Param("usedCutoff") Instant usedCutoff);
}
