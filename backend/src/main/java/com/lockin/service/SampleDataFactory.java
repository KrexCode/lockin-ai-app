package com.lockin.service;

import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.*;

@Component
public class SampleDataFactory {

    private static final DateTimeFormatter ISO_FMT = DateTimeFormatter.ISO_LOCAL_DATE;

    public Map<String, Object> createWorkspacePayload(boolean seedDemoData) {
        Map<String, Object> payload = new LinkedHashMap<>();
        if (!seedDemoData) {
            payload.put("habits", List.of());
            payload.put("logs", Map.of());
            payload.put("challenges", List.of());
            payload.put("tasks", List.of());
            payload.put("reminderSettings", defaultReminderSettings());
            payload.put("uiPrefs", defaultUiPrefs());
            payload.put("schemaVersion", 5);
            return payload;
        }

        LocalDate today = LocalDate.now();
        String sampleCreatedDate = today.minusDays(89).format(ISO_FMT);
        List<Map<String, Object>> habits = List.of(
                habit("h1", "Morning Hydration", "Health", "Morning", "💧", "#0ea5e9", "07:30", "500ml water right after waking up", sampleCreatedDate),
                habit("h2", "30-Min Workout", "Health", "Morning", "🏃", "#10b981", "08:00", "Strength, run, or mobility flow", sampleCreatedDate),
                habit("h3", "Deep Work Sprint", "Focus", "Morning", "🎯", "#6366f1", "10:00", "90 mins focused on #1 priority", sampleCreatedDate),
                habit("h4", "Read 25 Pages", "Learning", "Afternoon", "📚", "#8b5cf6", "17:00", "Non-fiction or skill building", sampleCreatedDate),
                habit("h5", "Mindful Meditation", "Mindfulness", "Evening", "🧘", "#f43f5e", "20:30", "10 minutes breathing practice", sampleCreatedDate),
                habit("h6", "Evening Journal", "Mindfulness", "Evening", "✍️", "#f59e0b", "21:30", "3 wins & tomorrow’s top task", sampleCreatedDate),
                habit("h7", "No Late Screens", "Lifestyle", "Evening", "🌙", "#6366f1", "22:15", "Phone away 45 mins before bed", sampleCreatedDate)
        );

        Map<String, Double> probabilities = Map.of(
                "h1", 0.94,
                "h2", 0.82,
                "h3", 0.85,
                "h4", 0.72,
                "h5", 0.66,
                "h6", 0.58,
                "h7", 0.49
        );

        long seed = 7331L;
        Map<String, List<String>> logs = new LinkedHashMap<>();
        for (int offset = 89; offset >= 0; offset--) {
            String iso = today.minusDays(offset).format(ISO_FMT);
            List<String> done = new ArrayList<>();
            for (Map<String, Object> h : habits) {
                String id = String.valueOf(h.get("id"));
                seed = (seed * 16807L) % 2147483647L;
                double rand = (double) (seed - 1L) / 2147483646.0;
                if (offset == 0) {
                    if ("h1".equals(id) || "h2".equals(id) || "h3".equals(id)) {
                        done.add(id);
                    }
                } else if (rand < Math.min(0.97, probabilities.getOrDefault(id, 0.7) + (offset < 21 ? 0.06 : 0.0))) {
                    done.add(id);
                }
            }
            logs.put(iso, done);
        }

        payload.put("habits", habits);
        payload.put("logs", logs);
        payload.put("challenges", createSampleChallenges(today));
        payload.put("tasks", createSampleTasks(today));
        payload.put("reminderSettings", defaultReminderSettings());
        payload.put("uiPrefs", defaultUiPrefs());
        payload.put("schemaVersion", 5);
        return payload;
    }

    private Map<String, Object> defaultReminderSettings() {
        Map<String, Object> rs = new LinkedHashMap<>();
        rs.put("enabled", true);
        rs.put("dailyCheckInTime", "20:00");
        rs.put("lastFiredMap", new LinkedHashMap<>());
        return rs;
    }

    private Map<String, Object> defaultUiPrefs() {
        Map<String, Object> voicePref = new LinkedHashMap<>();
        voicePref.put("gender", "female");
        voicePref.put("autoSpeak", true);
        voicePref.put("wakePhrase", "hey lockin");

        LocalDate today = LocalDate.now();
        Map<String, Object> defaultDashPref = new LinkedHashMap<>();
        defaultDashPref.put("mode", "preset");
        defaultDashPref.put("days", 14);
        defaultDashPref.put("month", today.format(DateTimeFormatter.ofPattern("yyyy-MM")));
        defaultDashPref.put("start", today.minusDays(13).format(ISO_FMT));
        defaultDashPref.put("end", today.format(ISO_FMT));

        Map<String, Object> uiPrefs = new LinkedHashMap<>();
        uiPrefs.put("theme", "light");
        uiPrefs.put("voicePref", voicePref);
        uiPrefs.put("defaultDashPref", defaultDashPref);
        return uiPrefs;
    }

