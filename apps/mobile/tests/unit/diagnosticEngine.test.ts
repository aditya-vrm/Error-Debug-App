import { RuleBasedDiagnosticEngine } from '../../src/services/diagnostics/diagnosticEngine';
import { StackTraceParser } from '../../src/services/parsing/stackTraceParser';
import { AnalysisRequest } from '../../src/domain/types';

describe('RuleBasedDiagnosticEngine', () => {
  it('diagnoses JavaScript null/undefined property access with evidence and checks', () => {
    const rawError = `TypeError: Cannot read properties of undefined (reading 'email')
    at renderProfile (src/views/Profile.tsx:18:12)`;

    const parsed = StackTraceParser.parse(rawError);
    const request: AnalysisRequest = { text: rawError, language: parsed.language };

    const result = RuleBasedDiagnosticEngine.diagnose(request, parsed);

    expect(result.category).toBe('Runtime / Type Error');
    expect(result.candidates.length).toBeGreaterThan(0);

    const topCandidate = result.candidates[0];
    expect(topCandidate.title).toContain('Uninitialized Asynchronous State');
    expect(topCandidate.suggestedChecks.length).toBeGreaterThan(0);
    expect(topCandidate.solutionSteps).toBeDefined();
    expect(topCandidate.solutionSteps!.length).toBeGreaterThanOrEqual(3);
    expect(topCandidate.solutionSteps![0].stepNumber).toBe(1);
    expect(topCandidate.evidence.some((e) => e.kind === 'exception')).toBe(true);
    expect(result.limitations.length).toBeGreaterThan(0);
    expect(result.engineType).toBe('rules');
    expect(topCandidate.unresolvableStrategy).toBeDefined();
    expect(topCandidate.unresolvableStrategy?.actions.length).toBeGreaterThan(0);
  });

  it('diagnoses Python NoneType AttributeError with high confidence', () => {
    const rawError = `Traceback (most recent call last):
  File "main.py", line 10, in run
    res.send()
AttributeError: 'NoneType' object has no attribute 'send'`;

    const parsed = StackTraceParser.parse(rawError);
    const request: AnalysisRequest = { text: rawError, language: parsed.language };

    const result = RuleBasedDiagnosticEngine.diagnose(request, parsed);

    expect(result.category).toBe('Python Runtime Error');
    expect(result.candidates[0].title).toContain('Function Returned None');
  });

  it('diagnoses Syntax & Build errors', () => {
    const rawError = `SyntaxError: Unexpected token '<', "<!DOCTYPE "... is not valid JSON
    at JSON.parse (<anonymous>)`;

    const parsed = StackTraceParser.parse(rawError);
    const request: AnalysisRequest = { text: rawError, language: parsed.language };

    const result = RuleBasedDiagnosticEngine.diagnose(request, parsed);
    expect(result.category).toMatch(/Syntax|JSON/);
    expect(result.candidates.length).toBeGreaterThan(0);
  });

  it('diagnoses Unhandled Promise Rejections', () => {
    const rawError = `UnhandledPromiseRejection: This error originated either by throwing inside of an async function without a catch block
    at fetchUser (src/api/client.ts:34:10)`;

    const parsed = StackTraceParser.parse(rawError);
    const request: AnalysisRequest = { text: rawError, language: parsed.language };

    const result = RuleBasedDiagnosticEngine.diagnose(request, parsed);
    expect(result.category).toBe('Asynchronous & Promise Error');
    expect(result.candidates[0].title).toContain('Asynchronous Function Invoked Without Try/Catch');
  });

  it('diagnoses CORS policy violations', () => {
    const rawError = `Access to fetch at 'https://api.example.com' from origin 'http://localhost:3000' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present`;

    const parsed = StackTraceParser.parse(rawError);
    const request: AnalysisRequest = { text: rawError, language: parsed.language };

    const result = RuleBasedDiagnosticEngine.diagnose(request, parsed);
    expect(result.category).toBe('CORS & Security Policy');
    expect(result.candidates[0].title).toContain('Access-Control-Allow-Origin');
  });

  it('provides dynamic heuristic fallback and unresolvable strategy when error signature is unknown', () => {
    const rawError = 'CustomBillingException: Stripe webhook signature failed at /Users/dev/project/src/billing.ts:45:10';
    const parsed = StackTraceParser.parse(rawError);
    const request: AnalysisRequest = { text: rawError, language: parsed.language };

    const result = RuleBasedDiagnosticEngine.diagnose(request, parsed);

    expect(result.category).toContain('CustomBillingException');
    expect(result.candidates[0].scoreLabel).toBe('Heuristic Fallback');
    expect(result.candidates[0].suggestedRemedies?.length).toBeGreaterThan(0);
    expect(result.candidates[0].solutionSteps?.length).toBeGreaterThanOrEqual(3);
    expect(result.candidates[0].unresolvableStrategy).toBeDefined();
    // Summary should never contain raw machine path
    expect(result.summary).not.toContain('/Users/dev/project');
  });
});
