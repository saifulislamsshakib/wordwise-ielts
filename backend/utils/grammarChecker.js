import nlp from "compromise";

const DETERMINERS = new Set([
  "a",
  "an",
  "the",
  "my",
  "your",
  "his",
  "her",
  "its",
  "our",
  "their",
  "this",
  "that",
  "these",
  "those",
  "some",
  "any",
  "every",
  "each",
  "no",
]);

const BE_VERBS = new Set(["is", "am", "are", "was", "were", "be", "been", "being"]);

const NEGATED_BE_CONTRACTIONS = new Set(["isn't", "aren't", "wasn't", "weren't"]);

const AUX_MODALS = new Set([
  "can",
  "could",
  "will",
  "would",
  "shall",
  "should",
  "may",
  "might",
  "must",
  "do",
  "does",
  "did",
  "has",
  "have",
  "had",
]);

const NEGATED_AUX_CONTRACTIONS = new Set([
  "can't",
  "cannot",
  "couldn't",
  "won't",
  "wouldn't",
  "shan't",
  "shouldn't",
  "mightn't",
  "mustn't",
  "don't",
  "doesn't",
  "didn't",
  "hasn't",
  "haven't",
  "hadn't",
]);

const TRAILING_CONNECTORS = new Set([
  "to",
  "for",
  "with",
  "without",
  "in",
  "on",
  "at",
  "by",
  "from",
  "of",
  "about",
  "into",
  "onto",
  "than",
  "because",
  "although",
  "though",
  "since",
  "while",
  "unless",
  "if",
  "when",
  "and",
  "or",
  "but",
  "so",
  "that",
  "which",
  "who",
]);

const TRAILING_INTENSIFIERS = new Set([
  "very",
  "really",
  "quite",
  "extremely",
  "too",
  "pretty",
]);

const SUBORDINATORS = new Set([
  "because",
  "although",
  "though",
  "since",
  "while",
  "unless",
  "if",
  "when",
]);

export const sentenceUsesTargetWord = (sentence, targetWord) => {
  const normalizedSentence = sentence.toLowerCase();
  const normalizedWord = targetWord.trim().toLowerCase();
  if (!normalizedWord) return false;

  if (normalizedWord.includes(" ")) {
    return normalizedSentence.includes(normalizedWord);
  }

  const escaped = normalizedWord.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const stem =
    normalizedWord.length > 4 && normalizedWord.endsWith("e")
      ? normalizedWord.slice(0, -1)
      : normalizedWord;
  const escapedStem = stem.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const exactRegex = new RegExp(`\\b${escaped}(?:s|es|ed|d|ing|ly|'s)?\\b`, "i");
  const stemRegex = new RegExp(`\\b${escapedStem}(?:ing|ed|es|s)\\b`, "i");

  return exactRegex.test(normalizedSentence) || stemRegex.test(normalizedSentence);
};

const capitalizeFirst = (text) => {
  if (!text) return text;
  return text.charAt(0).toUpperCase() + text.slice(1);
};

