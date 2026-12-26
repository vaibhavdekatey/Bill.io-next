import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  groupSearchResults,
  matchText,
  mergeRanges,
  searchItems,
} from "@/lib/utils/fuzzySearch";
import type { SearchIndexItem } from "@/types";

const SAMPLE_ITEMS: SearchIndexItem[] = [
  {
    id: "inv-3",
    category: "invoice",
    title: "INV-003",
    subtitle: "Mr. Piyush Rathi · N K Engineering",
    href: "/invoices/inv-3",
    status: "OVERDUE",
    amountLabel: "₹6,000.00",
    date: "2026-09-30T00:00:00.000Z",
    searchFields: {
      primary: ["INV-003"],
      secondary: ["Mr. Piyush Rathi", "N K Engineering"],
      meta: ["OVERDUE", "SENT", "6000", "₹6,000.00", "sales@nkeorg.com"],
      lineItems: ["Website Redesign & Landing Page", "Logo Refresh"],
      notes: ["Net 15 payment terms"],
    },
  },
  {
    id: "inv-2",
    category: "invoice",
    title: "INV-002",
    subtitle: "Mr. Piyush Rathi · N K Engineering",
    href: "/invoices/inv-2",
    status: "PAID",
    amountLabel: "₹8,000.00",
    date: "2026-07-17T00:00:00.000Z",
    searchFields: {
      primary: ["INV-002"],
      secondary: ["Mr. Piyush Rathi", "N K Engineering"],
      meta: ["PAID", "8000", "₹8,000.00", "sales@nkeorg.com"],
      lineItems: ["API Integration"],
    },
  },
  {
    id: "quo-1",
    category: "quotation",
    title: "QUO-001",
    subtitle: "Acme Corp",
    href: "/quotations/quo-1",
    status: "SENT",
    amountLabel: "$2,500.00",
    date: "2026-10-01T00:00:00.000Z",
    searchFields: {
      primary: ["QUO-001"],
      secondary: ["Acme Corp"],
      meta: ["SENT", "2500", "$2,500.00"],
      lineItems: ["Mobile App Prototype"],
    },
  },
  {
    id: "cli-1",
    category: "client",
    title: "Mr. Piyush Rathi",
    subtitle: "N K Engineering · sales@nkeorg.com",
    href: "/clients/cli-1",
    searchFields: {
      primary: ["Mr. Piyush Rathi"],
      secondary: ["N K Engineering"],
      meta: ["sales@nkeorg.com", "+91 9315432629", "27AABCU9603R1ZM"],
    },
  },
  {
    id: "page-quotations",
    category: "page",
    title: "Quotations",
    subtitle: "Create and manage client quotes",
    href: "/quotations",
    searchFields: {
      primary: ["Quotations"],
      secondary: ["estimates", "proposals", "quotes"],
      meta: ["page", "navigation"],
    },
  },
  {
    id: "team-1",
    category: "team",
    title: "Vaibhav Dekatey",
    subtitle: "pixcode.dev@gmail.com · Freelancer",
    href: "/team",
    badge: "OWNER",
    searchFields: {
      primary: ["Vaibhav Dekatey"],
      secondary: ["Freelancer"],
      meta: ["pixcode.dev@gmail.com", "OWNER"],
    },
  },
];

