import type {
  SearchCategory,
  SearchFilterTab,
  SearchIndexItem,
} from "@/types";

export type HighlightRange = [number, number];

export interface MatchedSnippet {
  text: string;
  ranges: HighlightRange[];
}

export interface SearchResult {
  item: SearchIndexItem;
  score: number;
  titleRanges: HighlightRange[];
  subtitleRanges: HighlightRange[];
  matchedLineItem?: MatchedSnippet;
}

export interface SearchResultGroup {
  category: SearchCategory;
  items: SearchResult[];
  totalInGroup: number;
}

interface TextMatch {
  score: number;
  ranges: HighlightRange[];
}

const FIELD_WEIGHTS = {
  primary: 1.0,
  secondary: 0.85,
  meta: 0.65,
  lineItems: 0.6,
  notes: 0.45,
} as const;

const BOUNDARY_CHARS = new Set([" ", "-", "_", ".", "/", ",", "(", ")", "·", ":"]);

function isBoundaryChar(ch: string | undefined): boolean {
  return !ch || BOUNDARY_CHARS.has(ch);
}

/** Merge overlapping or adjacent [start, end) ranges and clamp to text bounds. */
export function mergeRanges(
  ranges: HighlightRange[],
  maxLength?: number
): HighlightRange[] {
  if (ranges.length === 0) return [];

  const normalized = ranges
    .map(([start, end]): HighlightRange => {
      const clampedStart = Math.max(0, start);
      const clampedEnd =
        maxLength !== undefined ? Math.min(maxLength, end) : end;
      return [clampedStart, clampedEnd];
    })
    .filter(([start, end]) => end > start)
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]);

  if (normalized.length === 0) return [];

  const merged: HighlightRange[] = [normalized[0]];
  for (let i = 1; i < normalized.length; i++) {
    const prev = merged[merged.length - 1];
    const curr = normalized[i];
    if (curr[0] <= prev[1]) {
      prev[1] = Math.max(prev[1], curr[1]);
    } else {
      merged.push([curr[0], curr[1]]);
    }
  }
  return merged;
}

/** Optimal string alignment (Damerau-Levenshtein) distance with early exit over maxDist. */
function damerauLevenshtein(a: string, b: string, maxDist: number): number {
  const lenA = a.length;
  const lenB = b.length;
  if (Math.abs(lenA - lenB) > maxDist) return maxDist + 1;
  if (a === b) return 0;

  const dp: number[][] = Array.from({ length: lenA + 1 }, () =>
    new Array<number>(lenB + 1).fill(0)
  );

  for (let i = 0; i <= lenA; i++) dp[i][0] = i;
  for (let j = 0; j <= lenB; j++) dp[0][j] = j;

  for (let i = 1; i <= lenA; i++) {
    let rowMin = maxDist + 1;
    for (let j = 1; j <= lenB; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );

      if (
        i > 1 &&
        j > 1 &&
        a[i - 1] === b[j - 2] &&
        a[i - 2] === b[j - 1]
      ) {
        val = Math.min(val, dp[i - 2][j - 2] + 1);
      }

      dp[i][j] = val;
      if (val < rowMin) rowMin = val;
    }
    if (rowMin > maxDist) return maxDist + 1;
  }

  return dp[lenA][lenB];
}

function findBestSubsequence(q: string, t: string): TextMatch | null {
  if (q.length < 2 || q.length > t.length) return null;

  let bestScore = -1;
  let bestIndices: number[] | null = null;

  const firstChar = q[0];
  let startSearch = 0;

  while (startSearch <= t.length - q.length) {
    const startIdx = t.indexOf(firstChar, startSearch);
    if (startIdx === -1) break;
    startSearch = startIdx + 1;

    const indices: number[] = [startIdx];
    let qi = 1;
    let ti = startIdx + 1;

    while (qi < q.length && ti < t.length) {
      if (t[ti] === q[qi]) {
        indices.push(ti);
        qi++;
      }
      ti++;
    }

    if (qi !== q.length) continue;

    const first = indices[0];
    const last = indices[indices.length - 1];
    const span = last - first + 1;
    const density = q.length / span;

    // Reject overly scattered accidental subsequence matches in long text
    if (q.length >= 3 && (span > q.length * 3 + 4 || density < 0.34)) {
      continue;
    }
    if (q.length === 2 && span > 6) {
      continue;
    }

    let contiguousRuns = 0;
    let boundaryHits = isBoundaryChar(t[first - 1]) ? 1 : 0;

    for (let i = 1; i < indices.length; i++) {
      if (indices[i] === indices[i - 1] + 1) {
        contiguousRuns++;
      }
      if (isBoundaryChar(t[indices[i] - 1])) {
        boundaryHits++;
      }
    }

    const score =
      44 +
      density * 16 +
      (contiguousRuns / Math.max(1, q.length - 1)) * 8 +
      (boundaryHits / q.length) * 8;

    if (score > bestScore) {
      bestScore = score;
      bestIndices = indices;
    }
  }

  if (!bestIndices || bestScore < 0) return null;

  const rawRanges: HighlightRange[] = bestIndices.map((idx) => [idx, idx + 1]);
  return {
    score: Math.min(69, bestScore),
    ranges: mergeRanges(rawRanges, t.length),
  };
}

