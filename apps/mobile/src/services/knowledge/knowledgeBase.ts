import {
  ProgrammingLanguage,
  RootCauseCandidate,
  SuggestedCheck,
  SuggestedRemedy,
  UnresolvableStrategy,
} from '../../domain/types';

export interface DiagnosticRule {
  id: string;
  name: string;
  category: string;
  languages: ProgrammingLanguage[];
  description: string;
  match: (params: {
    rawText: string;
    exceptionType?: string;
    message?: string;
    language: ProgrammingLanguage;
    httpStatusCode?: number;
  }) => {
    isMatch: boolean;
    confidence: number; // 0.0 - 1.0
    matchedKeywords: string[];
    evidenceSummary: string;
  };
  candidateCauses: Array<{
    id: string;
    title: string;
    explanation: string;
    scoreWeight: number;
    suggestedChecks: SuggestedCheck[];
    suggestedRemedies?: SuggestedRemedy[];
    unresolvableStrategy?: UnresolvableStrategy;
  }>;
}

export const KNOWLEDGE_BASE_VERSION = '2.0.0';

export const DIAGNOSTIC_RULES: DiagnosticRule[] = [
  // 1. JS TypeError: Null / Undefined property access
  {
    id: 'JS_NULL_UNDEFINED_PROP',
    name: 'Null or Undefined Property Access',
    category: 'Runtime / Type Error',
    languages: ['javascript', 'generic'],
    description: 'An operation attempted to read a property or call a method on an undefined or null value.',
    match: ({ rawText, exceptionType, message }) => {
      const isTypeError = exceptionType === 'TypeError';
      const patterns = [
        /cannot read propert(?:y|ies) of (?:undefined|null)/i,
        /is not a function/i,
        /cannot destructure property .* of (?:undefined|null)/i,
        /undefined is not an object/i,
        /null is not an object/i,
      ];
      const match = patterns.find((p) => p.test(rawText) || (message && p.test(message)));
      const isMatch = isTypeError || Boolean(match);
      return {
        isMatch,
        confidence: match ? 0.95 : isTypeError ? 0.75 : 0,
        matchedKeywords: match ? [match.source] : isTypeError ? ['TypeError'] : [],
        evidenceSummary: 'Detected attempt to access property/method on undefined or null reference.',
      };
    },
    candidateCauses: [
      {
        id: 'cause_async_state_null',
        title: 'Uninitialized Asynchronous State or Deferred API Response',
        explanation: 'Data accessed during initial UI render before an asynchronous API request, promise, or hook resolved.',
        scoreWeight: 0.9,
        suggestedChecks: [
          {
            title: 'Verify State Initialization',
            instructions: [
              'Check whether the object being accessed is loaded from an async query or hook.',
              'Inspect default values in useState() or initial component props.',
            ],
            reason: 'Accessing properties of asynchronous state before data arrives throws a fatal TypeError.',
            risk: 'low',
          },
          {
            title: 'Apply Optional Chaining (?.)',
            instructions: [
              'Replace direct nested property access (e.g., user.profile.name) with optional chaining (user?.profile?.name).',
            ],
            reason: 'Optional chaining safely returns undefined instead of throwing a fatal runtime crash.',
            risk: 'low',
          },
        ],
        suggestedRemedies: [
          {
            title: 'Apply Optional Chaining & Fallback',
            description: 'Use the optional chaining operator (?.) and nullish coalescing operator (??) to prevent fatal crashes.',
            codeSnippet: '// Safe access with fallback default:\nconst userName = user?.profile?.name ?? "Anonymous";\nconst items = data?.items?.map((item) => item.id) ?? [];',
          },
        ],
        unresolvableStrategy: {
          title: 'Defensive UI Fallback & Error Boundary',
          overview: 'If the upstream API intermittently sends unexpected null payloads that you cannot fix directly on the server:',
          actions: [
            {
              heading: '1. Wrap Screen in React Error Boundary',
              description: 'Prevent the whole mobile app from white-screening by catching render errors and showing a retry button.',
              codeSnippet: '<ErrorBoundary fallback={<ErrorBanner onRetry={() => refetch()} />}>\n  <UserProfile user={user} />\n</ErrorBoundary>',
            },
            {
              heading: '2. Schema Validation with Fallback Defaults',
              description: 'Use Zod or Joi to sanitize and provide guaranteed safe defaults before rendering.',
              codeSnippet: 'const user = UserSchema.safeParse(apiResponse).data ?? DEFAULT_USER;',
            },
          ],
        },
      },
    ],
  },

  // 2. JS ReferenceError: Undefined identifier / missing import
  {
    id: 'JS_REFERENCE_ERROR',
    name: 'Undefined Identifier or Missing Import',
    category: 'Scope / Reference Error',
    languages: ['javascript', 'generic'],
    description: 'A variable, function, or imported component was referenced before declaration or without being imported.',
    match: ({ rawText, exceptionType }) => {
      const isRefError = exceptionType === 'ReferenceError';
      const isMatch = isRefError || /is not defined/i.test(rawText);
      const varMatch = rawText.match(/([a-zA-Z0-9_$]+) is not defined/i);
      return {
        isMatch,
        confidence: isMatch ? 0.92 : 0,
        matchedKeywords: varMatch ? [varMatch[1]] : ['ReferenceError'],
        evidenceSummary: varMatch
          ? `Identifier "${varMatch[1]}" was referenced in scope but never defined or imported.`
          : 'Encountered ReferenceError indicating an out-of-scope identifier.',
      };
    },
    candidateCauses: [
      {
        id: 'cause_missing_import',
        title: 'Missing Module Import or Typo in Identifier Name',
        explanation: 'The variable or component is either not imported at the top of the file, or has a typographical spelling mistake.',
        scoreWeight: 0.88,
        suggestedChecks: [
          {
            title: 'Verify Import Statements',
            instructions: [
              'Search the top of the file for the imported symbol.',
              'Verify whether the export was a default export (import X from "...") or named export (import { X } from "...").',
            ],
            reason: 'Mismatch between default and named exports causes the variable to evaluate to undefined.',
            risk: 'low',
          },
        ],
        suggestedRemedies: [
          {
            title: 'Add Missing Named/Default Import',
            description: 'Ensure the component or utility function is correctly imported.',
            codeSnippet: 'import { missingFunction } from "../utils/helper";',
          },
        ],
        unresolvableStrategy: {
          title: 'Global Polyfill / Bundler Shim',
          overview: 'If an external library expects a browser/Node global (like "window", "global", or "Buffer") that is absent in React Native:',
          actions: [
            {
              heading: 'Polyfill Missing Runtime Globals',
              description: 'Install and import the polyfill at the top of your index.ts entry point.',
              codeSnippet: '// In index.ts:\nimport "@azure/core-asynciterator-polyfill";\nimport { Buffer } from "buffer";\nglobal.Buffer = Buffer;',
            },
          ],
        },
      },
    ],
  },

  // 3. Python NameError & AttributeError
  {
    id: 'PY_NAME_ATTR_ERROR',
    name: 'Python NameError or NoneType AttributeError',
    category: 'Python Runtime Error',
    languages: ['python'],
    description: 'Python encountered an undefined variable name or attempted to access an attribute on None.',
    match: ({ rawText, exceptionType }) => {
      const isMatch =
        exceptionType === 'NameError' ||
        exceptionType === 'AttributeError' ||
        /'NoneType' object has no attribute/i.test(rawText);
      return {
        isMatch,
        confidence: isMatch ? 0.94 : 0,
        matchedKeywords: exceptionType ? [exceptionType] : ['AttributeError'],
        evidenceSummary: 'Detected Python NameError or NoneType attribute lookup failure.',
      };
    },
    candidateCauses: [
      {
        id: 'cause_python_none_return',
        title: 'Function Returned None Unexpectedly',
        explanation: 'A function or database query that was expected to return an object returned None (e.g., query returned no results or method lacked a return statement).',
        scoreWeight: 0.9,
        suggestedChecks: [
          {
            title: 'Inspect Return Values',
            instructions: [
              'Check whether the preceding function call explicitly returns a value.',
              'Verify whether the database record or dictionary lookup exists before calling methods on it.',
            ],
            reason: 'Functions without an explicit return statement implicitly return None in Python.',
            risk: 'low',
          },
        ],
        suggestedRemedies: [
          {
            title: 'Add Guard Clause / Walrus Check',
            description: 'Verify the object is not None before invoking its attributes.',
            codeSnippet: 'if user is not None:\n    print(user.name)\nelse:\n    # handle missing user gracefully\n    user_name = "Anonymous"',
          },
        ],
        unresolvableStrategy: {
          title: 'Null Object Pattern & Fallback Model',
          overview: 'If an upstream database record or external microservice can return null without schema change:',
          actions: [
            {
              heading: 'Implement Null Object Pattern',
              description: 'Return a safe default instance with empty strings or default handlers so callers never crash.',
              codeSnippet: 'user = repo.find(user_id) or GuestUser()\nreturn user.get_formatted_name()',
            },
          ],
        },
      },
    ],
  },

  // 4. Python KeyError
  {
    id: 'PY_KEY_ERROR',
    name: 'Python Missing Dictionary Key',
    category: 'Data Structure / KeyError',
    languages: ['python'],
    description: 'An index lookup on a Python dictionary failed because the specified key does not exist.',
    match: ({ exceptionType, rawText }) => {
      const isMatch = exceptionType === 'KeyError' || /KeyError:/i.test(rawText);
      const keyMatch = rawText.match(/KeyError:\s*['"]?([^'"\n]+)['"]?/i);
      return {
        isMatch,
        confidence: isMatch ? 0.95 : 0,
        matchedKeywords: keyMatch ? [keyMatch[1]] : ['KeyError'],
        evidenceSummary: keyMatch
          ? `Missing dictionary key: "${keyMatch[1]}".`
          : 'Encountered KeyError on dictionary access.',
      };
    },
    candidateCauses: [
      {
        id: 'cause_missing_dict_key',
        title: 'Missing Key in Dictionary Payload or Environment',
        explanation: 'The dictionary or JSON payload does not contain the expected field, or the key name has a typo.',
        scoreWeight: 0.92,
        suggestedChecks: [
          {
            title: 'Use dict.get() with Default Fallback',
            instructions: [
              'Replace dict[key] with dict.get(key, default_value).',
              'Inspect incoming JSON keys or payload structure in logs.',
            ],
            reason: 'dict.get() returns a default value instead of raising a KeyError when a key is absent.',
            risk: 'low',
          },
        ],
        suggestedRemedies: [
          {
            title: 'Use .get() Method with Safe Default',
            description: 'Protect against missing keys in untrusted or dynamic JSON.',
            codeSnippet: 'value = payload.get("expected_key", "default_val")',
          },
        ],
        unresolvableStrategy: {
          title: 'Pydantic Strict Schema Validation',
          overview: 'Prevent unexpected upstream JSON payloads from reaching business logic:',
          actions: [
            {
              heading: 'Parse Incoming Dict with Pydantic',
              description: 'Validate input at API boundaries with defaults.',
              codeSnippet: 'from pydantic import BaseModel, Field\nclass UserPayload(BaseModel):\n    id: int\n    email: str = Field(default="")\nuser = UserPayload(**request_dict)',
            },
          ],
        },
      },
    ],
  },

  // 5. Syntax & Transpilation / Build Failure
  {
    id: 'SYNTAX_BUILD_ERROR',
    name: 'Syntax Error or Transpilation / Bundling Failure',
    category: 'Syntax & Build Error',
    languages: ['javascript', 'python', 'generic'],
    description: 'The JavaScript/Python interpreter or compiler failed to parse the source code due to syntax or bundler rules.',
    match: ({ rawText, exceptionType }) => {
      const patterns = [
        /SyntaxError/i,
        /ParseError/i,
        /IndentationError/i,
        /Unexpected token/i,
        /JSX element .* has no corresponding closing tag/i,
        /Cannot use import statement outside a module/i,
        /Module parse failed/i,
        /Web Bundling failed/i,
      ];
      const match = patterns.find((p) => p.test(rawText));
      return {
        isMatch: Boolean(match) || exceptionType === 'SyntaxError',
        confidence: match ? 0.96 : 0,
        matchedKeywords: match ? [match.source] : ['SyntaxError'],
        evidenceSummary: 'Encountered compilation, bundler, or language syntax error.',
      };
    },
    candidateCauses: [
      {
        id: 'cause_syntax_mismatch',
        title: 'Mismatched Brackets, Unclosed JSX Tag, or Unsupported ECMAScript Feature',
        explanation: 'The bundler (Metro/Webpack/Babel) or interpreter encountered unparseable syntax, missing closing tags, or modern JS without a transpiler plugin.',
        scoreWeight: 0.95,
        suggestedChecks: [
          {
            title: 'Verify File Syntax & Closing Tags',
            instructions: [
              'Check the line number indicated for unclosed parenthesis, brackets, or JSX tags.',
              'Run an automated linter or formatter: "npx prettier --check .".',
            ],
            reason: 'Even a single missing closing tag or trailing comma in JSON causes full build aborts.',
            risk: 'low',
          },
        ],
        suggestedRemedies: [
          {
            title: 'Run Automated Syntax Fixer',
            description: 'Run linter / prettier to automatically locate and fix formatting and syntax issues.',
            codeSnippet: 'npx eslint --fix src/\n# or for python:\nflake8 . --count',
          },
        ],
        unresolvableStrategy: {
          title: 'Bundler Module Transpilation',
          overview: 'If the syntax error is coming from an external package in node_modules using uncompiled modern syntax (like ESM or WASM):',
          actions: [
            {
              heading: 'Configure Metro / Webpack Transpile Packages',
              description: 'Instruct your bundler to transpile that specific dependency or include its asset extension.',
              codeSnippet: '// In metro.config.js:\nconfig.resolver.assetExts.push("wasm");\nconfig.watchFolders = [...];',
            },
          ],
        },
      },
    ],
  },

  // 6. Asynchronous & Promise Rejections
  {
    id: 'ASYNC_PROMISE_ERROR',
    name: 'Unhandled Promise Rejection or Async Timeout',
    category: 'Asynchronous & Promise Error',
    languages: ['javascript', 'generic'],
    description: 'An asynchronous operation threw an error or rejected without a catch handler.',
    match: ({ rawText }) => {
      const patterns = [
        /UnhandledPromiseRejection/i,
        /UnhandledPromiseRejectionWarning/i,
        /Promise rejected with reason/i,
        /uncaught (?:in promise)/i,
        /async\/await/i,
      ];
      const match = patterns.find((p) => p.test(rawText));
      return {
        isMatch: Boolean(match),
        confidence: match ? 0.95 : 0,
        matchedKeywords: match ? [match.source] : [],
        evidenceSummary: 'Detected unhandled asynchronous promise rejection.',
      };
    },
    candidateCauses: [
      {
        id: 'cause_missing_promise_catch',
        title: 'Asynchronous Function Invoked Without Try/Catch or .catch() Chain',
        explanation: 'An async API call or promise was rejected, but the calling function lacked an enclosing try/catch block or .catch() handler.',
        scoreWeight: 0.92,
        suggestedChecks: [
          {
            title: 'Enclose Async Call in Try/Catch',
            instructions: [
              'Audit the function containing the "await" keyword.',
              'Ensure all async operations are wrapped in try { await ... } catch (err) { ... } blocks.',
            ],
            reason: 'In modern Node.js and React Native, unhandled promise rejections terminate the process or trigger red screens.',
            risk: 'low',
          },
        ],
        suggestedRemedies: [
          {
            title: 'Wrap in Try/Catch with User Feedback',
            description: 'Safely handle the rejection and provide user feedback.',
            codeSnippet: 'try {\n  const response = await fetchUserData(userId);\n  setUser(response);\n} catch (error) {\n  console.error("Failed to fetch user:", error);\n  setErrorState("Could not load user data. Please try again.");\n}',
          },
        ],
        unresolvableStrategy: {
          title: 'Global Rejection Safety Net',
          overview: 'If third-party SDKs reject promises without catching them:',
          actions: [
            {
              heading: 'Register Global Unhandled Rejection Listener',
              description: 'Catch rogue library rejections before they crash your application process.',
              codeSnippet: '// In app entry point:\nif (typeof window !== "undefined") {\n  window.addEventListener("unhandledrejection", (event) => {\n    console.warn("Caught unhandled rejection:", event.reason);\n    event.preventDefault();\n  });\n}',
            },
          ],
        },
      },
    ],
  },

  // 7. Network Connection Refused / DNS Failure
  {
    id: 'NETWORK_FAILURE',
    name: 'Network Connection Refused or Host Unreachable',
    category: 'Network / Infrastructure',
    languages: ['network', 'javascript', 'python', 'generic'],
    description: 'A socket or HTTP client failed to connect to the remote host or port.',
    match: ({ rawText }) => {
      const patterns = [
        /ECONNREFUSED/i,
        /ENOTFOUND/i,
        /getaddrinfo/i,
        /EAI_AGAIN/i,
        /ConnectionRefusedError/i,
        /Failed to fetch/i,
        /Network Error/i,
        /Socket closed/i,
      ];
      const match = patterns.find((p) => p.test(rawText));
      return {
        isMatch: Boolean(match),
        confidence: match ? 0.94 : 0,
        matchedKeywords: match ? [match.source] : [],
        evidenceSummary: 'Connection refused, DNS lookup failed, or socket closed.',
      };
    },
    candidateCauses: [
      {
        id: 'cause_server_offline',
        title: 'Target Server Offline, Port Mismatch, or Emulator Loopback IP',
        explanation: 'The backend service is not running on the specified port, or the host IP is incorrect (e.g., trying to access localhost from a mobile emulator).',
        scoreWeight: 0.93,
        suggestedChecks: [
          {
            title: 'Verify Server Running & Port Accessibility',
            instructions: [
              'Check if the local dev server or Docker container is active and listening.',
              'If testing from an Android emulator, replace localhost with 10.0.2.2 (the host machine bridge IP).',
            ],
            reason: 'Mobile emulators run in a separate virtual network; localhost refers to the phone device itself.',
            risk: 'low',
          },
        ],
        suggestedRemedies: [
          {
            title: 'Use Environment-Adaptive Base URL',
            description: 'Dynamically configure API base URL depending on platform.',
            codeSnippet: 'import { Platform } from "react-native";\nconst API_BASE = Platform.select({\n  android: "http://10.0.2.2:8080",\n  ios: "http://localhost:8080",\n  default: "http://localhost:8080",\n});',
          },
        ],
        unresolvableStrategy: {
          title: 'Resilient Retry Policy & Offline Stale Cache',
          overview: 'If the remote backend is temporarily down or the mobile user loses cellular data:',
          actions: [
            {
              heading: '1. Exponential Backoff Retry',
              description: 'Retry network requests 3 times with exponential backoff before showing an error.',
              codeSnippet: '// Using fetch with retry:\nfor (let i = 0; i < 3; i++) {\n  try { return await fetch(url); }\n  catch (e) { await new Promise(r => setTimeout(r, 1000 * Math.pow(2, i))); }\n}',
            },
            {
              heading: '2. Stale-While-Revalidate Local Cache',
              description: 'Serve cached data from SQLite / AsyncStorage so the app remains usable offline.',
              codeSnippet: 'const cached = await localDB.get("cached_feed");\nif (cached) render(cached);',
            },
          ],
        },
      },
    ],
  },

  // 8. HTTP 4xx Client Errors
  {
    id: 'HTTP_CLIENT_ERROR',
    name: 'HTTP 4xx Client Request Error',
    category: 'HTTP Client Error (4xx)',
    languages: ['network', 'generic', 'javascript', 'python'],
    description: 'The server rejected the request due to client-side error (400 Bad Request, 404 Not Found, 422 Unprocessable, 429 Rate Limit).',
    match: ({ httpStatusCode, rawText }) => {
      const is4xx = Boolean(httpStatusCode && httpStatusCode >= 400 && httpStatusCode < 500 && httpStatusCode !== 401 && httpStatusCode !== 403);
      const match = /HTTP 40[0-9]|status code 40[0-9]|404 Not Found|400 Bad Request|422 Unprocessable|429 Too Many Requests/i.test(rawText);
      return {
        isMatch: is4xx || match,
        confidence: is4xx || match ? 0.93 : 0,
        matchedKeywords: [httpStatusCode ? `HTTP ${httpStatusCode}` : 'Client 4xx'],
        evidenceSummary: 'Server returned HTTP 4xx client request error.',
      };
    },
    candidateCauses: [
      {
        id: 'cause_invalid_client_request',
        title: 'Invalid Endpoint URL (404), Bad Request Body (400), or Rate Limit (429)',
        explanation: 'The request URL does not match any registered API route, required parameters are missing from the request body, or rate limits were triggered.',
        scoreWeight: 0.9,
        suggestedChecks: [
          {
            title: 'Verify Endpoint URL & HTTP Method',
            instructions: [
              'Check URL path spelling, route parameters, and query strings.',
              'Ensure the HTTP method (GET vs POST vs PUT) matches the server route definition.',
            ],
            reason: 'Calling POST on a GET endpoint or missing URL segments results in 404/405 errors.',
            risk: 'low',
          },
        ],
        suggestedRemedies: [
          {
            title: 'Validate Outgoing Request Payload',
            description: 'Ensure all required fields are populated before sending.',
            codeSnippet: 'const payload = {\n  email: user.email,\n  name: user.name,\n};\nconst res = await fetch("/api/v1/users", {\n  method: "POST",\n  headers: { "Content-Type": "application/json" },\n  body: JSON.stringify(payload),\n});',
          },
        ],
        unresolvableStrategy: {
          title: 'Rate-Limit Backoff & Version Migration',
          overview: 'If an external API is rate limiting you (429) or has deprecated an endpoint (404):',
          actions: [
            {
              heading: 'Honor Retry-After Headers',
              description: 'Inspect the "Retry-After" response header before attempting new requests.',
              codeSnippet: 'const retryAfter = res.headers.get("retry-after") || 5;\nawait sleep(Number(retryAfter) * 1000);',
            },
          ],
        },
      },
    ],
  },

  // 9. HTTP 5xx Server & Gateway Errors
  {
    id: 'HTTP_SERVER_ERROR',
    name: 'HTTP 5xx Server or Gateway Failure',
    category: 'HTTP Server & Gateway Error (5xx)',
    languages: ['network', 'generic', 'javascript', 'python'],
    description: 'The server encountered an internal failure or gateway timeout (500 Internal Error, 502 Bad Gateway, 503 Unavailable, 504 Gateway Timeout).',
    match: ({ httpStatusCode, rawText }) => {
      const is5xx = Boolean(httpStatusCode && httpStatusCode >= 500 && httpStatusCode <= 599);
      const match = /HTTP 50[0-9]|status code 50[0-9]|500 Internal Server Error|502 Bad Gateway|503 Service Unavailable|504 Gateway Timeout/i.test(rawText);
      return {
        isMatch: is5xx || match,
        confidence: is5xx || match ? 0.94 : 0,
        matchedKeywords: [httpStatusCode ? `HTTP ${httpStatusCode}` : 'Server 5xx'],
        evidenceSummary: 'Server or upstream gateway crashed or timed out.',
      };
    },
    candidateCauses: [
      {
        id: 'cause_upstream_server_crash',
        title: 'Internal Server Crash, Upstream Service Down, or Gateway Timeout',
        explanation: 'The backend web application threw an unhandled exception, the reverse proxy cannot reach the upstream service, or a database query timed out.',
        scoreWeight: 0.94,
        suggestedChecks: [
          {
            title: 'Inspect Backend Container Logs',
            instructions: [
              'Check backend server logs (e.g., docker logs <container> or pm2 logs).',
              'Verify whether database connection pools or microservices timed out.',
            ],
            reason: 'HTTP 500/502 errors originate on the server; client-side code cannot fix server code exceptions.',
            risk: 'low',
          },
        ],
        suggestedRemedies: [
          {
            title: 'Add Circuit Breaker Pattern on Client',
            description: 'Protect the client from hanging on broken server endpoints.',
            codeSnippet: '// Set client-side timeout:\nconst controller = new AbortController();\nconst timeout = setTimeout(() => controller.abort(), 8000);\nconst res = await fetch(url, { signal: controller.signal });\nclearTimeout(timeout);',
          },
        ],
        unresolvableStrategy: {
          title: 'Upstream Degradation & Circuit Breaker',
          overview: 'When the backend server or third-party service is crashing and you cannot modify the server:',
          actions: [
            {
              heading: '1. Graceful Degradation Screen',
              description: 'Inform users that the service is undergoing maintenance instead of showing raw error codes.',
              codeSnippet: 'if (error.statusCode >= 500) {\n  return <MaintenanceBanner message="Our backend is temporarily recovering. Please try again shortly." />;\n}',
            },
            {
              heading: '2. Incident Logging & Telemetry',
              description: 'Log the failing URL, request ID, and timestamp to your error monitoring system (Sentry/Datadog).',
            },
          ],
        },
      },
    ],
  },

  // 10. HTTP 401 & 403 Authentication / Authorization
  {
    id: 'HTTP_AUTH_FAILURE',
    name: 'HTTP 401 Unauthorized or 403 Forbidden',
    category: 'Authentication & Security',
    languages: ['network', 'generic', 'javascript', 'python'],
    description: 'The server rejected the request due to missing, invalid, or expired credentials, or insufficient permissions.',
    match: ({ httpStatusCode, rawText }) => {
      const isAuthStatus = httpStatusCode === 401 || httpStatusCode === 403;
      const match = /401\s+Unauthorized|403\s+Forbidden|JWT expired|token invalid|Access denied|Signature verification failed/i.test(rawText);
      return {
        isMatch: isAuthStatus || match,
        confidence: isAuthStatus || match ? 0.94 : 0,
        matchedKeywords: [httpStatusCode ? `HTTP ${httpStatusCode}` : 'Auth Error'],
        evidenceSummary: 'Detected HTTP authentication or authorization rejection.',
      };
    },
    candidateCauses: [
      {
        id: 'cause_token_expired',
        title: 'Missing or Expired Authorization Token (JWT)',
        explanation: 'The request header Authorization: Bearer <token> was missing, malformed, or the session token has expired.',
        scoreWeight: 0.9,
        suggestedChecks: [
          {
            title: 'Check Token Expiration & Refresh Flow',
            instructions: [
              'Inspect the Bearer token in request headers.',
              'Verify if a token refresh flow should have executed prior to this API call.',
            ],
            reason: 'Expired JWTs receive 401 responses from authenticated REST endpoints.',
            risk: 'low',
          },
        ],
        suggestedRemedies: [
          {
            title: 'Implement Silent Token Refresh Interceptor',
            description: 'Automatically refresh tokens on 401 responses using an HTTP interceptor.',
            codeSnippet: 'apiClient.interceptors.response.use(\n  (res) => res,\n  async (error) => {\n    if (error.response?.status === 401) {\n      const newToken = await refreshToken();\n      error.config.headers.Authorization = `Bearer ${newToken}`;\n      return apiClient(error.config);\n    }\n    return Promise.reject(error);\n  }\n);',
          },
        ],
        unresolvableStrategy: {
          title: 'Session Invalidation & Re-Authentication',
          overview: 'If the token is revoked by the auth provider or the user role was changed upstream:',
          actions: [
            {
              heading: 'Force Re-Authentication',
              description: 'Clear local credentials and navigate user to the login screen.',
              codeSnippet: 'await authStorage.clearToken();\nnavigation.reset({ index: 0, routes: [{ name: "Login" }] });',
            },
          ],
        },
      },
    ],
  },

  // 11. CORS & Web Security Policy
  {
    id: 'CORS_SECURITY_ERROR',
    name: 'CORS or Web Security Policy Violation',
    category: 'CORS & Security Policy',
    languages: ['network', 'javascript', 'generic'],
    description: 'Cross-Origin Resource Sharing (CORS) header missing or mixed-content blocked by browser security.',
    match: ({ rawText }) => {
      const patterns = [
        /Cross-Origin Request Blocked/i,
        /No 'Access-Control-Allow-Origin' header is present/i,
        /CORS header/i,
        /CORS preflight/i,
        /Blocked by CORS policy/i,
        /Mixed Content/i,
      ];
      const match = patterns.find((p) => p.test(rawText));
      return {
        isMatch: Boolean(match),
        confidence: match ? 0.96 : 0,
        matchedKeywords: match ? [match.source] : [],
        evidenceSummary: 'Browser security blocked cross-origin request due to missing CORS headers.',
      };
    },
    candidateCauses: [
      {
        id: 'cause_cors_missing_header',
        title: 'Backend Server Missing "Access-Control-Allow-Origin" Header',
        explanation: 'The frontend application is hosted on a different origin than the API server, and the API server does not send permissible CORS response headers.',
        scoreWeight: 0.95,
        suggestedChecks: [
          {
            title: 'Check Backend CORS Middleware',
            instructions: [
              'Verify that CORS middleware is registered on the backend before route definitions.',
              'Inspect options preflight requests (OPTIONS /api/v1/...).',
            ],
            reason: 'Browsers enforce CORS for security; requests are blocked before JavaScript code can access response data.',
            risk: 'low',
          },
        ],
        suggestedRemedies: [
          {
            title: 'Enable CORS on Backend (Express / Node)',
            description: 'Add the cors middleware to allow requests from your frontend origin.',
            codeSnippet: 'import cors from "cors";\napp.use(cors({\n  origin: ["http://localhost:3000", "http://localhost:8081"],\n  credentials: true,\n}));',
          },
        ],
        unresolvableStrategy: {
          title: 'Development Proxy or Reverse Proxy',
          overview: 'If you do not have permission to modify the third-party backend API headers:',
          actions: [
            {
              heading: 'Configure Dev Server Proxy',
              description: 'Proxy API calls through your local dev server so the browser perceives same-origin requests.',
              codeSnippet: '// package.json or vite.config.js / metro.config.js:\nproxy: {\n  "/api": {\n    target: "https://external-api.com",\n    changeOrigin: true\n  }\n}',
            },
          ],
        },
      },
    ],
  },

  // 12. JSON & Serialization / Deserialization Failure
  {
    id: 'JSON_SERIALIZATION_ERROR',
    name: 'JSON Parsing or Serialization Failure',
    category: 'JSON & Serialization',
    languages: ['javascript', 'python', 'generic'],
    description: 'Failed to parse JSON string or serialize circular object (e.g. HTML error page returned instead of JSON).',
    match: ({ rawText, exceptionType }) => {
      const patterns = [
        /Unexpected token < in JSON at position/i,
        /SyntaxError: JSON.parse/i,
        /JSONDecodeError/i,
        /circular structure to JSON/i,
        /is not valid JSON/i,
      ];
      const match = patterns.find((p) => p.test(rawText));
      return {
        isMatch: Boolean(match) || (exceptionType === 'SyntaxError' && /JSON/i.test(rawText)),
        confidence: match ? 0.95 : 0,
        matchedKeywords: match ? [match.source] : ['JSON'],
        evidenceSummary: 'Encountered JSON parse error or circular reference during serialization.',
      };
    },
    candidateCauses: [
      {
        id: 'cause_html_returned_as_json',
        title: 'Server Returned HTML Error Page Instead of JSON Payload',
        explanation: 'The frontend called response.json() on an endpoint that returned an HTML 404/500 error page from Nginx, Cloudflare, or an error handler.',
        scoreWeight: 0.93,
        suggestedChecks: [
          {
            title: 'Verify Response Content-Type Header',
            instructions: [
              'Check response.headers.get("content-type") before calling response.json().',
              'Inspect raw response text in network tab to see what the server actually returned.',
            ],
            reason: '"Unexpected token <" means the server returned "<!DOCTYPE html>" instead of valid JSON.',
            risk: 'low',
          },
        ],
        suggestedRemedies: [
          {
            title: 'Safe JSON Parsing Wrapper',
            description: 'Check content type before parsing JSON to prevent crashes.',
            codeSnippet: 'const contentType = response.headers.get("content-type");\nif (contentType && contentType.includes("application/json")) {\n  return await response.json();\n} else {\n  const raw = await response.text();\n  throw new Error(`Expected JSON but received: ${raw.slice(0, 100)}`);\n}',
          },
        ],
        unresolvableStrategy: {
          title: 'Upstream Reverse Proxy Error Interceptor',
          overview: 'If an upstream CDN/proxy returns raw HTML when the origin fails:',
          actions: [
            {
              heading: 'Extract Upstream Error Body as Text',
              description: 'Catch the error and log the HTML title to help identify if Cloudflare or Nginx dropped the connection.',
              codeSnippet: 'const body = await res.text();\nconst titleMatch = body.match(/<title>(.*?)<\\/title>/i);\nconst errorMsg = titleMatch ? titleMatch[1] : "Upstream gateway error";',
            },
          ],
        },
      },
    ],
  },

  // 13. React & State Lifecycle Loops
  {
    id: 'REACT_LIFECYCLE_ERROR',
    name: 'React Re-render Loop or Unmounted Component State Update',
    category: 'React & State Lifecycle',
    languages: ['javascript', 'generic'],
    description: 'React component exceeded maximum update depth (infinite loop) or updated state on an unmounted component.',
    match: ({ rawText }) => {
      const patterns = [
        /Too many re-renders/i,
        /Maximum update depth exceeded/i,
        /Cannot update a component while rendering a different component/i,
        /state update on an unmounted component/i,
      ];
      const match = patterns.find((p) => p.test(rawText));
      return {
        isMatch: Boolean(match),
        confidence: match ? 0.96 : 0,
        matchedKeywords: match ? [match.source] : [],
        evidenceSummary: 'Detected React component render loop or lifecycle violation.',
      };
    },
    candidateCauses: [
      {
        id: 'cause_state_update_in_render',
        title: 'State Setter Called Synchronously in Component Body or Missing useEffect Dependencies',
        explanation: 'A useState or dispatch function was called unconditionally during component rendering, creating an infinite render loop.',
        scoreWeight: 0.95,
        suggestedChecks: [
          {
            title: 'Inspect Render Body for Direct Setters',
            instructions: [
              'Ensure state setters (e.g. setCount(count + 1)) are inside callbacks (onClick) or useEffect.',
              'Verify that useEffect does not update a state that is in its own dependency array without conditions.',
            ],
            reason: 'Calling state setters during render immediately triggers another render, causing React to abort with an error.',
            risk: 'low',
          },
        ],
        suggestedRemedies: [
          {
            title: 'Move State Setter into Event Handler or useEffect',
            description: 'Wrap synchronous calls in an event callback or guarded effect.',
            codeSnippet: '// INCORRECT: <Button onPress={setCount(count + 1)} />\n// CORRECT:\n<Button onPress={() => setCount((c) => c + 1)} />\n\n// Or in useEffect:\nuseEffect(() => {\n  if (!initialized) {\n    setInitialized(true);\n  }\n}, [initialized]);',
          },
        ],
        unresolvableStrategy: {
          title: 'Async Cleanup Flag for Unmounted Screens',
          overview: 'If an asynchronous API call completes after the user navigates away from the screen:',
          actions: [
            {
              heading: 'Add IsMounted Flag to useEffect',
              description: 'Prevent state updates if the component has already unmounted.',
              codeSnippet: 'useEffect(() => {\n  let isMounted = true;\n  fetchData().then((data) => {\n    if (isMounted) setState(data);\n  });\n  return () => { isMounted = false; };\n}, []);',
            },
          ],
        },
      },
    ],
  },

  // 14. Module / Package Not Found
  {
    id: 'MODULE_NOT_FOUND',
    name: 'Module or Package Not Found',
    category: 'Dependency & Module Resolution',
    languages: ['javascript', 'python', 'generic'],
    description: 'The runtime cannot resolve an imported library or local file path.',
    match: ({ rawText, exceptionType }) => {
      const patterns = [
        /cannot find module/i,
        /ModuleNotFoundError/i,
        /ImportError/i,
        /No module named/i,
        /MODULE_NOT_FOUND/i,
      ];
      const match = patterns.find((p) => p.test(rawText));
      return {
        isMatch: Boolean(match) || exceptionType === 'ModuleNotFoundError',
        confidence: match ? 0.96 : 0,
        matchedKeywords: match ? [match.source] : ['ModuleNotFoundError'],
        evidenceSummary: 'Module resolution failed during package or relative path import.',
      };
    },
    candidateCauses: [
      {
        id: 'cause_uninstalled_package',
        title: 'Package Not Installed in Current Environment or Path Casing Mismatch',
        explanation: 'The dependency is missing from node_modules / virtual environment, or the relative file path has a typo or incorrect casing.',
        scoreWeight: 0.95,
        suggestedChecks: [
          {
            title: 'Check Dependency in package.json / requirements.txt',
            instructions: [
              'Verify that the package is listed under dependencies.',
              'Run npm install (for Node) or pip install (for Python).',
            ],
            reason: 'Dependencies must be installed in the active environment.',
            risk: 'low',
          },
          {
            title: 'Verify File System Path & Case Sensitivity',
            instructions: [
              'Check relative paths like "./components/Button" for correct case sensitivity.',
              'Linux/CI environments are case-sensitive while macOS is case-insensitive by default.',
            ],
            reason: 'Case-sensitive file systems will fail to resolve files if capitalization differs.',
            risk: 'low',
          },
        ],
        suggestedRemedies: [
          {
            title: 'Install Dependency and Clear Cache',
            description: 'Install missing package and reset bundler cache.',
            codeSnippet: 'npx expo install <package-name>\n# Clear bundler cache:\nnpx expo start -c',
          },
        ],
        unresolvableStrategy: {
          title: 'Lockfile Rebuild & Peer Dependency Resolution',
          overview: 'If peer dependencies or npm version conflicts prevent module resolution:',
          actions: [
            {
              heading: 'Clean Reinstall Dependencies',
              description: 'Delete node_modules and reinstall cleanly with strict lockfile.',
              codeSnippet: 'rm -rf node_modules package-lock.json\nnpm install',
            },
          ],
        },
      },
    ],
  },

  // 15. Database Connection & Authentication Failure
  {
    id: 'DATABASE_FAILURE',
    name: 'Database Connection or Authentication Error',
    category: 'Database & Persistence',
    languages: ['database', 'generic'],
    description: 'Database client failed to establish connection or authenticate with user credentials.',
    match: ({ rawText }) => {
      const patterns = [
        /MongoServerSelectionError/i,
        /SequelizeConnectionRefusedError/i,
        /password authentication failed/i,
        /Access denied for user/i,
        /psycopg2.*OperationalError/i,
        /database.*does not exist/i,
        /UniqueConstraintViolation/i,
        /QueryFailedError/i,
      ];
      const match = patterns.find((p) => p.test(rawText));
      return {
        isMatch: Boolean(match),
        confidence: match ? 0.95 : 0,
        matchedKeywords: match ? [match.source] : [],
        evidenceSummary: 'Database connection failed or credentials were rejected.',
      };
    },
    candidateCauses: [
      {
        id: 'cause_db_credentials_service',
        title: 'Database Daemon Stopped, Invalid DB Credentials, or Schema Constraint Violation',
        explanation: 'The database server is not running, credentials do not match, or a unique constraint was violated on write.',
        scoreWeight: 0.91,
        suggestedChecks: [
          {
            title: 'Check Database Server Status',
            instructions: [
              'Check if the database service or Docker container is active and listening.',
              'Verify DB host, username, password, and port in .env file.',
            ],
            reason: 'Incorrect database connection strings prevent database pool initialization.',
            risk: 'low',
          },
        ],
        suggestedRemedies: [
          {
            title: 'Verify Connection String & Run Migrations',
            description: 'Check DATABASE_URL and run pending migrations.',
            codeSnippet: '# Test connection with psql / mongosh:\npsql "postgresql://user:pass@localhost:5432/mydb"\n# Run pending migrations:\nnpx prisma migrate deploy',
          },
        ],
        unresolvableStrategy: {
          title: 'Connection Pool Resilience & Read Replica Failover',
          overview: 'When the primary database is experiencing connection pool exhaustion or failover:',
          actions: [
            {
              heading: '1. Adjust Pool Timeouts and Connection Limits',
              description: 'Configure maximum connections and idle timeouts in your ORM config.',
              codeSnippet: 'pool: { max: 10, min: 2, acquire: 30000, idle: 10000 }',
            },
            {
              heading: '2. Enable Retry on Connection Failures',
              description: 'Automatically retry initial connection attempts up to 5 times.',
            },
          ],
        },
      },
    ],
  },

  // 16. Permission Denied (EACCES) / File System
  {
    id: 'PERMISSION_DENIED',
    name: 'File System Permission Denied (EACCES) or Missing File (ENOENT)',
    category: 'File System & OS I/O',
    languages: ['generic', 'javascript', 'python'],
    description: 'The operating system denied read/write access or the target file does not exist.',
    match: ({ rawText }) => {
      const match = /EACCES|ENOENT|permission denied|Errno 13.*Permission denied|operation not permitted/i.test(rawText);
      return {
        isMatch: match,
        confidence: match ? 0.95 : 0,
        matchedKeywords: ['EACCES', 'ENOENT'],
        evidenceSummary: 'Operating system file permissions prevented access or file was not found.',
      };
    },
    candidateCauses: [
      {
        id: 'cause_file_permission',
        title: 'Insufficient File Permissions (EACCES) or Missing Path (ENOENT)',
        explanation: 'The running process does not possess permission to read or write the targeted file path, or the directory was not created.',
        scoreWeight: 0.9,
        suggestedChecks: [
          {
            title: 'Verify File Mode & Directory Existence',
            instructions: [
              'Check file ownership and permissions (ls -la path/to/file).',
              'Ensure parent directories are created before attempting to write files.',
            ],
            reason: 'Processes running under non-root users cannot write to root-owned paths.',
            risk: 'medium',
          },
        ],
        suggestedRemedies: [
          {
            title: 'Create Parent Directories Recursively',
            description: 'Use recursive directory creation before writing.',
            codeSnippet: 'import fs from "fs";\nimport path from "path";\nconst dir = path.dirname(filePath);\nif (!fs.existsSync(dir)) {\n  fs.mkdirSync(dir, { recursive: true });\n}',
          },
        ],
        unresolvableStrategy: {
          title: 'Sandboxed Mobile Document Directory',
          overview: 'In React Native / mobile, writing to arbitrary OS root paths is forbidden by the OS sandbox:',
          actions: [
            {
              heading: 'Use Expo FileSystem App Document Storage',
              description: 'Always store files inside the approved application document sandbox.',
              codeSnippet: 'import * as FileSystem from "expo-file-system";\nconst safePath = `${FileSystem.documentDirectory}my_file.txt`;\nawait FileSystem.writeAsStringAsync(safePath, data);',
            },
          ],
        },
      },
    ],
  },

  // 17. Memory / Heap Out of Memory
  {
    id: 'MEMORY_LIMIT_EXCEEDED',
    name: 'Heap Memory Allocation Limit Exceeded',
    category: 'Resource & Memory Limits',
    languages: ['javascript', 'python', 'generic'],
    description: 'The process exceeded the maximum allocated heap size or recursion depth.',
    match: ({ rawText }) => {
      const match = /heap out of memory|JavaScript heap out of memory|MemoryError|Maximum call stack size exceeded|RecursionError/i.test(rawText);
      return {
        isMatch: match,
        confidence: match ? 0.96 : 0,
        matchedKeywords: ['heap out of memory', 'Maximum call stack size exceeded'],
        evidenceSummary: 'Process crashed due to exceeding virtual memory heap or recursion stack limit.',
      };
    },
    candidateCauses: [
      {
        id: 'cause_memory_leak_large_payload',
        title: 'Memory Leak, Infinite Recursion, or Processing Massive Dataset into Memory',
        explanation: 'An infinite recursion loop without base condition, unbounded cache growth, or loading a massive file into memory exceeded the heap limit.',
        scoreWeight: 0.93,
        suggestedChecks: [
          {
            title: 'Check Streaming & Recursive Functions',
            instructions: [
              'Audit recursive functions to ensure a valid terminating base case exists.',
              'Check whether files or large database queries are loaded into memory at once rather than streamed.',
            ],
            reason: 'Streaming processes chunks incrementally rather than accumulating gigabytes in RAM.',
            risk: 'low',
          },
        ],
        suggestedRemedies: [
          {
            title: 'Increase Node Heap Allocation or Stream Data',
            description: 'Increase V8 heap size for build steps or use Node streams for large files.',
            codeSnippet: '# In package.json scripts:\n"build": "NODE_OPTIONS=--max-old-space-size=4096 next build"',
          },
        ],
        unresolvableStrategy: {
          title: 'Server-Side Pagination & Chunked Processing',
          overview: 'If working with large datasets on mobile devices with limited RAM:',
          actions: [
            {
              heading: 'Implement Cursor-Based Pagination',
              description: 'Request 20-50 records per page instead of fetching entire database collections into client memory.',
              codeSnippet: 'const { data } = await api.get(`/items?cursor=${nextCursor}&limit=25`);',
            },
          ],
        },
      },
    ],
  },
];