describe("fuzzySearch", () => {
  it("ranks exact and prefix matches above partial matches", () => {
    const results = searchItems(SAMPLE_ITEMS, "INV-003");
    assert.equal(results.length, 1);
    assert.equal(results[0].item.id, "inv-3");
    assert.deepEqual(results[0].titleRanges, [[0, 7]]);
  });

  it("matches ordered subsequences like inv03 and nke", () => {
    const invResults = searchItems(SAMPLE_ITEMS, "inv03");
    assert.equal(invResults[0]?.item.id, "inv-3");
    assert.ok(invResults[0].titleRanges.length > 0);

    const companyResults = searchItems(SAMPLE_ITEMS, "nke");
    assert.ok(companyResults.some((r) => r.item.id === "cli-1"));
  });

  it("handles single-character typos and adjacent transpositions", () => {
    const typoName = searchItems(SAMPLE_ITEMS, "pyush");
    assert.equal(typoName[0]?.item.id, "cli-1");

    const transposedName = searchItems(SAMPLE_ITEMS, "puyish");
    assert.equal(transposedName[0]?.item.id, "cli-1");

    const typoPage = searchItems(SAMPLE_ITEMS, "qoutation");
    assert.ok(typoPage.some((r) => r.item.id === "page-quotations"));
  });

  it("supports multi-word queries across different fields (AND semantics)", () => {
    const results = searchItems(SAMPLE_ITEMS, "piyush overdue");
    assert.equal(results.length, 1);
    assert.equal(results[0].item.id, "inv-3");

    const paidResults = searchItems(SAMPLE_ITEMS, "piyush 8000");
    assert.equal(paidResults.length, 1);
    assert.equal(paidResults[0].item.id, "inv-2");
  });

  it("prioritizes primary field hits over secondary/meta hits", () => {
    const results = searchItems(SAMPLE_ITEMS, "piyush");
    // Client has "Mr. Piyush Rathi" in primary; invoices have it in secondary
    assert.equal(results[0].item.id, "cli-1");
  });

  it("deduplicates line-item matches under parent document with highlighted snippet", () => {
    const results = searchItems(SAMPLE_ITEMS, "website redesign");
    assert.equal(results.length, 1);
    assert.equal(results[0].item.id, "inv-3");
    assert.ok(results[0].matchedLineItem);
    assert.equal(
      results[0].matchedLineItem.text,
      "Website Redesign & Landing Page"
    );
    assert.deepEqual(results[0].matchedLineItem.ranges, [[0, 16]]);
  });

  it("filters by category tab", () => {
    const invoicesOnly = searchItems(SAMPLE_ITEMS, "piyush", "invoice");
    assert.equal(invoicesOnly.length, 2);
    assert.ok(invoicesOnly.every((r) => r.item.category === "invoice"));
  });

  it("groups results with per-group cap and orders groups by top score", () => {
    const manyInvoices: SearchIndexItem[] = Array.from({ length: 7 }, (_, i) => ({
      id: `inv-${i}`,
      category: "invoice",
      title: `INV-00${i}`,
      subtitle: "Client Alpha",
      href: `/invoices/inv-${i}`,
      searchFields: {
        primary: [`INV-00${i}`],
        secondary: ["Client Alpha"],
        meta: [],
      },
    }));

    const combined = [
      ...manyInvoices,
      {
        id: "cli-alpha",
        category: "client" as const,
        title: "Client Alpha",
        subtitle: "alpha@example.com",
        href: "/clients/cli-alpha",
        searchFields: {
          primary: ["Client Alpha"],
          secondary: [],
          meta: ["alpha@example.com"],
        },
      },
    ];

    const hits = searchItems(combined, "Client Alpha");
    const groups = groupSearchResults(hits, 5);

    assert.equal(groups.length, 2);
    // Client group has exact primary match so it ranks above invoice group
    assert.equal(groups[0].category, "client");
    assert.equal(groups[1].category, "invoice");
    assert.equal(groups[1].items.length, 5);
    assert.equal(groups[1].totalInGroup, 7);
  });

  it("merges overlapping highlight ranges cleanly", () => {
    assert.deepEqual(
      mergeRanges(
        [
          [0, 3],
          [2, 5],
          [5, 7],
          [10, 12],
        ],
        11
      ),
      [
        [0, 7],
        [10, 11],
      ]
    );
  });

  it("rejects empty or noisy non-matching queries", () => {
    assert.equal(matchText("", "INV-001"), null);
    assert.deepEqual(searchItems(SAMPLE_ITEMS, "   "), []);
    assert.deepEqual(searchItems(SAMPLE_ITEMS, "zzzzz"), []);
  });
});
