---
name: last-scholar-quiz-json
description: Generate or convert classroom review notes, documents, or existing quizzes into a valid .json quiz file ready to import into Trivia Night: Last Scholar. Use whenever the user asks to create, format, or convert a quiz JSON for Trivia Night: Last Scholar.
---

# Trivia Night: Last Scholar — Quiz JSON Formatter

When the user provides lesson notes, a reviewer, or an existing quiz and wants a `.json` file for **Trivia Night: Last Scholar**, output a valid JSON file matching this exact schema.

## Exact JSON Schema

```json
{
  "title": "Quiz Title",
  "description": "Short optional description of the review topic.",
  "questions": [
    {
      "id": "q1",
      "prompt": "Clear multiple-choice question text?",
      "options": [
        "Choice A",
        "Choice B",
        "Choice C",
        "Choice D"
      ],
      "correctIndex": 1,
      "timeLimit": 20,
      "explanation": "1-2 sentence explanation of why the correct answer is right."
    }
  ],
  "finalRounds": [
    {
      "prompt": "Tap ALL statements that are TRUE:",
      "statements": [
        { "text": "True statement 1", "isTrue": true },
        { "text": "False statement (lie)", "isTrue": false },
        { "text": "True statement 2", "isTrue": true }
      ]
    }
  ]
}
```

## Field Rules (Strict)

1. **`title`** *(string, required)*: Concise quiz title.
2. **`description`** *(string, optional)*: Brief summary of what the quiz covers.
3. **`questions`** *(array, required, 1+ items — First Round)*:
   - **`id`** *(string, required)*: Unique ID per question (`"q1"`, `"q2"`, ...).
   - **`prompt`** *(string, required)*: Clear question text.
   - **`options`** *(array of exactly 4 non-empty strings, required)*: Choices A, B, C, D. Never fewer or more than 4.
   - **`correctIndex`** *(integer `0`–`3`, required)*: Zero-based index into `options` (`0` = A, `1` = B, `2` = C, `3` = D). **Vary the index across questions** so the correct answer isn't always `0` or `1`.
   - **`timeLimit`** *(number, required)*: Must be `10`, `15`, `20`, or `30` (seconds). Default to `20` for standard review questions, `15` for quick recall, `30` for calculation/reading questions.
   - **`explanation`** *(string, strongly recommended)*: 1–2 concise sentences explaining *why* the correct answer is right, shown to students during the reveal phase.
4. **`finalRounds`** *(array, required, 4+ items — Final Escape Round)*:
   - **`prompt`** *(string, required)*: Instruction prompt (e.g., `"Tap ALL statements that are TRUE:"`).
   - **`statements`** *(array of exactly 3 objects, required)*: Each item has `"text"` *(string)* and `"isTrue"` *(boolean)*. Format as **2 Truths & 1 Lie** (or mix true/false) based on the same lesson topic.

## Output Instructions

- Always generate **both** First Round (`questions`) **and** Final Escape (`finalRounds`) in every JSON file.
- Output **valid JSON only** (no trailing commas, no comments).
- If saving to a file for the user, use a `.json` extension (e.g., `science-review.json`).
- Verify every question has `options.length === 4`, `0 <= correctIndex <= 3`, and every `finalRounds` entry has `statements.length === 3` before finishing.
