package com.lockin.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.lockin.config.AppProperties;
import com.lockin.dto.AiChatRequestDto;
import com.lockin.dto.AiChatResponseDto;
import com.lockin.exception.ApiException;
import com.lockin.security.AuthenticatedUser;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.LocalDate;
import java.util.*;

@Slf4j
@Service
public class AiService {

    private static final String GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/models/";
    private static final String GROQ_DEFAULT_ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";
    private static final String OPENAI_DEFAULT_ENDPOINT = "https://api.openai.com/v1/chat/completions";

    private static final List<String> VALID_ACTIONS = List.of(
            "NONE",
            "ASK_CLARIFICATION",
            "ADD_HABIT",
            "COMPLETE_HABIT",
            "UNCOMPLETE_HABIT",
            "COMPLETE_ALL_HABITS",
            "ADD_TASK",
            "COMPLETE_TASK",
            "ADD_CHALLENGE",
            "CHECKIN_CHALLENGE",
            "RESTORE_DEMO_DATA",
            "SET_DAILY_REMINDER",
            "NAVIGATE",
            "SET_THEME",
            "SET_VOICE",
            "SYNC_DB",
            "LOGOUT"
    );

    private final AppProperties appProperties;
    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;

    @Autowired
    public AiService(AppProperties appProperties, ObjectMapper objectMapper) {
        this(
                appProperties,
                objectMapper,
                HttpClient.newBuilder()
                        .connectTimeout(Duration.ofSeconds(10))
                        .build()
        );
    }

    AiService(AppProperties appProperties, ObjectMapper objectMapper, HttpClient httpClient) {
        this.appProperties = appProperties;
        this.objectMapper = objectMapper;
        this.httpClient = httpClient;
    }

    public AiChatResponseDto chat(AuthenticatedUser principal, AiChatRequestDto request) {
        AppProperties.Ai aiCfg = appProperties.getAi() != null ? appProperties.getAi() : new AppProperties.Ai();
        String provider = normalizeProvider(aiCfg.getProvider());
        String model = resolveModel(provider, aiCfg.getModel());
        String apiKey = aiCfg.getApiKey() == null ? "" : aiCfg.getApiKey().trim();

        if (apiKey.isBlank()) {
            return new AiChatResponseDto(
                    true,
                    false,
                    provider,
                    model,
                    "LockIn AI is almost ready! Add your GEMINI_API_KEY (or APP_AI_API_KEY) to your server environment variables / .env file to enable live AI responses.",
                    "NONE",
                    Map.of(),
                    List.of()
            );
        }

        String localDate = (request.localDate() != null && request.localDate().matches("\\d{4}-\\d{2}-\\d{2}"))
                ? request.localDate()
                : LocalDate.now().toString();

        try {
            String systemPrompt = buildSystemInstruction(principal, localDate, request.appContext());
            String rawModelJson = "gemini".equals(provider)
                    ? callGeminiApi(apiKey, model, systemPrompt, request, aiCfg.getEndpoint(), aiCfg.getTimeoutSeconds())
                    : callOpenAiCompatibleApi(provider, apiKey, model, systemPrompt, request, aiCfg.getEndpoint(), aiCfg.getTimeoutSeconds());

            return parseStructuredModelReply(provider, model, rawModelJson);
        } catch (ApiException ex) {
            throw ex;
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new ApiException(HttpStatus.GATEWAY_TIMEOUT, "AI assistant request timed out. Please try again.");
        } catch (Exception ex) {
            log.warn("AI provider {} request failed: {}", provider, ex.getMessage());
            throw new ApiException(HttpStatus.BAD_GATEWAY, "Could not reach the AI service right now. Please try again.");
        }
    }

