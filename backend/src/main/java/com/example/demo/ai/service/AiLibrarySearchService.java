package com.example.demo.ai.service;

import static com.example.demo.ai.service.AiAttachmentResourceService.normalizeText;

import com.example.demo.ai.dto.ChatResponse.MatchedResource;
import com.example.demo.resource_hub.ResourceDocument;
import com.example.demo.resource_hub.ResourceHubService;
import com.example.demo.subject.Subject;
import com.example.demo.subject.SubjectRepository;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.Set;
import java.util.regex.Pattern;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

/** Read-only retrieval from the shared academic resource catalog. */
@Service
public class AiLibrarySearchService {
    private static final Pattern TOKENS = Pattern.compile("[^\\p{L}\\p{N}]+");
    private static final Pattern LECTURER_LIBRARY = Pattern.compile(
            "\\b(?:kho(?: tai lieu)? (?:cua )?giang vien|tai lieu (?:cua |do )giang vien|lecturer(?:s)?(?:'s)? (?:library|documents|resources))\\b");
    private static final Pattern LIBRARY = Pattern.compile(
            "\\b(?:kho(?: tai lieu| hoc lieu)|resource hub|library|(?:tim|goi y|liet ke|search|find)\\b.{0,40}\\b(?:tai lieu|hoc lieu|documents|resources))\\b");
    private static final Pattern FOLLOW_UP = Pattern.compile(
            "^(?:(?:giai thich|noi|cho|viet|tom tat)\\b.{0,14}\\b(?:tiep|them)|chi tiet hon|tai lieu (?:do|nay)|what about|tell me more)\\b");
    private static final Set<String> STOP = Set.of(
            "saf", "toi", "minh", "ban", "hay", "giup", "voi", "cho", "nhung", "cac", "mot", "cua", "mon", "hoc",
            "tim", "kho", "tai", "lieu", "trong", "tren", "giang", "vien", "nao", "noi", "dung", "giai", "thich",
            "tom", "tat", "ve", "dua", "theo", "nhat", "moi", "find", "search", "the", "and", "for", "from",
            "class", "course", "documents", "library", "resource", "resources", "lecturer", "lecturers", "with", "what");

    private final ResourceHubService resources;
    private final SubjectRepository subjects;
    private final AiAttachmentResourceService attachments;

    public AiLibrarySearchService(ResourceHubService resources, SubjectRepository subjects, AiAttachmentResourceService attachments) {
        this.resources = resources;
        this.subjects = subjects;
        this.attachments = attachments;
    }

    public record Source(MatchedResource document, String excerpt) {}
    public record Result(boolean libraryRequested, boolean lecturerOnly, List<Source> sources) {}
    private record Ranked(ResourceDocument document, int score) {}

    public Result search(String question, List<String> history) {
        String normalizedQuestion = words(question);
        String searchQuestion = question;
        if (question.length() <= 120 && FOLLOW_UP.matcher(normalizedQuestion).find()) {
            for (String turn : history.reversed()) {
                if (turn.startsWith("Người dùng:")) {
                    searchQuestion = turn.substring("Người dùng:".length()) + " " + question;
                    break;
                }
            }
        }
        String normalized = normalizeText(searchQuestion);
        boolean lecturerOnly = LECTURER_LIBRARY.matcher(normalized).find();
        boolean requested = lecturerOnly || LIBRARY.matcher(normalized).find();
        String query = words(searchQuestion);
        boolean architecture = mentionsArchitecture(query);
        Set<String> keywords = terms(query);
        if (keywords.isEmpty()) {
            List<Source> latest = requested ? resources.findAiCandidates(List.of(), Set.of(), lecturerOnly).stream()
                    .limit(4).map(document -> source(document, "")).toList() : List.of();
            return new Result(requested, lecturerOnly, latest);
        }

        Set<String> codes = new LinkedHashSet<>();
        for (Subject subject : subjects.findAll()) {
            String code = words(subject.code);
            String title = words(subject.title);
            if (containsPhrase(query, code) || containsPhrase(query, title) || architecture && mentionsArchitecture(title)) {
                codes.add(subject.code);
                if (codes.size() == 12) break;
            }
        }

        Set<String> databaseTerms = new LinkedHashSet<>(keywords);
        databaseTerms.addAll(terms(searchQuestion.toLowerCase(Locale.ROOT)));
        if (architecture) databaseTerms.addAll(List.of("software architecture", "kiến trúc phần mềm"));
        var candidates = resources.findAiCandidates(databaseTerms.stream().limit(26).toList(), codes, lecturerOnly);
        var ranked = candidates.stream()
                .map(document -> new Ranked(document, score(document, keywords, codes, architecture)))
                .filter(match -> match.score() > 0)
                .sorted(Comparator.comparingInt(Ranked::score).reversed()
                        .thenComparing(match -> match.document().id, Comparator.reverseOrder()))
                .limit(4)
                .toList();

        var matches = new ArrayList<Source>();
        int filesRead = 0;
        for (Ranked match : ranked) {
            ResourceDocument document = match.document();
            String excerpt = "";
            if (filesRead < 2 && attachments.canReadLibraryFile(document.fileName)) {
                filesRead++;
                excerpt = readExcerpt(document.id, keywords);
            }
            matches.add(source(document, excerpt));
        }
        return new Result(requested, lecturerOnly, List.copyOf(matches));
    }

