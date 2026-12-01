import { AnalysisRequest, AnalysisResult, ProgrammingLanguage } from '../../domain/types';
import { StackTraceParser } from '../parsing/stackTraceParser';
import { ENGINE_VERSION, RuleBasedDiagnosticEngine } from '../diagnostics/diagnosticEngine';
import { activeInferenceEngine } from '../inference';
import { SecretRedactor } from '../../utils/redaction';
import { AnalysisRepository } from '../../database/AnalysisRepository';
import { SettingsService } from '../settings/settingsService';
import { extractErrorHeadline, formatLocation } from '../../utils/formatters';

export class AnalysisService {
  private static readonly MAX_INPUT_CHARS = 100_000; // 100k character limit

  /**
   * Orchestrates the complete end-to-end analysis lifecycle:
   * Validation -> Redaction -> Parsing -> ML Inference & Rule Diagnostics -> Persistence
   */
  public static async analyzeError(
    text: string,
    suggestedLang?: ProgrammingLanguage,
    saveToHistory = true
  ): Promise<AnalysisResult> {
    const trimmed = text.trim();
    if (!trimmed) {
      throw new Error('Please enter or paste an error message or stack trace.');
    }

    if (trimmed.length > this.MAX_INPUT_CHARS) {
      throw new Error(
        `Input exceeds maximum length of ${this.MAX_INPUT_CHARS.toLocaleString()} characters.`
      );
    }

    const settings = SettingsService.getSettings();

    // 1. Redact secrets, keys, and tokens when enabled
    const redactionResult = settings.autoRedact
      ? SecretRedactor.redact(trimmed)
      : { text: trimmed, hasRedactions: false, redactedTypes: [] };

    // 2. Parse structured stack frames & exceptions
    const parsed = StackTraceParser.parse(redactionResult.text, suggestedLang);
    parsed.isRedacted = redactionResult.hasRedactions;

    const request: AnalysisRequest = {
      text: redactionResult.text,
      language: parsed.language,
    };

    let result: AnalysisResult;

    if (settings.engineMode === 'ml') {
      const mlPrediction = await activeInferenceEngine.predict(request, parsed);
      const topCandidate = mlPrediction.candidates[0];
      const cleanLoc = formatLocation(parsed.rootFile, parsed.rootLine);
      const headline = extractErrorHeadline(parsed, topCandidate?.title);
      result = {
        id: `analysis_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`,
        createdAt: new Date().toISOString(),
        language: parsed.language,
        category: mlPrediction.category,
        headline,
        summary: cleanLoc
          ? `${topCandidate?.title || mlPrediction.category} at ${cleanLoc}. ${topCandidate?.explanation || ''}`
          : `${topCandidate?.title || mlPrediction.category}. ${topCandidate?.explanation || ''}`,
        originalInput: redactionResult.text,
        parsedInfo: parsed,
        candidates: mlPrediction.candidates,
        limitations: [
          'Predicted 100% offline using on-device TF-IDF Multinomial Naive Bayes.',
          'No cloud servers or external APIs were contacted.',
        ],
        engineType: 'ml',
        engineVersion: `v${ENGINE_VERSION} (On-Device ML)`,
        modelVersion: `${activeInferenceEngine.identifier}@${activeInferenceEngine.version}`,
      };
    } else {
      // Rules baseline
      result = RuleBasedDiagnosticEngine.diagnose(request, parsed);

      // Augment with ML inference in hybrid mode
      if (settings.engineMode === 'hybrid') {
        try {
          const mlPrediction = await activeInferenceEngine.predict(request, parsed);
          result.modelVersion = `${activeInferenceEngine.identifier}@${activeInferenceEngine.version}`;
          result.engineType = 'hybrid';

          if (
            result.category === 'Unknown / Ambiguous' ||
            result.category === 'Uncategorized Error' ||
            result.category.includes('Uncategorized')
          ) {
            if (mlPrediction.category && mlPrediction.category !== 'Unknown / Ambiguous') {
              result.category = mlPrediction.category;
            }
            if (
              result.candidates.length === 0 ||
              result.candidates[0].scoreLabel === 'Tentative' ||
              result.candidates[0].scoreLabel === 'Heuristic Fallback'
            ) {
              result.candidates = [...mlPrediction.candidates, ...result.candidates];
            }
          }
        } catch (err) {
          console.warn('ML inference evaluation fallback:', err);
        }
      }
    }

    // Persist to local SQLite storage
    if (saveToHistory) {
      try {
        await AnalysisRepository.getInstance().save(result);
      } catch (err) {
        console.warn('Failed to save analysis to SQLite history:', err);
      }
    }

    return result;
  }
}
