import {
  AnalysisResult,
  ParsedErrorInfo,
  RootCauseCandidate,
  SolutionStep,
  SuggestedRemedy,
  UnresolvableStrategy,
} from '../../domain/types';
import { formatLocation } from '../../utils/formatters';

interface PlaybookEntry {
  steps: (location?: string, exceptionType?: string) => SolutionStep[];
  remedy?: SuggestedRemedy;
  unresolvableStrategy?: UnresolvableStrategy;
}

const PLAYBOOKS: Record<string, PlaybookEntry> = {
  cause_async_state_null: {
    steps: (loc) => [
      {
        stepNumber: 1,
        title: 'Open the crashing line',
        action: loc
          ? `Go to ${loc} and find the object whose property is being read (e.g. user.profile.name or items.map).`
          : 'Locate the expression reading a nested property or calling .map() on a variable.',
      },
      {
        stepNumber: 2,
        title: 'Initialize state with a safe default',
        action: 'Ensure useState or props start with an empty array/object instead of undefined while async data loads.',
        codeOrCommand: 'const [items, setItems] = useState<Item[]>([]);\nconst [user, setUser] = useState<User | null>(null);',
      },
      {
        stepNumber: 3,
        title: 'Add optional chaining (?.) and fallback (??)',
        action: 'Guard property lookups so missing API fields never crash the UI.',
        codeOrCommand: 'const name = user?.profile?.name ?? "Guest";\nconst list = data?.items?.map((x) => x.id) ?? [];',
      },
      {
        stepNumber: 4,
        title: 'Verify the fix',
        action: 'Reload the screen with slow or empty API data.',
        expectedOutcome: 'Component renders loading/empty state cleanly without throwing TypeError.',
      },
    ],
    remedy: {
      title: 'Safe Optional Chaining & Fallback',
      description: 'Guard nested property access and provide a safe default value.',
      codeSnippet: 'const userName = user?.profile?.name ?? "Guest";\nconst items = data?.items?.map((item) => item.id) ?? [];',
    },
  },

  cause_missing_import: {
    steps: (loc) => [
      {
        stepNumber: 1,
        title: 'Check the undefined variable name',
        action: loc
          ? `Open ${loc} and look at the variable or function name flagged in the error message.`
          : 'Check the exact identifier spelling flagged in the ReferenceError.',
      },
      {
        stepNumber: 2,
        title: 'Add or fix the import statement',
        action: 'Verify whether the symbol uses a named export { X } or default export X at the top of the file.',
        codeOrCommand: 'import { targetFunction } from "../utils/targetModule";',
      },
      {
        stepNumber: 3,
        title: 'Verify variable scope & declaration order',
        action: 'If it is a local variable (const/let), declare it above the line where it is used.',
      },
      {
        stepNumber: 4,
        title: 'Verify the fix',
        action: 'Run TypeScript typecheck or reload the app.',
        expectedOutcome: 'Zero ReferenceError or unresolved symbol warnings.',
      },
    ],
    remedy: {
      title: 'Add Missing Import or Declaration',
      description: 'Import the missing module or declare the variable before use.',
      codeSnippet: 'import { missingHelper } from "../utils/helper";',
    },
  },

  cause_python_none_return: {
    steps: (loc) => [
      {
        stepNumber: 1,
        title: 'Find which expression evaluated to None',
        action: loc
          ? `Open ${loc} and check the variable right before the dot (e.g. user.name).`
          : 'Inspect the object right before the attribute call that failed.',
      },
      {
        stepNumber: 2,
        title: 'Check the function or DB query that produced it',
        action: 'Database lookups (e.g. .first(), .get()) and functions without an explicit return statement return None.',
      },
      {
        stepNumber: 3,
        title: 'Add an explicit None guard clause',
        action: 'Check "if obj is not None" before accessing attributes, or return a default fallback.',
        codeOrCommand: 'if user is None:\n    return {"error": "User not found"}, 404\nname = user.get_formatted_name()',
      },
      {
        stepNumber: 4,
        title: 'Verify the fix',
        action: 'Re-run the Python script with a missing/empty input case.',
        expectedOutcome: 'Handled response or default value returned instead of AttributeError.',
      },
    ],
    remedy: {
      title: 'Add None Guard Clause',
      description: 'Validate that the returned object is not None before calling methods on it.',
      codeSnippet: 'if user is not None:\n    result = user.get_formatted_name()\nelse:\n    result = "Guest"',
    },
  },

  cause_missing_dict_key: {
    steps: (loc) => [
      {
        stepNumber: 1,
        title: 'Check the missing dictionary key name',
        action: loc
          ? `Inspect ${loc} and note the key printed after "KeyError:".`
          : 'Note the exact key name shown after "KeyError:".',
      },
      {
        stepNumber: 2,
        title: 'Replace direct bracket lookup with .get()',
        action: 'Use dict.get(key, default) so missing keys return a safe default instead of crashing.',
        codeOrCommand: 'email = payload.get("data", {}).get("email", "")',
      },
      {
        stepNumber: 3,
        title: 'Print incoming keys if the key should exist',
        action: 'Log list(payload.keys()) to check for API spelling differences (e.g. camelCase vs snake_case).',
      },
      {
        stepNumber: 4,
        title: 'Verify the fix',
        action: 'Test again with an incomplete JSON payload.',
        expectedOutcome: 'Code uses fallback value cleanly without raising KeyError.',
      },
    ],
    remedy: {
      title: 'Safe Dictionary Lookup (.get)',
      description: 'Use .get() with a default fallback when reading dynamic dictionaries.',
      codeSnippet: 'value = payload.get("expected_key", "default_value")',
    },
  },

  cause_syntax_mismatch: {
    steps: (loc) => [
      {
        stepNumber: 1,
        title: 'Jump to the reported line and the line above it',
        action: loc
          ? `Open ${loc} (syntax errors often originate 1 line above the reported line).`
          : 'Check the reported file and the line immediately above it.',
      },
      {
        stepNumber: 2,
        title: 'Fix unclosed brackets, quotes, or JSX tags',
        action: 'Check for missing ")", "}", "]", unclosed quotes, extra commas in JSON, or unclosed JSX elements.',
      },
      {
        stepNumber: 3,
        title: 'Run the formatter / linter automatically',
        action: 'Let ESLint or Flake8 highlight the exact syntax token.',
        codeOrCommand: 'npx eslint --fix src/',
      },
      {
        stepNumber: 4,
        title: 'Verify the fix',
        action: 'Re-run your bundler or interpreter.',
        expectedOutcome: 'Code compiles and parses cleanly with zero SyntaxError.',
      },
    ],
    remedy: {
      title: 'Auto-Locate & Fix Syntax',
      description: 'Run linter/typechecker to pinpoint mismatched tokens or unclosed tags.',
      codeSnippet: 'npx tsc --noEmit\nnpx eslint --fix src/',
    },
  },

  cause_missing_promise_catch: {
    steps: (loc) => [
      {
        stepNumber: 1,
        title: 'Locate the unguarded await / Promise call',
        action: loc
          ? `Open ${loc} and find the async function or .then() call.`
          : 'Find the async operation executing without error handling.',
      },
      {
        stepNumber: 2,
        title: 'Wrap the async call in try / catch',
        action: 'Handle rejected promises gracefully and show a user-friendly message.',
        codeOrCommand: 'try {\n  const data = await fetchUser();\n  setData(data);\n} catch (err) {\n  setError("Failed to load data. Please retry.");\n}',
      },
      {
        stepNumber: 3,
        title: 'Add .catch() on standalone Promise chains',
        action: 'If using .then(), always append .catch((err) => handleError(err)).',
      },
      {
        stepNumber: 4,
        title: 'Verify the fix',
        action: 'Trigger a failed network call and observe behavior.',
        expectedOutcome: 'App displays inline error message instead of crashing with UnhandledPromiseRejection.',
      },
    ],
    remedy: {
      title: 'Wrap Async Logic in Try/Catch',
      description: 'Catch rejected promises and update UI error state safely.',
      codeSnippet: 'try {\n  const res = await fetchUserProfile(id);\n  setUser(res);\n} catch (error) {\n  setError("Unable to load profile.");\n}',
    },
  },

  cause_server_offline: {
    steps: () => [
      {
        stepNumber: 1,
        title: 'Verify the backend server is running',
        action: 'Make sure your API server or Docker container is started and listening on the expected port.',
        codeOrCommand: 'curl -I http://localhost:8080/health',
      },
      {
        stepNumber: 2,
        title: 'Fix localhost URL for mobile devices/emulators',
        action: 'On Android Emulator, "localhost" points to the phone itself—use 10.0.2.2 or your computer LAN IP instead.',
        codeOrCommand: 'const API_URL = Platform.OS === "android" ? "http://10.0.2.2:8080" : "http://localhost:8080";',
      },
      {
        stepNumber: 3,
        title: 'Check firewall & protocol (http vs https)',
        action: 'Ensure local dev servers use http:// (not https:// without SSL) and port is open on local Wi-Fi.',
      },
      {
        stepNumber: 4,
        title: 'Verify the fix',
        action: 'Retry the network request from the app.',
        expectedOutcome: 'Server responds with HTTP 200 OK instead of ECONNREFUSED.',
      },
    ],
    remedy: {
      title: 'Platform-Safe API Base URL',
      description: 'Map Android emulator traffic to host loopback 10.0.2.2 automatically.',
      codeSnippet: 'const API_BASE = Platform.select({\n  android: "http://10.0.2.2:8080",\n  default: "http://localhost:8080",\n});',
    },
  },

  cause_invalid_client_request: {
    steps: () => [
      {
        stepNumber: 1,
        title: 'Verify the endpoint URL & HTTP method',
        action: 'Check for typos in the route path (404) or wrong method (GET vs POST) against backend routes.',
      },
      {
        stepNumber: 2,
        title: 'Check request headers and JSON body',
        action: 'Ensure Content-Type: application/json is set and all required fields match server validation (400/422).',
        codeOrCommand: 'fetch("/api/v1/users", {\n  method: "POST",\n  headers: { "Content-Type": "application/json" },\n  body: JSON.stringify({ email, name }),\n});',
      },
      {
        stepNumber: 3,
        title: 'Handle 429 rate limits if present',
        action: 'Debounce rapid user clicks or honor the Retry-After header before retrying.',
      },
      {
        stepNumber: 4,
        title: 'Verify the fix',
        action: 'Re-send the request and inspect HTTP status.',
        expectedOutcome: 'Endpoint returns 200/201 success response.',
      },
    ],
    remedy: {
      title: 'Validate Payload & Content-Type',
      description: 'Send explicit JSON headers and validated required fields.',
      codeSnippet: 'await fetch(url, {\n  method: "POST",\n  headers: { "Content-Type": "application/json" },\n  body: JSON.stringify(validatedPayload),\n});',
    },
  },

  cause_upstream_server_crash: {
    steps: () => [
      {
        stepNumber: 1,
        title: 'Inspect the backend server logs',
        action: 'HTTP 500/502/503/504 happens on the server—check your server console or container logs at the crash timestamp.',
        codeOrCommand: 'docker logs --tail 50 api-container',
      },
      {
        stepNumber: 2,
        title: 'Check upstream services & database health',
        action: 'Verify the backend can connect to its database and environment variables are loaded on the server.',
      },
      {
        stepNumber: 3,
        title: 'Add client request timeout & fallback UI',
        action: 'Use AbortController on the client so the app never freezes waiting on a failing gateway.',
        codeOrCommand: 'const controller = new AbortController();\nsetTimeout(() => controller.abort(), 8000);\nawait fetch(url, { signal: controller.signal });',
      },
      {
        stepNumber: 4,
        title: 'Verify the fix',
        action: 'Fix/restart the server endpoint and re-test.',
        expectedOutcome: 'Server returns 2xx, or client cleanly shows retry screen on failure.',
      },
    ],
    remedy: {
      title: 'Client Timeout + Server Health Check',
      description: 'Prevent hanging requests with AbortController while fixing the backend trace.',
      codeSnippet: 'const controller = new AbortController();\nconst timer = setTimeout(() => controller.abort(), 8000);\nconst res = await fetch(url, { signal: controller.signal });\nclearTimeout(timer);',
    },
  },

  cause_token_expired: {
    steps: () => [
      {
        stepNumber: 1,
        title: 'Check Authorization header format',
        action: 'Ensure the header is sent exactly as "Authorization: Bearer <token>" without extra quotes or "undefined".',
      },
      {
        stepNumber: 2,
        title: 'Check token expiration (JWT exp claim)',
        action: 'If the session token expired (401), call your refresh-token endpoint or prompt re-login.',
        codeOrCommand: 'if (response.status === 401) {\n  const newToken = await refreshAccessToken();\n  // retry request with Bearer ${newToken}\n}',
      },
      {
        stepNumber: 3,
        title: 'Verify user role permissions (403 Forbidden)',
        action: 'For 403 errors, confirm the logged-in user role has permission for that endpoint.',
      },
      {
        stepNumber: 4,
        title: 'Verify the fix',
        action: 'Sign in again or refresh token and re-call the API.',
        expectedOutcome: 'Authenticated request succeeds with HTTP 200.',
      },
    ],
    remedy: {
      title: 'Auto-Refresh Token on 401',
      description: 'Refresh the access token or redirect to Login when 401 is returned.',
      codeSnippet: 'if (res.status === 401) {\n  const token = await authService.refreshToken();\n  headers.Authorization = `Bearer ${token}`;\n}',
    },
  },

  cause_cors_missing_header: {
    steps: () => [
      {
        stepNumber: 1,
        title: 'Confirm CORS is configured on the API server',
        action: 'Browsers block cross-origin responses unless the backend explicitly returns Access-Control-Allow-Origin.',
      },
      {
        stepNumber: 2,
        title: 'Enable CORS middleware before routes',
        action: 'Register cors() on your Express/FastAPI backend with your frontend URL in the allowed origins list.',
        codeOrCommand: 'import cors from "cors";\napp.use(cors({ origin: ["http://localhost:8081", "http://localhost:3000"], credentials: true }));',
      },
      {
        stepNumber: 3,
        title: 'Ensure preflight OPTIONS requests succeed',
        action: 'Verify the server handles HTTP OPTIONS requests with status 200/204 and allows Authorization/Content-Type headers.',
      },
      {
        stepNumber: 4,
        title: 'Verify the fix',
        action: 'Hard-refresh the browser and inspect the Network tab.',
        expectedOutcome: 'Response includes Access-Control-Allow-Origin and data loads cleanly.',
      },
    ],
    remedy: {
      title: 'Enable CORS Middleware on Server',
      description: 'Allow your frontend origin in backend CORS configuration.',
      codeSnippet: 'app.use(cors({\n  origin: ["http://localhost:3000", "http://localhost:8081"],\n  credentials: true,\n}));',
    },
  },

  cause_html_returned_as_json: {
    steps: () => [
      {
        stepNumber: 1,
        title: 'Check what the server actually returned',
        action: '"Unexpected token <" means the server sent an HTML page (<!DOCTYPE html>) instead of JSON—usually a 404/500 error page.',
      },
      {
        stepNumber: 2,
        title: 'Check response.ok & Content-Type before .json()',
        action: 'Validate that status is 2xx and header includes application/json before parsing.',
        codeOrCommand: 'if (!res.ok) throw new Error(`HTTP ${res.status}`);\nconst type = res.headers.get("content-type") || "";\nif (!type.includes("application/json")) throw new Error(await res.text());\nreturn await res.json();',
      },
      {
        stepNumber: 3,
        title: 'Verify the API URL path',
        action: 'Make sure the URL points to the backend JSON route (e.g. /api/v1/...) and not an HTML webpage route.',
      },
      {
        stepNumber: 4,
        title: 'Verify the fix',
        action: 'Re-run the API call.',
        expectedOutcome: 'Valid JSON parses cleanly, or real HTTP error message is surfaced.',
      },
    ],
    remedy: {
      title: 'Guard JSON.parse with Content-Type Check',
      description: 'Verify status and JSON content-type before calling response.json().',
      codeSnippet: 'const contentType = res.headers.get("content-type") || "";\nif (!res.ok || !contentType.includes("application/json")) {\n  throw new Error(`Invalid response (${res.status}): ${await res.text()}`);\n}\nreturn await res.json();',
    },
  },

  cause_state_update_in_render: {
    steps: (loc) => [
      {
        stepNumber: 1,
        title: 'Locate the state setter triggering the loop',
        action: loc
          ? `Open ${loc} and look for setState / setX(...) called outside an event handler or useEffect.`
          : 'Find setState calls running directly inside the component body or JSX prop.',
      },
      {
        stepNumber: 2,
        title: 'Wrap onPress / onClick setters in arrow functions',
        action: 'Never write onPress={setCount(1)} (runs immediately on render); use onPress={() => setCount(1)}.',
        codeOrCommand: '// Wrong: <Button onPress={setOpen(true)} />\n// Right:\n<Button onPress={() => setOpen(true)} />',
      },
      {
        stepNumber: 3,
        title: 'Fix infinite useEffect dependency loops',
        action: 'Ensure useEffect does not unconditionally update a value listed in its own dependency array.',
      },
      {
        stepNumber: 4,
        title: 'Verify the fix',
        action: 'Reload the screen.',
        expectedOutcome: 'Component renders once cleanly with zero "Too many re-renders" error.',
      },
    ],
    remedy: {
      title: 'Defer State Update to Handler / Guarded Effect',
      description: 'Wrap setter in callback function and guard useEffect transitions.',
      codeSnippet: '<Button onPress={() => setCount((c) => c + 1)} />',
    },
  },

  cause_uninstalled_package: {
    steps: () => [
      {
        stepNumber: 1,
        title: 'Check if it is a package or a local file path',
        action: 'Names like "axios" are npm/pip packages; paths starting with "./" or "../" are local files.',
      },
      {
        stepNumber: 2,
        title: 'Install missing package (or check exact file path)',
        action: 'Install the dependency in the active environment and ensure exact file/folder capitalization matches.',
        codeOrCommand: 'npm install <package-name>\n# or for Expo:\nnpx expo install <package-name>\n# or for Python:\npip install <package-name>',
      },
      {
        stepNumber: 3,
        title: 'Reset bundler cache & restart dev server',
        action: 'Bundlers cache resolved paths—clear cache after installing packages.',
        codeOrCommand: 'npx expo start -c',
      },
      {
        stepNumber: 4,
        title: 'Verify the fix',
        action: 'Restart app/script.',
        expectedOutcome: 'Module imports successfully with zero resolution errors.',
      },
    ],
    remedy: {
      title: 'Install Missing Package & Clear Cache',
      description: 'Install the required package and restart the bundler with cache cleared.',
      codeSnippet: 'npx expo install <package-name>\nnpx expo start -c',
    },
  },

  cause_db_credentials_service: {
    steps: () => [
      {
        stepNumber: 1,
        title: 'Verify the database server is running',
        action: 'Start your PostgreSQL, MySQL, MongoDB, or Docker DB service if it is stopped.',
        codeOrCommand: 'docker ps | grep -E "postgres|mongo|mysql"',
      },
      {
        stepNumber: 2,
        title: 'Verify DATABASE_URL / credentials in .env',
        action: 'Check host, port, username, password, and database name match the running database instance.',
      },
      {
        stepNumber: 3,
        title: 'Run pending schema migrations (if table/DB missing)',
        action: 'Ensure target database and tables exist before running queries.',
        codeOrCommand: 'npx prisma migrate deploy',
      },
      {
        stepNumber: 4,
        title: 'Verify the fix',
        action: 'Test connection and restart backend.',
        expectedOutcome: 'Database pool connects cleanly without auth or connection errors.',
      },
    ],
    remedy: {
      title: 'Check DB Service & Connection String',
      description: 'Confirm DB daemon status, .env credentials, and run migrations.',
      codeSnippet: 'psql "$DATABASE_URL" -c "SELECT 1;"\nnpx prisma migrate deploy',
    },
  },

  cause_file_permission: {
    steps: () => [
      {
        stepNumber: 1,
        title: 'Check whether the file/folder exists and its permissions',
        action: 'Inspect path permissions (EACCES) or verify the parent directory exists (ENOENT).',
        codeOrCommand: 'ls -la <target-path>',
      },
      {
        stepNumber: 2,
        title: 'Create missing directories safely before writing',
        action: 'Use recursive directory creation or write inside the app-permitted workspace/document directory.',
        codeOrCommand: 'fs.mkdirSync(path.dirname(filePath), { recursive: true });',
      },
      {
        stepNumber: 3,
        title: 'Fix permissions if running locally on macOS/Linux',
        action: 'Ensure your app user owns the directory rather than writing to system root folders (/var, /usr).',
      },
      {
        stepNumber: 4,
        title: 'Verify the fix',
        action: 'Re-run the file operation.',
        expectedOutcome: 'File reads/writes succeed without EACCES or ENOENT.',
      },
    ],
    remedy: {
      title: 'Ensure Parent Directory Exists',
      description: 'Create missing parent directories recursively before writing files.',
      codeSnippet: 'const dir = path.dirname(filePath);\nif (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });',
    },
  },

  cause_memory_leak_large_payload: {
    steps: () => [
      {
        stepNumber: 1,
        title: 'Check for infinite loops or recursive functions',
        action: 'For "Maximum call stack size exceeded" / RecursionError, add or fix the base stopping condition.',
      },
      {
        stepNumber: 2,
        title: 'Process large data in streams/pages instead of all at once',
        action: 'Paginate database/API queries (e.g. 25–50 items per page) instead of loading megabytes into RAM.',
        codeOrCommand: 'const { data } = await api.get("/items?limit=25&page=1");',
      },
      {
        stepNumber: 3,
        title: 'Increase Node build heap memory (if build step crashed)',
        action: 'Allocate larger heap memory for heavy TypeScript/Next/Metro builds.',
        codeOrCommand: 'NODE_OPTIONS="--max-old-space-size=4096" npm run build',
      },
      {
        stepNumber: 4,
        title: 'Verify the fix',
        action: 'Re-run the process and watch memory stability.',
        expectedOutcome: 'Task completes smoothly without heap or stack overflow crashes.',
      },
    ],
    remedy: {
      title: 'Paginate Payloads / Bump Build Heap',
      description: 'Chunk large lists or allocate additional build memory.',
      codeSnippet: 'NODE_OPTIONS="--max-old-space-size=4096" npm run build',
    },
  },
};

