import { ParsedErrorInfo } from '../domain/types';

/**
 * Strips machine/environment prefixes from file paths
 * e.g. /Users/adityaverma/Drive/A/Web Development/ErrorDeubgApp/src/components/UserList.tsx -> src/components/UserList.tsx
 */
export function cleanFilePath(filePath?: string): string {
  if (!filePath) return '';
  const normalized = filePath.replace(/\\/g, '/');

  // Check common project relative anchors
  const projectAnchors = ['/src/', '/apps/', '/packages/', '/app/', '/lib/', '/tests/'];
  for (const anchor of projectAnchors) {
    const idx = normalized.indexOf(anchor);
    if (idx !== -1) {
      return normalized.substring(idx + 1);
    }
  }

  // If starts with node_modules
  const nodeIdx = normalized.indexOf('node_modules/');
  if (nodeIdx !== -1) {
    return normalized.substring(nodeIdx);
  }

  // Strip standard unix home /Users/... or /home/...
  const userMatch = normalized.match(/^(?:\/Users\/[^\/]+|\/home\/[^\/]+|[A-Za-z]:\/Users\/[^\/]+)\/(.*)$/);
  if (userMatch && userMatch[1]) {
    // If still long, take the last 2-3 segments
    const subParts = userMatch[1].split('/');
    if (subParts.length > 3) {
      return subParts.slice(-3).join('/');
    }
    return userMatch[1];
  }

  // Otherwise, if too long, take last 2 components
  const parts = normalized.split('/').filter(Boolean);
  if (parts.length > 2) {
    return parts.slice(-2).join('/');
  }

  return normalized;
}

/**
 * Strips machine/environment prefixes from any file paths embedded inside prose or messages
 */
export function cleanEmbeddedPaths(text?: string): string {
  if (!text) return '';
  return text.replace(
    /(?:(?:\/Users\/[^\s\/]+|\/home\/[^\s\/]+|[A-Za-z]:\/Users\/[^\s\/]+)\/(?:[^\s\/]+\/)*)([^\s:)]+)/g,
    (match) => cleanFilePath(match)
  );
}

/**
 * Returns formatted location e.g. "UserList.tsx:42" or "src/components/UserList.tsx:42:15"
 */
export function formatLocation(
  filePath?: string,
  lineNumber?: number,
  columnNumber?: number
): string {
  const cleaned = cleanFilePath(filePath);
  if (!cleaned) return '';
  if (lineNumber && columnNumber) {
    return `${cleaned}:${lineNumber}:${columnNumber}`;
  }
  if (lineNumber) {
    return `${cleaned}:${lineNumber}`;
  }
  return cleaned;
}

/**
 * Generates a clean, developer-friendly headline for error cards and reports
 */
export function extractErrorHeadline(
  parsedInfo: ParsedErrorInfo,
  fallbackTitle: string = 'Runtime Error'
): string {
  if (parsedInfo.exceptionType && parsedInfo.message) {
    const cleanMsg = cleanEmbeddedPaths(parsedInfo.message.trim());
    const shortMsg = cleanMsg.length > 80 ? `${cleanMsg.slice(0, 77)}...` : cleanMsg;
    return `${parsedInfo.exceptionType}: ${shortMsg}`;
  }

  if (parsedInfo.exceptionType) {
    return parsedInfo.exceptionType;
  }

  if (parsedInfo.message) {
    const cleanMsg = cleanEmbeddedPaths(parsedInfo.message.trim());
    return cleanMsg.length > 80 ? `${cleanMsg.slice(0, 77)}...` : cleanMsg;
  }

  return cleanEmbeddedPaths(fallbackTitle);
}

/**
 * Human-readable relative time (e.g., "Just now", "5m ago", "Yesterday")
 */
export function formatTimeAgo(isoDate: string): string {
  try {
    const date = new Date(isoDate);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    if (isNaN(diffMs) || diffMs < 0) return date.toLocaleDateString();

    const diffMins = Math.floor(diffMs / (1000 * 60));
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;

    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}h ago`;

    const diffDays = Math.floor(diffHours / 24);
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays}d ago`;

    return date.toLocaleDateString();
  } catch {
    return isoDate;
  }
}
