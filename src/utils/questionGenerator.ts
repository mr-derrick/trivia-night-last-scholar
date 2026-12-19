import { Question } from '../types';

export function parseOfflineQaText(text: string): Question[] {
  const blocks = text
    .trim()
    .split(/\n\s*\n+/)
    .map((b) => b.trim())
    .filter(Boolean);

  const questions: Question[] = [];

  blocks.forEach((block, idx) => {
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length < 5) return;

    const prompt = lines[0].replace(/^(?:Q\d*[:.)]\s*|\d+[:.)]\s*)/i, '').trim();
    const options: string[] = [];
    let correctIndex = 0;
    let explanation = '';

    for (const line of lines.slice(1)) {
      const optMatch = line.match(/^([A-D])[).:\s]+(.+)$/i);
      if (optMatch && options.length < 4) {
        options.push(optMatch[2].trim());
        continue;
      }
      const ansMatch = line.match(/^(?:Answer|Ans|Correct)\s*[:\-]\s*([A-D])/i);
      if (ansMatch) {
        correctIndex = ansMatch[1].toUpperCase().charCodeAt(0) - 65;
        continue;
      }
      const expMatch = line.match(/^(?:Explanation|Why|Note)\s*[:\-]\s*(.+)$/i);
      if (expMatch) {
        explanation = expMatch[1].trim();
      }
    }

    if (prompt && options.length === 4) {
      questions.push({
        id: `q-off-${Date.now()}-${idx}`,
        prompt,
        options: [options[0], options[1], options[2], options[3]],
        correctIndex: Math.min(3, Math.max(0, correctIndex)),
        timeLimit: 20,
        ...(explanation ? { explanation } : {})
      });
    }
  });

  if (questions.length === 0) {
    throw new Error(
      'Could not parse Q&A. Separate questions with a blank line and use A), B), C), D) plus Answer: A-D.'
    );
  }

  return questions;
}