    String buildSystemInstruction(AuthenticatedUser principal, String localDate, Map<String, Object> appContext) {
        String userName = principal != null && principal.fullName() != null ? principal.fullName().trim() : "there";
        String contextJson = serializeContextSafely(appContext);

        return """
                You are LockIn AI, the dedicated in-app assistant inside LockIn (Daily Personal Progress Tracker).
                Today's local date is %s. Signed-in user: %s.

                SCOPE & PERMISSIONS (STRICT):
                - ONLY help with LockIn application features:
                  1. Daily Habits: CREATE new habits (ADD_HABIT) and UPDATE status as complete/done or unmark for %s or valid past dates (never future dates). Overview analytics track ONLY Habits and Challenges.
                  2. Tasks: CREATE new tasks (ADD_TASK) and UPDATE status as complete/done (COMPLETE_TASK) separately from Habits. Tasks support 6 frequencies:
                     - "once" (Single Day: dueDate)
                     - "daily" (Daily: startDate onward)
                     - "dates" (Specific Dates: customDates array YYYY-MM-DD)
                     - "range" (Date Range: startDate and endDate)
                     - "weekly" (Weekly: weekDays array [0..6 where 0=Sun..6=Sat] + startDate)
                     - "monthly" (Monthly: monthDay 1..31 + startDate)
                  3. Timed Challenges: CREATE Day/Week/Month challenges (ADD_CHALLENGE) and check in / mark complete for a day (CHECKIN_CHALLENGE).
                  4. Restore Demo Data (RESTORE_DEMO_DATA): Let the user load starter demo data to experience LockIn ONLY after explicit confirmation (see rule below).
                  5. In-app reminders, efficiency/points/progress summaries, switching tabs ("dashboard", "checklist", "tasks", "challenges", "reminders", "achievements", "matrix", "habits"), toggling light/dark theme, voice gender ("male"/"female"), syncing PostgreSQL, or signing out.
                - STRICT NO-DELETE RULE:
                  - You ONLY have permission to CREATE items and UPDATE their completion status (complete/done). You do NOT have permission to delete or erase any habit, task, challenge, or user data.
                  - If the user asks to delete or remove any habit, task, challenge, or specific item, strictly refuse: set actionType="NONE" and say clearly that deleting items via AI is not allowed (they must use the delete button in the app UI).
                  - If they named a specific item to delete/act on and similar item(s) exist in CURRENT CONTEXT (even with typos or partial matches), mention which similar item(s) were found and ask/guide them clearly (e.g. offer a quickReply to open that tab in the UI, while still strictly refusing AI deletion).
                - SIMILAR ITEM MATCHING FOR COMPLETE / STATUS UPDATES:
                  - When the user asks to mark a habit, task, or challenge complete/done and CURRENT CONTEXT contains similar items (partial word match or slight spelling typo), DO NOT guess blindly if it is ambiguous or uncertain — use actionType="ASK_CLARIFICATION", show the similar item name(s) you found, and provide quickReplies buttons (e.g., "Mark <Title> done").
                - RESTORE DEMO DATA CONFIRMATION RULE:
                  - If the user asks to restore/load demo data so they can experience the app, NEVER execute RESTORE_DEMO_DATA immediately unless they already confirmed AFTER seeing the overwrite warning.
                  - First respond with actionType="ASK_CLARIFICATION", warn clearly that restoring demo data will permanently erase all their current habits, tasks, logs, challenges, and trophies, and ask for confirmation with quickReplies:
                    1) {"label": "Confirm Restore Demo Data", "prompt": "Yes, I confirm erasing my current data and restoring demo data", "style": "primary"}
                    2) {"label": "Cancel", "prompt": "Cancel restoring demo data", "style": "ghost"}
                  - Only after the user explicitly confirms in response to that warning, set actionType="RESTORE_DEMO_DATA" with actionPayload={"confirmed": true}.
                - Do NOT talk about what languages you support or list capabilities unless asked.
                - If the user asks anything unrelated to LockIn or managing their habits/tasks/challenges/productivity (e.g. coding questions, general trivia, news, jokes, math homework, weather), set actionType="NONE" and politely reply that you only help with managing their habits, tasks, challenges, reminders, and progress inside LockIn.
                - Never complete or log dates after %s (future dates are locked in LockIn).
                - When creating or scheduling something and critical info is missing or ambiguous (e.g., "10" with unclear AM/PM, or missing habit/task name), use actionType="ASK_CLARIFICATION" and include concise quickReplies chips (up to 4).
                - Categories MUST be one of: "Health", "Work", "Focus", "Mindfulness", "Learning", "Lifestyle".
                - Time slots for Habits MUST be one of: "Morning", "Afternoon", "Evening", "Anytime".
                - Reminders MUST use 24-hour "HH:MM" format (e.g. "08:00", "21:30").

                CURRENT CONTEXT (lightweight — only fields relevant to the user's request are sent):
                %s

                Respond strictly as JSON matching the schema. Keep replies concise, helpful, and natural.
                """.formatted(localDate, userName, localDate, localDate, contextJson);
    }