const ML_CATEGORY_TO_PLAYBOOK: Record<string, string> = {
  'Authentication / Security': 'cause_token_expired',
  'Authentication & Security': 'cause_token_expired',
  'Data Structure / KeyError': 'cause_missing_dict_key',
  'Database / Persistence': 'cause_db_credentials_service',
  'Database & Persistence': 'cause_db_credentials_service',
  'Dependency / Environment': 'cause_uninstalled_package',
  'Dependency & Module Resolution': 'cause_uninstalled_package',
  'Network / Infrastructure': 'cause_server_offline',
  'Resource / Memory': 'cause_memory_leak_large_payload',
  'Resource & Memory Limits': 'cause_memory_leak_large_payload',
  'Runtime / Type Error': 'cause_async_state_null',
  'Scope / Reference Error': 'cause_missing_import',
  'Python Runtime Error': 'cause_python_none_return',
  'Syntax & Build Error': 'cause_syntax_mismatch',
  'Asynchronous & Promise Error': 'cause_missing_promise_catch',
  'HTTP Client Error (4xx)': 'cause_invalid_client_request',
  'HTTP Server & Gateway Error (5xx)': 'cause_upstream_server_crash',
  'CORS & Security Policy': 'cause_cors_missing_header',
  'JSON & Serialization': 'cause_html_returned_as_json',
  'React & State Lifecycle': 'cause_state_update_in_render',
  'File System & OS I/O': 'cause_file_permission',
};