    private static Source source(ResourceDocument document, String excerpt) {
        return new Source(new MatchedResource(document.id, document.title, document.subjectCode,
                document.category, document.fileName, document.teacher, true), excerpt);
    }

    private String readExcerpt(Long id, Set<String> keywords) {
        try {
            var file = resources.fileForAi(id);
            String text = attachments.extractLibraryText(file);
            String best = "";
            long mostMatches = -1;
            for (int start = 0; start < text.length(); start += 1600) {
                String part = text.substring(start, Math.min(text.length(), start + 1900)).strip();
                String normalized = words(part);
                long matches = keywords.stream().filter(word -> containsPhrase(normalized, word)).count();
                if (matches > mostMatches && !part.isBlank()) {
                    best = part;
                    mostMatches = matches;
                }
            }
            return best;
        } catch (ResponseStatusException unavailableFile) {
            return "";
        }
    }

    private static int score(ResourceDocument document, Set<String> keywords, Set<String> codes, boolean architecture) {
        String headline = words(Objects.toString(document.title, "") + " " + Objects.toString(document.fileName, ""));
        String metadata = words(Objects.toString(document.tags, "") + " " + Objects.toString(document.description, ""));
        if (codes.contains(document.subjectCode)) return 30 + scoreKeywords(headline, metadata, keywords);
        if (architecture && (mentionsArchitecture(headline) || mentionsArchitecture(metadata))) return 25;
        long strong = keywords.stream().filter(token -> containsPhrase(headline, token)).count();
        long distinct = keywords.stream().filter(token -> containsPhrase(headline, token) || containsPhrase(metadata, token)).count();
        if (distinct < 2 && (strong == 0 || keywords.size() > 1)) return 0;
        return scoreKeywords(headline, metadata, keywords);
    }

    private static int scoreKeywords(String headline, String metadata, Set<String> keywords) {
        return keywords.stream().mapToInt(token -> containsPhrase(headline, token) ? 6 : containsPhrase(metadata, token) ? 2 : 0).sum();
    }

    private static Set<String> terms(String query) {
        Set<String> terms = new LinkedHashSet<>();
        Arrays.stream(TOKENS.split(query)).filter(token -> token.length() >= 2 && token.length() <= 32
                && !STOP.contains(normalizeText(token))).distinct().limit(20).forEach(terms::add);
        return terms;
    }

    private static String words(String value) {
        return TOKENS.matcher(normalizeText(value)).replaceAll(" ").strip();
    }

    private static boolean mentionsArchitecture(String text) {
        return containsPhrase(text, "software architecture") || containsPhrase(text, "kien truc phan mem");
    }

    private static boolean containsPhrase(String text, String phrase) {
        return !phrase.isBlank() && (" " + text + " ").contains(" " + phrase + " ");
    }
}
