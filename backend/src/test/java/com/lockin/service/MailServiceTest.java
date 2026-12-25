package com.lockin.service;

import com.lockin.config.AppProperties;
import com.lockin.entity.OtpPurpose;
import com.lockin.exception.ApiException;
import jakarta.mail.Session;
import jakarta.mail.internet.MimeMessage;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.mail.MailSendException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.Properties;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class MailServiceTest {

    @SuppressWarnings("unchecked")
    private static ObjectProvider<JavaMailSender> providerOf(JavaMailSender sender) {
        ObjectProvider<JavaMailSender> provider = mock(ObjectProvider.class);
        when(provider.getIfAvailable()).thenReturn(sender);
        return provider;
    }

    @Test
    void skipsSmtpCompletelyWhenDevModeIsTrueEvenIfSmtpIsConfigured() {
        AppProperties props = new AppProperties();
        props.getMail().setDevMode(true);
        props.getMail().setFrom("noreply.ictinfracon.develper@gmail.com");

        JavaMailSender sender = mock(JavaMailSender.class);
        MailService service = new MailService(providerOf(sender), props);
        ReflectionTestUtils.setField(service, "mailHost", "smtp.gmail.com");
        ReflectionTestUtils.setField(service, "mailUsername", "noreply.ictinfracon.develper@gmail.com");
        ReflectionTestUtils.setField(service, "mailPassword", "app-password-here");

        MailService.MailResult result = service.sendOtpEmail("user@example.com", "Kishan", "998877", OtpPurpose.REGISTER);

        assertTrue(result.devMode());
        assertEquals("998877", result.devOtp());
        verifyNoInteractions(sender);
    }

    @Test
    void returnsDevOtpWhenSmtpCredentialsAreBlankEvenIfDevModeIsFalse() {
        AppProperties props = new AppProperties();
        props.getMail().setDevMode(false);

        JavaMailSender sender = mock(JavaMailSender.class);
        MailService service = new MailService(providerOf(sender), props);
        ReflectionTestUtils.setField(service, "mailHost", "smtp.gmail.com");
        ReflectionTestUtils.setField(service, "mailUsername", "kishan.ictinfracon@gmail.com");
        ReflectionTestUtils.setField(service, "mailPassword", "");

        MailService.MailResult result = service.sendOtpEmail("user@example.com", "Kishan", "123456", OtpPurpose.REGISTER);

        assertTrue(result.devMode());
        assertEquals("123456", result.devOtp());
        verify(sender, never()).send(any(MimeMessage.class));
    }

    @Test
    void dispatchesHtmlMimeMessageWhenGmailSmtpIsConfigured() {
        AppProperties props = new AppProperties();
        props.getMail().setDevMode(false);
        props.getMail().setFrom("kishan.ictinfracon@gmail.com");

        JavaMailSender sender = mock(JavaMailSender.class);
        MimeMessage mime = new MimeMessage(Session.getInstance(new Properties()));
        when(sender.createMimeMessage()).thenReturn(mime);

        MailService service = new MailService(providerOf(sender), props);
        ReflectionTestUtils.setField(service, "mailHost", "smtp.gmail.com");
        ReflectionTestUtils.setField(service, "mailUsername", "kishan.ictinfracon@gmail.com");
        ReflectionTestUtils.setField(service, "mailPassword", "app-password-here");

        MailService.MailResult result = service.sendOtpEmail("user@example.com", "Kishan", "654321", OtpPurpose.RESET_PASSWORD);

        assertFalse(result.devMode());
        assertNull(result.devOtp());
        verify(sender, times(1)).send(mime);
    }

    @Test
    void throwsBadGatewayWhenLiveSmtpFails() {
        AppProperties props = new AppProperties();
        props.getMail().setDevMode(false);
        props.getMail().setFrom("kishan.ictinfracon@gmail.com");

        JavaMailSender sender = mock(JavaMailSender.class);
        MimeMessage mime = new MimeMessage(Session.getInstance(new Properties()));
        when(sender.createMimeMessage()).thenReturn(mime);
        doThrow(new MailSendException("SMTP auth failed")).when(sender).send(mime);

        MailService service = new MailService(providerOf(sender), props);
        ReflectionTestUtils.setField(service, "mailHost", "smtp.gmail.com");
        ReflectionTestUtils.setField(service, "mailUsername", "kishan.ictinfracon@gmail.com");
        ReflectionTestUtils.setField(service, "mailPassword", "bad-pass");

        ApiException ex = assertThrows(
                ApiException.class,
                () -> service.sendOtpEmail("user@example.com", "Kishan", "112233", OtpPurpose.REGISTER)
        );
        assertEquals(502, ex.getStatus().value());
    }
}
