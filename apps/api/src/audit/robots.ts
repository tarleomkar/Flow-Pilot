import { CRAWLER_USER_AGENT } from './constants.js';

/**
 * One robots.txt user-agent group.
 */
export type RobotsGroup = {
  readonly agents: readonly string[];
  readonly allows: readonly string[];
  readonly disallows: readonly string[];
};

/**
 * Parsed robots.txt rules.
 */
export type RobotsRules = {
  readonly groups: readonly RobotsGroup[];
  readonly sitemaps: readonly string[];
};

/**
 * Parses a robots.txt body into allow and disallow groups.
 *
 * @param body - robots.txt text.
 * @returns Parsed rules.
 */
export const parseRobotsTxt = (body: string): RobotsRules => {
  const groups: Array<{
    agents: string[];
    allows: string[];
    disallows: string[];
  }> = [];
  const sitemaps: string[] = [];
  let current: {
    agents: string[];
    allows: string[];
    disallows: string[];
  } | null = null;
  let sawRule = false;

  for (const rawLine of body.split(/\r?\n/)) {
    const line = rawLine.replace(/#.*$/, '').trim();
    if (!line) {
      continue;
    }

    const separator = line.indexOf(':');
    if (separator === -1) {
      continue;
    }

    const field = line.slice(0, separator).trim().toLowerCase();
    const value = line.slice(separator + 1).trim();

    if (field === 'sitemap' && value) {
      sitemaps.push(value);
      continue;
    }

    if (field === 'user-agent') {
      if (!current || sawRule) {
        current = { agents: [], allows: [], disallows: [] };
        groups.push(current);
        sawRule = false;
      }
      current.agents.push(value.toLowerCase());
      continue;
    }

    if (!current) {
      continue;
    }

    if (field === 'allow') {
      current.allows.push(value);
      sawRule = true;
    }

    if (field === 'disallow') {
      current.disallows.push(value);
      sawRule = true;
    }
  }

  return { groups, sitemaps };
};

const matchesAgent = (ruleAgent: string, userAgent: string): boolean => {
  if (ruleAgent === '*') {
    return true;
  }

  return userAgent.toLowerCase().includes(ruleAgent);
};

const pathMatches = (rulePath: string, pathname: string): boolean => {
  if (rulePath === '') {
    return false;
  }

  return pathname.startsWith(rulePath);
};

/**
 * Returns whether robots.txt allows the crawler to fetch a path.
 *
 * @param rules - Parsed robots.txt, or null when the file is missing.
 * @param pathname - URL path to check.
 * @param userAgent - Crawler user agent.
 * @returns True when the path may be fetched.
 */
export const isAllowedByRobots = (
  rules: RobotsRules | null,
  pathname: string,
  userAgent: string = CRAWLER_USER_AGENT,
): boolean => {
  if (!rules || rules.groups.length === 0) {
    return true;
  }

  const specific = rules.groups.filter((group) =>
    group.agents.some(
      (agent) => agent !== '*' && matchesAgent(agent, userAgent),
    ),
  );
  const wildcard = rules.groups.filter((group) => group.agents.includes('*'));
  const applicable = specific.length > 0 ? specific : wildcard;

  if (applicable.length === 0) {
    return true;
  }

  let bestAllow = -1;
  let bestDisallow = -1;

  for (const group of applicable) {
    for (const allow of group.allows) {
      if (pathMatches(allow, pathname)) {
        bestAllow = Math.max(bestAllow, allow.length);
      }
    }
    for (const disallow of group.disallows) {
      if (pathMatches(disallow, pathname)) {
        bestDisallow = Math.max(bestDisallow, disallow.length);
      }
    }
  }

  if (bestDisallow === -1) {
    return true;
  }

  return bestAllow >= bestDisallow;
};
