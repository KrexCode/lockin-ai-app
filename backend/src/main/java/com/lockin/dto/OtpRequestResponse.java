package com.lockin.dto;

import com.fasterxml.jackson.annotation.JsonInclude;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record OtpRequestResponse(
        boolean ok,
        String message,
        long expiresInMinutes,
        long cooldownSeconds,
        boolean devMode,
        String devOtp
) {
}