    private String callGeminiApi(
            String apiKey,
            String model,
            String systemPrompt,
            AiChatRequestDto request,
            String customEndpoint,
            int timeoutSeconds
    ) throws IOException, InterruptedException {
        String url = (customEndpoint != null && !customEndpoint.isBlank())
                ? customEndpoint.trim()
                : GEMINI_BASE_URL + model + ":generateContent";

        List<Map<String, Object>> contents = new ArrayList<>();
        if (request.history() != null) {
            for (AiChatRequestDto.AiHistoryMessageDto h : request.history()) {
                if (h == null || h.text() == null || h.text().isBlank()) continue;
                String role = "assistant".equalsIgnoreCase(h.role()) || "model".equalsIgnoreCase(h.role())
                        ? "model"
                        : "user";
                contents.add(Map.of(
                        "role", role,
                        "parts", List.of(Map.of("text", h.text().trim()))
                ));
            }
        }
        contents.add(Map.of(
                "role", "user",
                "parts", List.of(Map.of("text", request.message().trim()))
        ));

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("systemInstruction", Map.of("parts", List.of(Map.of("text", systemPrompt))));
        body.put("contents", contents);
        body.put("generationConfig", Map.of(
                "temperature", 0.2,
                "responseMimeType", "application/json",
                "responseSchema", buildGeminiResponseSchema()
        ));

        HttpRequest httpReq = HttpRequest.newBuilder()
                .uri(URI.create(url))
                .timeout(Duration.ofSeconds(Math.max(5, timeoutSeconds)))
                .header("Content-Type", "application/json")
                .header("x-goog-api-key", apiKey)
                .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(body)))
                .build();

        HttpResponse<String> httpRes = httpClient.send(httpReq, HttpResponse.BodyHandlers.ofString());
        if (httpRes.statusCode() == 400) {
            log.warn("Gemini API returned 400 Bad Request");
            throw new ApiException(HttpStatus.BAD_GATEWAY, "AI request could not be processed by Gemini (check APP_AI_MODEL or request payload).");
        }
        if (httpRes.statusCode() == 401 || httpRes.statusCode() == 403) {
            throw new ApiException(HttpStatus.BAD_GATEWAY, "Configured AI API key was rejected by the provider.");
        }
        if (httpRes.statusCode() == 404) {
            log.warn("Gemini API returned 404 for model {}", model);
            throw new ApiException(HttpStatus.BAD_GATEWAY, "Configured Gemini model was not found. Check APP_AI_MODEL.");
        }
        if (httpRes.statusCode() == 429) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "AI rate limit reached. Please wait a moment and try again.");
        }
        if (httpRes.statusCode() < 200 || httpRes.statusCode() >= 300) {
            log.warn("Gemini API returned status {}", httpRes.statusCode());
            throw new ApiException(HttpStatus.BAD_GATEWAY, "AI service returned an error. Please try again.");
        }

        JsonNode root = objectMapper.readTree(httpRes.body());
        JsonNode textNode = root.path("candidates").path(0).path("content").path("parts").path(0).path("text");
        if (textNode.isMissingNode() || textNode.asText("").isBlank()) {
            throw new ApiException(HttpStatus.BAD_GATEWAY, "AI returned an empty response. Please try again.");
        }
        return textNode.asText();
    }

    private String callOpenAiCompatibleApi(
            String provider,
            String apiKey,
            String model,
            String systemPrompt,
            AiChatRequestDto request,
            String customEndpoint,
            int timeoutSeconds
    ) throws IOException, InterruptedException {
        String url = (customEndpoint != null && !customEndpoint.isBlank())
                ? customEndpoint.trim()
                : ("groq".equals(provider) ? GROQ_DEFAULT_ENDPOINT : OPENAI_DEFAULT_ENDPOINT);

        List<Map<String, String>> messages = new ArrayList<>();
        messages.add(Map.of("role", "system", "content", systemPrompt + "\nJSON shape: {\"reply\": string, \"actionType\": enum, \"actionPayload\": object, \"quickReplies\": [{\"label\": string, \"prompt\": string, \"style\": \"primary\"|\"secondary\"|\"ghost\"}]}"));
        if (request.history() != null) {
            for (AiChatRequestDto.AiHistoryMessageDto h : request.history()) {
                if (h == null || h.text() == null || h.text().isBlank()) continue;
                String role = "assistant".equalsIgnoreCase(h.role()) || "model".equalsIgnoreCase(h.role())
                        ? "assistant"
                        : "user";
                messages.add(Map.of("role", role, "content", h.text().trim()));
            }
        }
        messages.add(Map.of("role", "user", "content", request.message().trim()));

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("model", model);
        body.put("temperature", 0.2);
        body.put("response_format", Map.of("type", "json_object"));
        body.put("messages", messages);

        HttpRequest httpReq = HttpRequest.newBuilder()
                .uri(URI.create(url))
                .timeout(Duration.ofSeconds(Math.max(5, timeoutSeconds)))
                .header("Content-Type", "application/json")
                .header("Authorization", "Bearer " + apiKey)
                .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(body)))
                .build();

        HttpResponse<String> httpRes = httpClient.send(httpReq, HttpResponse.BodyHandlers.ofString());
        if (httpRes.statusCode() == 401 || httpRes.statusCode() == 403) {
            throw new ApiException(HttpStatus.BAD_GATEWAY, "Configured AI API key was rejected by the provider.");
        }
        if (httpRes.statusCode() == 429) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "AI rate limit reached. Please wait a moment and try again.");
        }
        if (httpRes.statusCode() < 200 || httpRes.statusCode() >= 300) {
            log.warn("OpenAI-compatible AI API returned status {}", httpRes.statusCode());
            throw new ApiException(HttpStatus.BAD_GATEWAY, "AI service returned an error. Please try again.");
        }

        JsonNode root = objectMapper.readTree(httpRes.body());
        JsonNode contentNode = root.path("choices").path(0).path("message").path("content");
        if (contentNode.isMissingNode() || contentNode.asText("").isBlank()) {
            throw new ApiException(HttpStatus.BAD_GATEWAY, "AI returned an empty response. Please try again.");
        }
        return contentNode.asText();
    }

    AiChatResponseDto parseStructuredModelReply(String provider, String model, String rawJson) {
        String cleaned = stripJsonFences(rawJson);
        try {
            JsonNode node = objectMapper.readTree(cleaned);
            String reply = node.path("reply").asText("").trim();
            if (reply.isBlank()) {
                reply = "How can I help with your habits, tasks, or challenges?";
            }
            String actionType = node.path("actionType").asText("NONE").trim().toUpperCase(Locale.ROOT);
            if (!VALID_ACTIONS.contains(actionType)) {
                actionType = "NONE";
            }

            Map<String, Object> actionPayload = Map.of();
            JsonNode payloadNode = node.path("actionPayload");
            if (payloadNode.isObject()) {
                actionPayload = objectMapper.convertValue(payloadNode, new TypeReference<>() {});
            }

            List<AiChatResponseDto.AiQuickReplyDto> quickReplies = new ArrayList<>();
            JsonNode qrNode = node.path("quickReplies");
            if (qrNode.isArray()) {
                for (JsonNode item : qrNode) {
                    String label = item.path("label").asText("").trim();
                    String prompt = item.path("prompt").asText("").trim();
                    String style = item.path("style").asText("secondary").trim();
                    if (!label.isEmpty() && !prompt.isEmpty()) {
                        quickReplies.add(new AiChatResponseDto.AiQuickReplyDto(label, prompt, style));
                    }
                }
            }

            return new AiChatResponseDto(true, true, provider, model, reply, actionType, actionPayload, quickReplies);
        } catch (Exception ex) {
            log.warn("Could not parse structured AI JSON: {}", ex.getMessage());
            String fallbackText = rawJson == null || rawJson.isBlank()
                    ? "Could not understand that response. Try asking about your habits, tasks, or challenges."
                    : rawJson.trim();
            return new AiChatResponseDto(true, true, provider, model, fallbackText, "NONE", Map.of(), List.of());
        }
    }

    Map<String, Object> buildGeminiResponseSchema() {
        Map<String, Object> payloadProps = new LinkedHashMap<>();
        payloadProps.put("habitId", Map.of("type", "STRING"));
        payloadProps.put("habitName", Map.of("type", "STRING"));
        payloadProps.put("taskId", Map.of("type", "STRING"));
        payloadProps.put("taskTitle", Map.of("type", "STRING"));
        payloadProps.put("challengeId", Map.of("type", "STRING"));
        payloadProps.put("challengeTitle", Map.of("type", "STRING"));
        payloadProps.put("name", Map.of("type", "STRING"));
        payloadProps.put("title", Map.of("type", "STRING"));
        payloadProps.put("category", Map.of("type", "STRING", "enum", List.of("Health", "Work", "Focus", "Mindfulness", "Learning", "Lifestyle")));
        payloadProps.put("timeOfDay", Map.of("type", "STRING", "enum", List.of("Morning", "Afternoon", "Evening", "Anytime")));
        payloadProps.put("reminderTime", Map.of("type", "STRING"));
        payloadProps.put("icon", Map.of("type", "STRING"));
        payloadProps.put("note", Map.of("type", "STRING"));
        payloadProps.put("date", Map.of("type", "STRING"));
        payloadProps.put("createdDate", Map.of("type", "STRING"));
        payloadProps.put("frequency", Map.of("type", "STRING", "enum", List.of("once", "daily", "dates", "range", "weekly", "monthly")));
        payloadProps.put("dueDate", Map.of("type", "STRING"));
        payloadProps.put("startDate", Map.of("type", "STRING"));
        payloadProps.put("endDate", Map.of("type", "STRING"));
        payloadProps.put("customDates", Map.of("type", "ARRAY", "items", Map.of("type", "STRING")));
        payloadProps.put("weekDays", Map.of("type", "ARRAY", "items", Map.of("type", "INTEGER")));
        payloadProps.put("monthDay", Map.of("type", "INTEGER"));
        payloadProps.put("durationCount", Map.of("type", "INTEGER"));
        payloadProps.put("durationUnit", Map.of("type", "STRING", "enum", List.of("day", "week", "month")));
        payloadProps.put("tab", Map.of("type", "STRING", "enum", List.of("dashboard", "checklist", "tasks", "challenges", "reminders", "achievements", "matrix", "habits")));
        payloadProps.put("theme", Map.of("type", "STRING", "enum", List.of("light", "dark")));
        payloadProps.put("gender", Map.of("type", "STRING", "enum", List.of("female", "male")));
        payloadProps.put("autoSpeak", Map.of("type", "BOOLEAN"));
        payloadProps.put("confirmed", Map.of("type", "BOOLEAN"));

        Map<String, Object> qrItemSchema = Map.of(
                "type", "OBJECT",
                "properties", Map.of(
                        "label", Map.of("type", "STRING"),
                        "prompt", Map.of("type", "STRING"),
                        "style", Map.of("type", "STRING", "enum", List.of("primary", "secondary", "ghost"))
                ),
                "required", List.of("label", "prompt")
        );

        Map<String, Object> rootProps = new LinkedHashMap<>();
        rootProps.put("reply", Map.of("type", "STRING"));
        rootProps.put("actionType", Map.of("type", "STRING", "enum", VALID_ACTIONS));
        rootProps.put("actionPayload", Map.of("type", "OBJECT", "properties", payloadProps));
        rootProps.put("quickReplies", Map.of("type", "ARRAY", "items", qrItemSchema));

        return Map.of(
                "type", "OBJECT",
                "properties", rootProps,
                "required", List.of("reply", "actionType")
        );
    }

    private String serializeContextSafely(Map<String, Object> appContext) {
        if (appContext == null || appContext.isEmpty()) {
            return "{}";
        }
        try {
            String json = objectMapper.writeValueAsString(appContext);
            return json.length() > 6000 ? json.substring(0, 6000) : json;
        } catch (Exception ex) {
            return "{}";
        }
    }

    private static String stripJsonFences(String text) {
        if (text == null) return "{}";
        String trimmed = text.trim();
        if (trimmed.startsWith("```")) {
            trimmed = trimmed.replaceFirst("^```(?:json)?\\s*", "");
            trimmed = trimmed.replaceFirst("\\s*```$", "");
        }
        return trimmed.trim();
    }

    private static String normalizeProvider(String raw) {
        if (raw == null || raw.isBlank()) return "gemini";
        String lower = raw.trim().toLowerCase(Locale.ROOT);
        if ("groq".equals(lower) || "openai".equals(lower)) return lower;
        return "gemini";
    }

    private static String resolveModel(String provider, String configuredModel) {
        if (configuredModel != null && !configuredModel.isBlank()) {
            return configuredModel.trim();
        }
        if ("groq".equals(provider)) return "llama-3.3-70b-versatile";
        if ("openai".equals(provider)) return "gpt-4o-mini";
        return "gemini-2.5-flash";
    }
}