function findTypoMatch(q: string, t: string): TextMatch | null {
  // Never fuzz pure numbers (e.g. searching "8000" shouldn't match "6000")
  if (q.length < 3 || /^\d+$/.test(q)) return null;

  const maxDist = q.length >= 6 ? 2 : 1;
  const tokenRegex = /[a-z0-9]+/gi;
  let match: RegExpExecArray | null;
  let best: TextMatch | null = null;

  while ((match = tokenRegex.exec(t)) !== null) {
    const word = match[0];
    const start = match.index;
    const end = start + word.length;

    const fullDist = damerauLevenshtein(q, word, maxDist);
    if (fullDist <= maxDist) {
      const score = 58 - fullDist * 11 + Math.min(4, q.length / Math.max(1, word.length) * 4);
      if (!best || score > best.score) {
        best = { score, ranges: [[start, end]] };
      }
      continue;
    }

    // Prefix typo check (e.g. "qouta" matching "quotation")
    if (q.length >= 4 && word.length > q.length) {
      const prefix = word.slice(0, q.length);
      const prefixDist = damerauLevenshtein(q, prefix, 1);
      if (prefixDist <= 1) {
        const score = 52 - prefixDist * 10;
        if (!best || score > best.score) {
          best = { score, ranges: [[start, start + prefix.length]] };
        }
      }
    }
  }

  return best;
}

/** Score a single normalized query token against a target string and return highlight ranges. */
export function matchText(queryToken: string, targetText: string): TextMatch | null {
  const q = queryToken.trim().toLowerCase();
  const t = targetText.toLowerCase();
  if (!q || !t) return null;

  // 1. Exact match
  if (t === q) {
    return { score: 100, ranges: [[0, targetText.length]] };
  }

  // 2. Prefix match
  if (t.startsWith(q)) {
    const ratioBonus = Math.min(8, (q.length / t.length) * 8);
    return { score: 90 + ratioBonus, ranges: [[0, q.length]] };
  }

  // 3. Word-boundary substring or plain substring
  let searchPos = 0;
  let firstPlainIdx = -1;
  let boundaryIdx = -1;

  while (searchPos <= t.length - q.length) {
    const idx = t.indexOf(q, searchPos);
    if (idx === -1) break;
    if (firstPlainIdx === -1) firstPlainIdx = idx;
    if (isBoundaryChar(t[idx - 1])) {
      boundaryIdx = idx;
      break;
    }
    searchPos = idx + 1;
  }

  if (boundaryIdx !== -1) {
    const ratioBonus = Math.min(6, (q.length / t.length) * 6);
    return {
      score: 82 + ratioBonus,
      ranges: [[boundaryIdx, boundaryIdx + q.length]],
    };
  }

  if (firstPlainIdx !== -1) {
    const ratioBonus = Math.min(6, (q.length / t.length) * 6);
    return {
      score: 72 + ratioBonus,
      ranges: [[firstPlainIdx, firstPlainIdx + q.length]],
    };
  }

  // 4. Ordered subsequence match (e.g. "inv03" -> "INV-003")
  const subseq = findBestSubsequence(q, t);

  // 5. Typo-tolerant token match (Damerau-Levenshtein)
  const typo = findTypoMatch(q, t);

  if (subseq && typo) {
    return subseq.score >= typo.score ? subseq : typo;
  }
  return subseq ?? typo;
}

