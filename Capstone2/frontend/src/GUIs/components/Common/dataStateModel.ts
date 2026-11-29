export type StateVariant = 'error' | 'network' | 'not-found' | 'empty' | 'unauthorized' | 'forbidden' | 'unavailable';
export const stateCopy: Record<StateVariant, { title: string; description: string }> = {
  error: { title: 'Something went wrong', description: "We couldn't retrieve this information. Please try again." },
  network: { title: 'Connection problem', description: 'Please check your connection and try again.' },
  'not-found': { title: 'Page not found', description: "The page you're looking for doesn't exist or may have moved." },
  empty: { title: 'No records yet', description: '' },
  unauthorized: { title: 'Sign in required', description: 'Your session has expired or you need to sign in to continue.' },
  forbidden: { title: 'Access denied', description: "You don't have permission to access this page." },
  unavailable: { title: "This feature isn't available yet", description: 'This feature is currently unavailable. Please check back for updates.' },
};
/** Classify client evidence only; endpoint 404s are never route 404s. */
export function classifyDataError(error: unknown): StateVariant {
  const message = typeof error === 'string' ? error : error instanceof Error ? error.message : '';
  const status = error && typeof error === 'object' && 'status' in error ? Number(error.status) : undefined;
  if (status === 401 || /\b401\b|sign in|session has expired/i.test(message)) return 'unauthorized';
  if (status === 403 || /\b403\b|forbidden|(?:no|without) permission|don.t have permission|does not have.{0,40}permission|required role|access denied/i.test(message)) return 'forbidden';
  if (status === 501 || /\b501\b|feature (?:is (?:currently )?|isn't )?(?:unavailable|available yet)/i.test(message)) return 'unavailable';
  if (status && status >= 500 || /\bHTTP(?: Error)?\s*[: ]\s*5\d\d\b/i.test(message)) return 'error';
  if (/failed to fetch|networkerror|network error|network request failed|load failed|connection problem|check your connection/i.test(message)) return 'network';
  return 'error';
}

export type ReadFailure = { key: string; error: string | null | undefined; impact?: string };
export function countFailureImpacts(failures: ReadFailure[]) {
  return new Set(failures.filter(item => item.error).map(item => item.impact ?? item.key)).size;
}
export function groupReadFailures(failures: ReadFailure[]) {
  const groups = new Map<string, { key: string; variant: StateVariant; resources: string[] }>();
  for (const failure of failures) {
    if (!failure.error) continue;
    const variant = classifyDataError(failure.error);
    // Business/data-validation failures retain a distinct actionable resource context.
    const key = /invalid|incomplete|reconcil|cannot determine|did not confirm/i.test(failure.error) ? `${variant}:${failure.key}` : variant;
    const group = groups.get(key) ?? { key, variant, resources: [] };
    group.resources.push(failure.key); groups.set(key, group);
  }
  return [...groups.values()];
}
export function failureResourceKeys(failures: ReadFailure[], anchor: string) {
  return groupReadFailures(failures).find(group => group.resources.includes(anchor))?.resources ?? [];
}

export const failureContexts = {
  dashboard: ["Couldn't load your dashboard", "Your dashboard data is temporarily unavailable. Please try again."],
  classes: ["Couldn't load classes", "We're unable to retrieve class information right now. Please try again."],
  tuition: ["Couldn't load tuition information", 'Your tuition records are temporarily unavailable. Please try again.'],
  approvals: ["Couldn't load approval requests", "We're unable to retrieve approval requests right now. Please try again."],
  notifications: ["Couldn't load notifications", "Your notifications couldn't be loaded. Please try again."],
  schedule: ["Couldn't load your schedule", "Your schedule couldn't be loaded. Please try again."],
  profile: ["Couldn't load profile information", "Your profile information couldn't be loaded. Please try again."],
  assignments: ["Couldn't load assignments", "Assignment information couldn't be loaded. Please try again."],
  attendance: ["Couldn't load attendance records", "Attendance information couldn't be loaded. Please try again."],
  students: ["Couldn't load student information", "Student information couldn't be loaded. Please try again."],
  accounts: ["Couldn't load account information", "Account information couldn't be loaded. Please try again."],
  subjects: ['Subject information unavailable', 'Subject information is temporarily unavailable. Please try again.'],
  grades: ['Grade information unavailable', 'Grade information is temporarily unavailable. Please try again.'],
  feedback: ["Couldn't load feedback", "Feedback information couldn't be loaded. Please try again."],
  reports: ["Couldn't load report information", "Report information couldn't be loaded. Please try again."],
  settings: ["Couldn't load center settings", "Center settings couldn't be loaded. Please try again."],
} as const;
export type FailureContext = keyof typeof failureContexts;

/** Keep raw diagnostics in caller state/logs; never put exceptions or internal URLs in UI copy. */
export function safeFailureMessage(message?: string) {
  if (!message || /\bHTTP\b|https?:\/\/|exception|stacktrace|\b(?:Error|Stack|SQL|Bad Gateway)\b|\n\s*at\s|Invoices:|Payments:/i.test(message)) return undefined;
  return message;
}
/** Preserve KAN-94's string contract and known failure semantics. */
export function dataError(error: unknown): string {
  const variant = classifyDataError(error);
  if (variant !== 'error') return stateCopy[variant].description;
  const message = error instanceof Error ? error.message : '';
  if (/\b404\b|not found/i.test(message)) return 'This information is unavailable or no longer exists.';
  return 'Unable to load this information. Please try again.';
}

/** Only caller-selected business capabilities count; empty/zero successes remain usable.
 * Initial pending reads without a confirmed failure never imply complete failure. */
export function dashboardUnavailable(resources: { available: boolean; error?: string | null }[]) {
  return resources.length > 0 && resources.every(resource => !resource.available && Boolean(resource.error));
}
/** Prefer actionable identity/permission evidence over a generic server failure. */
export function dashboardFailureMessage(errors: (string | null | undefined)[]) {
  const present = errors.filter((error): error is string => Boolean(error));
  return present.find(error => ['unauthorized', 'forbidden'].includes(classifyDataError(error)))
    ?? present.find(error => classifyDataError(error) === 'network') ?? present[0];
}