    private List<Map<String, Object>> createSampleChallenges(LocalDate today) {
        return List.of(
                challenge(
                        "c_active_1", "7-Day Digital Detox", "Lifestyle", "📵",
                        7, "day", 7, today.minusDays(2).format(ISO_FMT),
                        List.of(today.minusDays(2).format(ISO_FMT), today.minusDays(1).format(ISO_FMT)),
                        "active", null, "21:00", "Zero social media scrolling after 9 PM"
                ),
                challenge(
                        "c_active_2", "2-Day Hydration Reset", "Health", "💧",
                        2, "day", 2, today.format(ISO_FMT),
                        List.of(),
                        "active", null, "10:00", "Hit 3L of water each day"
                ),
                challenge(
                        "c_done_1", "5-Day Morning Walk Streak", "Health", "🚶",
                        5, "day", 5, today.minusDays(15).format(ISO_FMT),
                        List.of(
                                today.minusDays(15).format(ISO_FMT),
                                today.minusDays(14).format(ISO_FMT),
                                today.minusDays(13).format(ISO_FMT),
                                today.minusDays(12).format(ISO_FMT),
                                today.minusDays(11).format(ISO_FMT)
                        ),
                        "completed", today.minusDays(11).format(ISO_FMT), "07:00",
                        "Brisk 20-minute sunlight walk before breakfast"
                ),
                challenge(
                        "c_done_2", "1-Week No Added Sugar", "Health", "🥗",
                        1, "week", 7, today.minusDays(28).format(ISO_FMT),
                        List.of(
                                today.minusDays(28).format(ISO_FMT),
                                today.minusDays(27).format(ISO_FMT),
                                today.minusDays(26).format(ISO_FMT),
                                today.minusDays(25).format(ISO_FMT),
                                today.minusDays(24).format(ISO_FMT),
                                today.minusDays(23).format(ISO_FMT),
                                today.minusDays(22).format(ISO_FMT)
                        ),
                        "completed", today.minusDays(22).format(ISO_FMT), "13:00",
                        "Swapped sweets for fresh fruit and herbal tea"
                )
        );
    }

    private List<Map<String, Object>> createSampleTasks(LocalDate today) {
        String todayIso = today.format(ISO_FMT);
        String weekStartIso = today.minusDays(7).format(ISO_FMT);
        int jsWeekday = today.getDayOfWeek().getValue() % 7;
        int dayOfMonth = today.getDayOfMonth();

        Map<String, Object> t1 = new LinkedHashMap<>();
        t1.put("id", "t_sample_1");
        t1.put("title", "Clear Weekly Work Inbox");
        t1.put("category", "Work");
        t1.put("icon", "💼");
        t1.put("color", "#3b82f6");
        t1.put("frequency", "weekly");
        t1.put("dueDate", todayIso);
        t1.put("startDate", weekStartIso);
        t1.put("weekDays", List.of(jsWeekday));
        t1.put("monthDay", dayOfMonth);
        t1.put("completedDates", List.of());
        t1.put("reminderTime", "11:00");
        t1.put("reminderEnabled", true);
        t1.put("note", "Review open tasks & reply to pending threads");
        t1.put("createdDate", weekStartIso);

        Map<String, Object> t2 = new LinkedHashMap<>();
        t2.put("id", "t_sample_2");
        t2.put("title", "Plan Today Top 3 Priorities");
        t2.put("category", "Focus");
        t2.put("icon", "🎯");
        t2.put("color", "#6366f1");
        t2.put("frequency", "once");
        t2.put("dueDate", todayIso);
        t2.put("startDate", todayIso);
        t2.put("weekDays", List.of(jsWeekday));
        t2.put("monthDay", dayOfMonth);
        t2.put("completedDates", List.of());
        t2.put("reminderTime", "09:30");
        t2.put("reminderEnabled", true);
        t2.put("note", "Single-day task for today");
        t2.put("createdDate", todayIso);

        return List.of(t1, t2);
    }

    private Map<String, Object> habit(
            String id, String name, String category, String time,
            String icon, String color, String reminderTime, String note, String createdDate
    ) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", id);
        m.put("name", name);
        m.put("category", category);
        m.put("time", time);
        m.put("icon", icon);
        m.put("color", color);
        m.put("reminderTime", reminderTime);
        m.put("note", note);
        m.put("createdDate", createdDate);
        return m;
    }

    private Map<String, Object> challenge(
            String id, String title, String category, String icon,
            int durationCount, String durationUnit, int totalDays,
            String startDate, List<String> completedDates, String status,
            String completedAt, String reminderTime, String note
    ) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", id);
        m.put("title", title);
        m.put("category", category);
        m.put("icon", icon);
        m.put("durationCount", durationCount);
        m.put("durationUnit", durationUnit);
        m.put("totalDays", totalDays);
        m.put("createdDate", startDate);
        m.put("startDate", startDate);
        m.put("completedDates", completedDates);
        m.put("status", status);
        m.put("completedAt", completedAt);
        m.put("reminderTime", reminderTime);
        m.put("note", note);
        return m;
    }
}