/** Fuzzy-search indexed workspace items using weighted fields and multi-token AND semantics. */
export function searchItems(
  items: SearchIndexItem[],
  query: string,
  filterTab: SearchFilterTab = "all"
): SearchResult[] {
  const trimmed = query.trim();
  const scoped =
    filterTab === "all"
      ? items
      : items.filter((item) => item.category === filterTab);

  if (!trimmed) return [];

  const tokens = trimmed
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  if (tokens.length === 0) return [];

  const results: SearchResult[] = [];

  for (const item of scoped) {
    let totalScore = 0;
    let allTokensMatched = true;
    let allTokensInTitleOrSubtitle = true;

    const titleRanges: HighlightRange[] = [];
    const subtitleRanges: HighlightRange[] = [];
    const lineItemMatches = new Map<
      string,
      { score: number; ranges: HighlightRange[] }
    >();

    for (const token of tokens) {
      let bestTokenScore = 0;

      // Collect direct display highlights for title and subtitle
      const titleHit = matchText(token, item.title);
      if (titleHit) {
        titleRanges.push(...titleHit.ranges);
      }

      const subtitleHit = matchText(token, item.subtitle);
      if (subtitleHit) {
        subtitleRanges.push(...subtitleHit.ranges);
      }

      if (!titleHit && !subtitleHit) {
        allTokensInTitleOrSubtitle = false;
      }

      for (const field of item.searchFields.primary) {
        const m = matchText(token, field);
        if (m) bestTokenScore = Math.max(bestTokenScore, m.score * FIELD_WEIGHTS.primary);
      }

      for (const field of item.searchFields.secondary) {
        const m = matchText(token, field);
        if (m) bestTokenScore = Math.max(bestTokenScore, m.score * FIELD_WEIGHTS.secondary);
      }

      for (const field of item.searchFields.meta) {
        const m = matchText(token, field);
        if (m) bestTokenScore = Math.max(bestTokenScore, m.score * FIELD_WEIGHTS.meta);
      }

      if (item.searchFields.lineItems) {
        for (const desc of item.searchFields.lineItems) {
          const m = matchText(token, desc);
          if (m) {
            const weighted = m.score * FIELD_WEIGHTS.lineItems;
            bestTokenScore = Math.max(bestTokenScore, weighted);
            const prev = lineItemMatches.get(desc);
            if (prev) {
              prev.score += weighted;
              prev.ranges.push(...m.ranges);
            } else {
              lineItemMatches.set(desc, {
                score: weighted,
                ranges: [...m.ranges],
              });
            }
          }
        }
      }

      if (item.searchFields.notes) {
        for (const note of item.searchFields.notes) {
          const m = matchText(token, note);
          if (m) bestTokenScore = Math.max(bestTokenScore, m.score * FIELD_WEIGHTS.notes);
        }
      }

      if (bestTokenScore === 0) {
        allTokensMatched = false;
        break;
      }

      totalScore += bestTokenScore;
    }

    if (!allTokensMatched) continue;

    // Bonus when full multi-word phrase matches cleanly in title/subtitle/line items
    if (tokens.length > 1) {
      const fullTitle = matchText(trimmed, item.title);
      const fullSubtitle = matchText(trimmed, item.subtitle);
      if (fullTitle) {
        totalScore += 14;
        titleRanges.push(...fullTitle.ranges);
      } else if (fullSubtitle) {
        totalScore += 10;
        subtitleRanges.push(...fullSubtitle.ranges);
      } else if (item.searchFields.lineItems) {
        for (const desc of item.searchFields.lineItems) {
          const fullLine = matchText(trimmed, desc);
          if (fullLine) {
            totalScore += 8;
            const prev = lineItemMatches.get(desc);
            if (prev) {
              prev.score += 8;
              prev.ranges.push(...fullLine.ranges);
            } else {
              lineItemMatches.set(desc, {
                score: fullLine.score * FIELD_WEIGHTS.lineItems + 8,
                ranges: [...fullLine.ranges],
              });
            }
          }
        }
      }
    }

    // Surface best matched line item snippet when a line item drove or clarified the match
    let matchedLineItem: MatchedSnippet | undefined;
    if (lineItemMatches.size > 0 && !allTokensInTitleOrSubtitle) {
      let bestText = "";
      let bestEntry: { score: number; ranges: HighlightRange[] } | null = null;
      for (const [text, entry] of lineItemMatches.entries()) {
        if (!bestEntry || entry.score > bestEntry.score) {
          bestEntry = entry;
          bestText = text;
        }
      }
      if (bestEntry) {
        matchedLineItem = {
          text: bestText,
          ranges: mergeRanges(bestEntry.ranges, bestText.length),
        };
      }
    }

    results.push({
      item,
      score: totalScore / tokens.length + (tokens.length > 1 ? 2 : 0),
      titleRanges: mergeRanges(titleRanges, item.title.length),
      subtitleRanges: mergeRanges(subtitleRanges, item.subtitle.length),
      matchedLineItem,
    });
  }

  results.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (a.item.date && b.item.date && a.item.date !== b.item.date) {
      return b.item.date.localeCompare(a.item.date);
    }
    return a.item.title.localeCompare(b.item.title);
  });

  return results;
}

/** Group search results by category, ordering groups by their highest top-hit score. */
export function groupSearchResults(
  results: SearchResult[],
  maxPerGroup = 5
): SearchResultGroup[] {
  const byCategory = new Map<SearchCategory, SearchResult[]>();

  for (const res of results) {
    const list = byCategory.get(res.item.category);
    if (list) {
      list.push(res);
    } else {
      byCategory.set(res.item.category, [res]);
    }
  }

  const groups: SearchResultGroup[] = [];
  for (const [category, list] of byCategory.entries()) {
    groups.push({
      category,
      items: maxPerGroup > 0 ? list.slice(0, maxPerGroup) : list,
      totalInGroup: list.length,
    });
  }

  groups.sort((a, b) => (b.items[0]?.score ?? 0) - (a.items[0]?.score ?? 0));
  return groups;
}