export function getPlaybookForCategory(category: string): PlaybookEntry | undefined {
  const playbookId = ML_CATEGORY_TO_PLAYBOOK[category];
  return playbookId ? PLAYBOOKS[playbookId] : undefined;
}

export function buildSolutionStepsForCandidate(
  candidate: RootCauseCandidate,
  parsedInfo: ParsedErrorInfo,
  category?: string
): SolutionStep[] {
  if (candidate.solutionSteps && candidate.solutionSteps.length > 0) {
    return candidate.solutionSteps;
  }

  const location = formatLocation(parsedInfo.rootFile, parsedInfo.rootLine) || undefined;
  const directPlaybook = PLAYBOOKS[candidate.id];
  if (directPlaybook) {
    return directPlaybook.steps(location, parsedInfo.exceptionType);
  }

  const categoryPlaybook =
    getPlaybookForCategory(candidate.title) || (category ? getPlaybookForCategory(category) : undefined);
  if (categoryPlaybook) {
    return categoryPlaybook.steps(location, parsedInfo.exceptionType);
  }

  // Dynamic fallback solution steps for completely unrecognized custom errors
  const errName = parsedInfo.exceptionType || 'Error';
  const topFn = parsedInfo.stackFrames[0]?.functionName;

  const dynamicSteps: SolutionStep[] = [
    {
      stepNumber: 1,
      title: `Inspect the failing location${location ? ` (${location})` : ''}`,
      action: location
        ? `Open ${location}${topFn ? ` inside "${topFn}"` : ''} and inspect all inputs and variables right before "${errName}" was thrown.`
        : `Locate where "${errName}" is thrown in your source code and inspect the input values passed into that block.`,
    },
    {
      stepNumber: 2,
      title: 'Validate inputs & handle the error explicitly',
      action: 'Wrap the risky operation in try/catch and validate preconditions before executing.',
      codeOrCommand: `try {\n  // Check inputs at ${location || 'failing function'}\n} catch (error) {\n  console.error("${errName} handled:", error);\n  // Return safe fallback or user message\n}`,
    },
    {
      stepNumber: 3,
      title: 'Log structured context if reproducible intermittently',
      action: 'Temporarily log the input payload/state right before the call so you can confirm what unexpected value triggered the crash.',
    },
    {
      stepNumber: 4,
      title: 'Verify the fix',
      action: 'Replay the failing action with both valid and invalid/empty inputs.',
      expectedOutcome: `App handles edge cases cleanly and ${errName} no longer crashes execution.`,
    },
  ];

  return dynamicSteps;
}

export function ensureResultHasSolutionSteps(result: AnalysisResult): SolutionStep[] {
  const topCandidate = result.candidates[0];
  if (!topCandidate) {
    return buildSolutionStepsForCandidate(
      {
        id: 'fallback',
        title: result.category,
        explanation: result.summary,
        evidence: [],
        suggestedChecks: [],
      },
      result.parsedInfo,
      result.category
    );
  }
  return buildSolutionStepsForCandidate(topCandidate, result.parsedInfo, result.category);
}
