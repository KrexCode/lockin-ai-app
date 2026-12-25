package com.lockin.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.lockin.config.AppProperties;
import com.lockin.dto.AiChatRequestDto;
import com.lockin.dto.AiChatResponseDto;
import com.lockin.security.AuthenticatedUser;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class AiServiceTest {

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Test
    void chatReturnsGracefulUnconfiguredResponseWhenApiKeyIsMissing() {
        AppProperties props = new AppProperties();
        AiService service = new AiService(props, objectMapper);
        AuthenticatedUser principal = new AuthenticatedUser(1L, "Kishan", "kishan@example.com", "tok", Instant.now().plusSeconds(3600));

        AiChatResponseDto response = service.chat(
                principal,
                new AiChatRequestDto("Add a morning habit", List.of(), Map.of(), "2026-12-25")
        );

        assertTrue(response.ok());
        assertFalse(response.configured());
        assertEquals("gemini", response.provider());
        assertEquals("gemini-2.5-flash", response.model());
        assertEquals("NONE", response.actionType());
        assertTrue(response.reply().contains("GEMINI_API_KEY"));
    }

    @Test
    void parseStructuredModelReplyHandlesFencedJsonAndQuickReplies() {
        AppProperties props = new AppProperties();
        AiService service = new AiService(props, objectMapper);

        String raw = """
                ```json
                {
                  "reply": "Pinned Morning Walk with an 8:00 AM reminder.",
                  "actionType": "add_habit",
                  "actionPayload": {
                    "name": "Morning Walk",
                    "category": "Health",
                    "reminderTime": "08:00"
                  },
                  "quickReplies": [
                    { "label": "Open Checklist", "prompt": "Open my checklist", "style": "primary" }
                  ]
                }
                ```
                """;

        AiChatResponseDto parsed = service.parseStructuredModelReply("gemini", "gemini-2.5-flash", raw);

        assertTrue(parsed.ok());
        assertTrue(parsed.configured());
        assertEquals("ADD_HABIT", parsed.actionType());
        assertEquals("Morning Walk", parsed.actionPayload().get("name"));
        assertEquals("08:00", parsed.actionPayload().get("reminderTime"));
        assertEquals(1, parsed.quickReplies().size());
        assertEquals("Open Checklist", parsed.quickReplies().get(0).label());
        assertEquals("Open my checklist", parsed.quickReplies().get(0).prompt());
    }

    @Test
    void parseStructuredModelReplySanitizesUnknownAndDeleteActionsToNone() {
        AppProperties props = new AppProperties();
        AiService service = new AiService(props, objectMapper);

        String shellRaw = """
                {
                  "reply": "I only assist with LockIn habits, tasks, and challenges.",
                  "actionType": "EXECUTE_SHELL"
                }
                """;
        assertEquals("NONE", service.parseStructuredModelReply("gemini", "gemini-2.5-flash", shellRaw).actionType());

        String deleteTaskRaw = """
                {
                  "reply": "No, deleting is not allowed.",
                  "actionType": "DELETE_TASK"
                }
                """;
        assertEquals("NONE", service.parseStructuredModelReply("gemini", "gemini-2.5-flash", deleteTaskRaw).actionType());

        String restoreRaw = """
                {
                  "reply": "Demo data restored.",
                  "actionType": "RESTORE_DEMO_DATA",
                  "actionPayload": { "confirmed": true }
                }
                """;
        AiChatResponseDto restoreParsed = service.parseStructuredModelReply("gemini", "gemini-2.5-flash", restoreRaw);
        assertEquals("RESTORE_DEMO_DATA", restoreParsed.actionType());
        assertEquals(Boolean.TRUE, restoreParsed.actionPayload().get("confirmed"));
    }

    @Test
    void buildSystemInstructionEnforcesAppScopeAndDateRules() {
        AppProperties props = new AppProperties();
        AiService service = new AiService(props, objectMapper);
        AuthenticatedUser principal = new AuthenticatedUser(7L, "Kishan", "kishan@example.com", "tok", Instant.now().plusSeconds(3600));

        String prompt = service.buildSystemInstruction(principal, "2026-12-25", Map.of("todayDone", 2));

        assertTrue(prompt.contains("2026-12-25"));
        assertTrue(prompt.contains("Kishan"));
        assertTrue(prompt.contains("ONLY help with LockIn application features"));
        assertTrue(prompt.contains("STRICT NO-DELETE RULE"));
        assertTrue(prompt.contains("RESTORE DEMO DATA CONFIRMATION RULE"));
        assertTrue(prompt.contains("Do NOT talk about what languages you support"));
        assertTrue(prompt.contains("never future dates"));
        assertTrue(prompt.contains("Tasks support 6 frequencies"));
    }

    @Test
    @SuppressWarnings("unchecked")
    void buildGeminiResponseSchemaMatchesUppercaseGeminiSchemaRules() {
        AppProperties props = new AppProperties();
        AiService service = new AiService(props, objectMapper);

        Map<String, Object> schema = service.buildGeminiResponseSchema();
        assertEquals("OBJECT", schema.get("type"));

        Map<String, Object> propsMap = (Map<String, Object>) schema.get("properties");
        assertTrue(propsMap.containsKey("reply"));
        assertTrue(propsMap.containsKey("actionType"));
        assertTrue(propsMap.containsKey("actionPayload"));
        assertTrue(propsMap.containsKey("quickReplies"));

        Map<String, Object> actionPayloadSchema = (Map<String, Object>) propsMap.get("actionPayload");
        Map<String, Object> payloadProps = (Map<String, Object>) actionPayloadSchema.get("properties");
        assertTrue(payloadProps.containsKey("frequency"));
        assertTrue(payloadProps.containsKey("customDates"));
        assertTrue(payloadProps.containsKey("weekDays"));
        assertTrue(payloadProps.containsKey("monthDay"));
        assertTrue(payloadProps.containsKey("confirmed"));
    }
}