const ensureEndingPunctuation = (text) => {
  const trimmed = text.trim();
  if (!trimmed) return trimmed;
  return /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`;
};

const applyLanguageToolReplacements = (text, matches) => {
  if (!Array.isArray(matches) || matches.length === 0) return text;

  const sorted = [...matches]
    .filter(
      (m) =>
        typeof m.offset === "number" &&
        typeof m.length === "number" &&
        Array.isArray(m.replacements) &&
        m.replacements[0]?.value,
    )
    .sort((a, b) => b.offset - a.offset);

  let updated = text;
  let lastAppliedStart = Infinity;

  for (const match of sorted) {
    const start = match.offset;
    const end = match.offset + match.length;
    if (end > lastAppliedStart) continue;
    updated =
      updated.slice(0, start) + match.replacements[0].value + updated.slice(end);
    lastAppliedStart = start;
  }

  return updated;
};

const cleanWordsOnly = (text) =>
  text
    .replace(/[.!?,;:]+$/g, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

const analyzeStructure = (sentence) => {
  const issues = [];
  const completionSuggestions = [];
  const trimmed = sentence.trim();
  const rawTokens = cleanWordsOnly(trimmed);
  const lowerTokens = rawTokens.map((t) => t.toLowerCase());
  const doc = nlp(trimmed);
  const terms = doc.terms().json();
  const verbs = doc.verbs().out("array");

  const baseStem = capitalizeFirst(trimmed.replace(/[.!?,;:]+$/g, "").trim());

  if (rawTokens.length < 3) {
    issues.push({
      type: "structure",
      message:
        "This sentence is too short. Write a full sentence (Subject + Verb + Object/Idea).",
    });
  }

  if (rawTokens.length >= 2 && verbs.length === 0) {
    issues.push({
      type: "missing_verb",
      message:
        "Your sentence is missing a main verb (for example: is, are, have, eat, make, like).",
    });

    // Smart fix for common ESL pattern: "<Noun> (very/really/quite)? <Adjective>" e.g. "rice very good"
    const lastTermTags = terms[terms.length - 1]?.terms?.[0]?.tags || [];
    const firstTermTags = terms[0]?.terms?.[0]?.tags || [];
    const isPluralSubject = firstTermTags.includes("Plural");
    const beVerb = isPluralSubject ? "are" : "is";

    if (lastTermTags.includes("Adjective") && rawTokens.length >= 2) {
      const subject = capitalizeFirst(rawTokens[0]);
      const rest = rawTokens.slice(1).join(" ");
      completionSuggestions.push(`${subject} ${beVerb} ${rest}.`);
    } else if (rawTokens.length >= 3) {
      // e.g., "My favorite food rice" -> "My favorite food is rice."
      const prefix = capitalizeFirst(rawTokens.slice(0, -1).join(" "));
      const last = rawTokens[rawTokens.length - 1];
      completionSuggestions.push(`${prefix} is ${last}.`);
    }
  }

  const lastWord = lowerTokens[lowerTokens.length - 1] || "";
  const secondLastWord = lowerTokens[lowerTokens.length - 2] || "";

  // Check dangling "is not", "are not", "isn't", "is", etc.
  if (
    (BE_VERBS.has(secondLastWord) && lastWord === "not") ||
    NEGATED_BE_CONTRACTIONS.has(lastWord) ||
    BE_VERBS.has(lastWord)
  ) {
    const endingLabel =
      lastWord === "not" ? `${secondLastWord} not` : lastWord;
    issues.push({
      type: "incomplete_predicate",
      message: `Your sentence is incomplete after "${endingLabel}". Add a description, noun, or action to finish the thought.`,
    });
    completionSuggestions.push(
      `${baseStem} ready yet.`,
      `${baseStem} a good idea right now.`,
    );
  } else if (
    (AUX_MODALS.has(secondLastWord) && lastWord === "not") ||
    NEGATED_AUX_CONTRACTIONS.has(lastWord) ||
    AUX_MODALS.has(lastWord)
  ) {
    const endingLabel =
      lastWord === "not" ? `${secondLastWord} not` : lastWord;
    issues.push({
      type: "incomplete_verb",
      message: `Your sentence is incomplete after "${endingLabel}". Add a main verb after it to complete the sentence.`,
    });
    completionSuggestions.push(`${baseStem} work well for me.`);
  } else if (DETERMINERS.has(lastWord)) {
    issues.push({
      type: "incomplete_noun_phrase",
      message: `Your sentence ends with "${lastWord}", which needs a noun after it.`,
    });
    completionSuggestions.push(`${baseStem} example.`);
  } else if (
    DETERMINERS.has(secondLastWord) &&
    (terms[terms.length - 1]?.terms?.[0]?.tags || []).includes("Adjective")
  ) {
    issues.push({
      type: "incomplete_noun_phrase",
      message: `After "${secondLastWord} ${lastWord}", add a noun (for example: "${secondLastWord} ${lastWord} thing/idea/choice").`,
    });
    completionSuggestions.push(`${baseStem} choice.`);
  } else if (TRAILING_CONNECTORS.has(lastWord)) {
    issues.push({
      type: "incomplete_connector",
      message: `Your sentence feels unfinished after "${lastWord}". Complete what comes after "${lastWord}".`,
    });
  } else if (TRAILING_INTENSIFIERS.has(lastWord)) {
    issues.push({
      type: "incomplete_modifier",
      message: `Add an adjective or adverb after "${lastWord}" (for example: "useful", "important", or "helpful").`,
    });
    completionSuggestions.push(`${baseStem} useful in daily life.`);
  }

  // Subordinate clause fragment: starts with "because/although/if/when..." without a second clause
  const firstWord = lowerTokens[0] || "";
  if (
    SUBORDINATORS.has(firstWord) &&
    !trimmed.includes(",") &&
    verbs.length <= 1
  ) {
    issues.push({
      type: "fragment",
      message: `Sentences starting with "${rawTokens[0]}" need a main clause after a comma (for example: "${rawTokens[0]} ..., I ...").`,
    });
  }

  // Basic punctuation & capitalization checks
  if (/^[a-z]/.test(trimmed)) {
    issues.push({
      type: "capitalization",
      message: "Start the sentence with a capital letter.",
    });
  }
  if (!/[.!?]$/.test(trimmed)) {
    issues.push({
      type: "punctuation",
      message: "End the sentence with a period (.), question mark (?), or exclamation mark (!).",
    });
  }

  return {
    issues,
    completionSuggestions,
    hasStructuralBlockingIssue: issues.some(
      (i) => i.type !== "capitalization" && i.type !== "punctuation",
    ),
  };
};

const callLanguageTool = async (text) => {
  try {
    const body = new URLSearchParams({
      text,
      language: "en-US",
    });

    const response = await fetch("https://api.languagetool.org/v2/check", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body,
      signal: AbortSignal.timeout(4500),
    });

    if (!response.ok) {
      return [];
    }

    const data = await response.json();
    return Array.isArray(data?.matches) ? data.matches : [];
  } catch {
    return [];
  }
};

export const evaluateUserSentence = async ({
  sentence,
  word,
  exampleSuggestions = [],
}) => {
  const trimmed = sentence.trim();
  const usesWord = sentenceUsesTargetWord(trimmed, word);

  const structural = analyzeStructure(trimmed);
  const ltMatches = await callLanguageTool(trimmed);

  const combinedIssues = [];
  const seenMsg = new Set();

  const pushIssue = (type, message) => {
    const key = message.toLowerCase();
    if (seenMsg.has(key)) return;
    seenMsg.add(key);
    combinedIssues.push({ type, message });
  };

  if (!usesWord) {
    pushIssue(
      "missing_word",
      `Include the target word "${word}" in your sentence.`,
    );
  }

  for (const issue of structural.issues) {
    pushIssue(issue.type, issue.message);
  }

  for (const match of ltMatches) {
    const ruleId = match?.rule?.id || "";
    // Avoid duplicating our own capitalization message
    if (ruleId === "UPPERCASE_SENTENCE_START") continue;

    const replList = (match.replacements || [])
      .slice(0, 2)
      .map((r) => r.value)
      .filter(Boolean);

    const replHint =
      replList.length > 0 ? ` (Try: ${replList.map((r) => `"${r}"`).join(" or ")})` : "";

    pushIssue(
      "grammar",
      `${match.message}${replHint}`,
    );
  }

  // Build corrected / suggested sentences
  const suggestions = [];
  const seenSuggestions = new Set();
  const addSuggestion = (text) => {
    if (!text || typeof text !== "string") return;
    const normalized = ensureEndingPunctuation(capitalizeFirst(text.trim()));
    const key = normalized.toLowerCase();
    if (!normalized || seenSuggestions.has(key)) return;
    seenSuggestions.add(key);
    suggestions.push(normalized);
  };

  // 1. If structural blocking issue is absent, LanguageTool replacement produces an exact corrected sentence
  const ltCorrected = ensureEndingPunctuation(
    capitalizeFirst(applyLanguageToolReplacements(trimmed, ltMatches)),
  );

  if (!structural.hasStructuralBlockingIssue && usesWord) {
    if (ltCorrected.toLowerCase() !== trimmed.toLowerCase()) {
      addSuggestion(ltCorrected);
    }
  } else {
    // 2. For incomplete fragments like "rice is not", offer natural completions of their own sentence first
    for (const completion of structural.completionSuggestions) {
      if (sentenceUsesTargetWord(completion, word)) {
        addSuggestion(completion);
      }
    }
  }

  // 3. Fill up to 3 suggestions with natural speaking examples using the target word
  for (const ex of exampleSuggestions) {
    if (suggestions.length >= 3) break;
    addSuggestion(ex);
  }

  const isValid = combinedIssues.length === 0;

  return {
    isValid,
    usesWord,
    issues: combinedIssues,
    suggestions: isValid ? [] : suggestions.slice(0, 3),
  };
};
