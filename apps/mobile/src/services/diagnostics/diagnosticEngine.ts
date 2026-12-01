import {
  AnalysisRequest,
  AnalysisResult,
  EvidenceItem,
  ParsedErrorInfo,
  RootCauseCandidate,
} from '../../domain/types';
import { DIAGNOSTIC_RULES, KNOWLEDGE_BASE_VERSION } from '../knowledge/knowledgeBase';
import { cleanEmbeddedPaths, cleanFilePath, extractErrorHeadline, formatLocation } from '../../utils/formatters';
import { buildSolutionStepsForCandidate } from './solutionBuilder';

export const ENGINE_VERSION = '2.0.0';

export class RuleBasedDiagnosticEngine {
  /**
   * Run complete rule-based offline diagnosis
   */
  public static diagnose(
    request: AnalysisRequest,
    parsedInfo: ParsedErrorInfo
  ): AnalysisResult {
    const rawText = request.text;
    const language = parsedInfo.language;
    const cleanOriginLoc = formatLocation(parsedInfo.rootFile, parsedInfo.rootLine);

    // 1. Gather baseline evidence directly from parsed error info
    const baselineEvidence: EvidenceItem[] = [];

    if (parsedInfo.exceptionType) {
      baselineEvidence.push({
        kind: 'exception',
        description: `Encountered exception: ${parsedInfo.exceptionType}`,
        value: parsedInfo.exceptionType,
        filePath: parsedInfo.rootFile ? cleanFilePath(parsedInfo.rootFile) : undefined,
        lineNumber: parsedInfo.rootLine,
      });
    }

    if (parsedInfo.rootFile) {
      baselineEvidence.push({
        kind: 'stack_frame',
        description: `Originating line in source code: ${cleanOriginLoc || parsedInfo.rootFile}`,
        filePath: cleanFilePath(parsedInfo.rootFile),
        lineNumber: parsedInfo.rootLine,
      });
    }

    if (parsedInfo.httpStatusCode) {
      baselineEvidence.push({
        kind: 'http_status',
        description: `HTTP Status Code: ${parsedInfo.httpStatusCode}`,
        value: String(parsedInfo.httpStatusCode),
      });
    }

    // 2. Evaluate diagnostic rules
    const matchedCandidates: RootCauseCandidate[] = [];
    let detectedCategory = 'General Software Bug';
    const ruleEvidence: EvidenceItem[] = [];

    for (const rule of DIAGNOSTIC_RULES) {
      // Check language compatibility
      if (
        !rule.languages.includes('generic') &&
        !rule.languages.includes(language) &&
        language !== 'generic'
      ) {
        continue;
      }

      const matchResult = rule.match({
        rawText,
        exceptionType: parsedInfo.exceptionType,
        message: parsedInfo.message,
        language,
        httpStatusCode: parsedInfo.httpStatusCode,
      });

      if (matchResult.isMatch) {
        detectedCategory = rule.category;

        ruleEvidence.push({
          kind: 'rule_match',
          description: matchResult.evidenceSummary,
          value: rule.name,
        });

        // Add candidates from rule
        for (const c of rule.candidateCauses) {
          const score = Math.min(1.0, Math.round(matchResult.confidence * c.scoreWeight * 100) / 100);
          matchedCandidates.push({
            id: c.id,
            title: c.title,
            explanation: c.explanation,
            score,
            scoreLabel:
              score >= 0.85
                ? 'High Confidence Match'
                : score >= 0.65
                ? 'Probable Cause'
                : 'Possible Contributing Factor',
            evidence: [...baselineEvidence, ...ruleEvidence],
            suggestedChecks: c.suggestedChecks,
            suggestedRemedies: c.suggestedRemedies,
            unresolvableStrategy: c.unresolvableStrategy,
          });
        }
      }
    }

    // 3. Dynamic heuristic fallback if no specific rule matched
    if (matchedCandidates.length === 0) {
      const functionName = parsedInfo.stackFrames[0]?.functionName;
      const targetLocationDesc = cleanOriginLoc ? ` at ${cleanOriginLoc}` : '';

      if (parsedInfo.exceptionType) {
        detectedCategory = `${parsedInfo.exceptionType} (Uncategorized)`;
        const cleanedMsg = cleanEmbeddedPaths(parsedInfo.message);
        const errorDesc = cleanedMsg
          ? `${parsedInfo.exceptionType}: ${cleanedMsg.slice(0, 60)}`
          : `Unhandled ${parsedInfo.exceptionType}`;

        matchedCandidates.push({
          id: 'cause_dynamic_exception',
          title: errorDesc,
          explanation: `An unhandled ${parsedInfo.exceptionType} occurred${targetLocationDesc}${
            functionName ? ` inside function "${functionName}"` : ''
          }. Inspect caller arguments, check for unexpected null/undefined inputs, and verify external dependencies.`,
          score: 0.6,
          scoreLabel: 'Heuristic Fallback',
          evidence: baselineEvidence,
          suggestedChecks: [
            {
              title: `Inspect Call Stack Origin (${cleanOriginLoc || 'Top Frame'})`,
              instructions: [
                `Examine the source code at ${cleanOriginLoc || 'the highest application frame'}.`,
                'Verify the values of variables and arguments passed right before the exception was thrown.',
                'Check whether recent changes to data schemas or API payloads introduced unexpected data types.',
              ],
              reason: 'Exceptions without built-in rule signatures typically originate in custom application business logic or third-party SDK calls.',
              risk: 'low',
            },
            {
              title: 'Add Defensive Try/Catch & Input Validation',
              instructions: [
                'Wrap the calling code in a try/catch block with explicit logging of parameters.',
                'Add input assertions or schema validation before executing the failing logic.',
              ],
              reason: 'Defensive validation isolates unexpected data and prevents unhandled fatal crashes.',
              risk: 'low',
            },
          ],
          suggestedRemedies: [
            {
              title: 'Wrap in Defensive Try/Catch Block',
              description: 'Catch the exception gracefully and log structured debug information.',
              codeSnippet: `try {\n  // Code at ${cleanOriginLoc || 'failing location'}\n} catch (error) {\n  console.error("Unhandled ${parsedInfo.exceptionType}:", error);\n  // Handle or show user fallback\n}`,
            },
          ],
          unresolvableStrategy: {
            title: 'Triage & External Service Isolation',
            overview: `If this ${parsedInfo.exceptionType} originates inside a third-party library or an unchangeable upstream service:`,
            actions: [
              {
                heading: '1. Wrap in Error Boundary or Safe Fallback',
                description: 'Prevent the whole application from crashing by catching the error at the component level.',
                codeSnippet: '<ErrorBoundary fallback={<Text>Something went wrong loading this component.</Text>}>\n  <OffendingComponent />\n</ErrorBoundary>',
              },
              {
                heading: '2. Check Library Release Notes & Issues',
                description: 'Search the third-party dependency GitHub repository for open issues matching this exception.',
              },
            ],
          },
        });
      } else if (parsedInfo.message) {
        detectedCategory = 'Application Error';
        const cleanedMsg = cleanEmbeddedPaths(parsedInfo.message);
        matchedCandidates.push({
          id: 'cause_dynamic_message',
          title: cleanedMsg.slice(0, 80),
          explanation: `Runtime failed with message "${cleanedMsg}"${targetLocationDesc}. Review the call stack to trace where this message was triggered.`,
          score: 0.5,
          scoreLabel: 'Heuristic Fallback',
          evidence: baselineEvidence,
          suggestedChecks: [
            {
              title: 'Trace Originating Function Call',
              instructions: [
                `Inspect the source code at ${cleanOriginLoc || 'the originating file'}.`,
                'Add temporary console.log or breakpoints to inspect intermediate state.',
              ],
              reason: 'Tracing the state leading up to the error message will reveal the unexpected state.',
              risk: 'low',
            },
          ],
          suggestedRemedies: [
            {
              title: 'Add Guard Condition',
              description: 'Validate state and preconditions before executing the offending line.',
              codeSnippet: `if (!isValidState) {\n  console.warn("Invalid state detected at ${cleanOriginLoc || 'here'}");\n  return;\n}`,
            },
          ],
          unresolvableStrategy: {
            title: 'Upstream Degradation & Fallback State',
            overview: 'If this error is caused by external data or hardware constraints:',
            actions: [
              {
                heading: '1. Display User-Friendly Error Notice',
                description: 'Inform user that the operation could not be completed and provide a retry button.',
              },
            ],
          },
        });
      } else {
        detectedCategory = 'Uncategorized Error';
        matchedCandidates.push({
          id: 'cause_generic_fallback',
          title: 'Application Runtime or Execution Failure',
          explanation: `A runtime error occurred${targetLocationDesc}. Review the call stack frames and inspect variable state prior to execution.`,
          score: 0.4,
          scoreLabel: 'Heuristic Fallback',
          evidence: baselineEvidence,
          suggestedChecks: [
            {
              title: 'Inspect Call Stack Origin',
              instructions: [
                'Examine the first non-framework application file and line number shown in the call stack.',
                'Verify variable state and inputs passed into that method.',
              ],
              reason: 'Errors without distinct rule signatures usually stem from application domain logic.',
              risk: 'low',
            },
          ],
        });
      }
    }

    // Sort candidates descending by score and attach predictable step-by-step solution playbooks
    matchedCandidates.sort((a, b) => (b.score || 0) - (a.score || 0));
    for (const candidate of matchedCandidates) {
      candidate.solutionSteps = buildSolutionStepsForCandidate(
        candidate,
        parsedInfo,
        detectedCategory
      );
    }

    // Summary generator - clean, informative, non-repetitive
    const topCandidate = matchedCandidates[0];
    const headline = extractErrorHeadline(parsedInfo, topCandidate.title);
    const summary = cleanOriginLoc
      ? `${topCandidate.title} at ${cleanOriginLoc}. ${topCandidate.explanation}`
      : `${topCandidate.title}. ${topCandidate.explanation}`;

    const limitations = [
      'Analysis is performed 100% offline on-device using deterministic rule signatures and ML heuristics.',
      'No cloud servers, telemetry endpoints, or remote repositories were contacted.',
      'Suggested code fixes and checks are diagnostic recommendations; verify in a local testing environment.',
    ];

    return {
      id: `analysis_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`,
      createdAt: new Date().toISOString(),
      language,
      category: detectedCategory,
      headline,
      summary,
      originalInput: rawText,
      parsedInfo,
      candidates: matchedCandidates,
      unresolvableStrategy: topCandidate.unresolvableStrategy,
      limitations,
      engineType: 'rules',
      engineVersion: `v${ENGINE_VERSION} (${DIAGNOSTIC_RULES.length} Bug Families + Hybrid ML)`,
    };
  }
}
