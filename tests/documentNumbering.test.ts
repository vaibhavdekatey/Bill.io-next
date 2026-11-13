import { describe, it } from "node:test";
import assert from "node:assert/strict";
import type { Prisma } from "@prisma/client";
import { allocateNextNumber } from "@/lib/utils/helperFunctions";

describe("allocateNextNumber", () => {
  it("increments nextInvoiceSeq and formats using org invoicePrefix", async () => {
    let seq = 1;
    const fakeTx = {
      organization: {
        update: async (args: {
          where: { id: string };
          data: { nextInvoiceSeq?: { increment: number } };
        }) => {
          seq += args.data.nextInvoiceSeq?.increment ?? 0;
          return {
            invoicePrefix: "BILL",
            quotationPrefix: "QUO",
            nextInvoiceSeq: seq,
            nextQuotationSeq: 1,
          };
        },
      },
    } as unknown as Prisma.TransactionClient;

    assert.equal(await allocateNextNumber(fakeTx, "org-1", "INV"), "BILL-001");
    assert.equal(await allocateNextNumber(fakeTx, "org-1", "INV"), "BILL-002");
  });

  it("increments nextQuotationSeq and honors customPrefix when provided", async () => {
    let seq = 12;
    const fakeTx = {
      organization: {
        update: async (args: {
          where: { id: string };
          data: { nextQuotationSeq?: { increment: number } };
        }) => {
          seq += args.data.nextQuotationSeq?.increment ?? 0;
          return {
            invoicePrefix: "INV",
            quotationPrefix: "QUO",
            nextInvoiceSeq: 1,
            nextQuotationSeq: seq,
          };
        },
      },
    } as unknown as Prisma.TransactionClient;

    assert.equal(
      await allocateNextNumber(fakeTx, "org-1", "QUO", "EST"),
      "EST-012"
    );
    assert.equal(
      await allocateNextNumber(fakeTx, "org-1", "QUO", "EST"),
      "EST-013"
    );
  });
});
