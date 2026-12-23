import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import DonationReceipt, {
  getReceiptBirthday,
} from "../src/components/confirmation_form";

const today = new Date(2026, 0, 5, 0, 15);

test("the receipt form labels the birthday as optional", () => {
  const html = renderToStaticMarkup(<DonationReceipt />);
  assert.match(html, /Geburtsdatum \(optional\)/);
  const input = html.match(/<input[^>]*name="birthday"[^>]*>/)?.[0];
  assert.ok(input);
  assert.doesNotMatch(input, /required/);
});

test("personal receipts preserve a supplied birthday and default to the local date", () => {
  for (const gender of ["Frau", "Herr", "ohne"]) {
    assert.equal(
      getReceiptBirthday({ gender, birthday: "" }, today),
      "2026-01-05",
    );
    assert.equal(
      getReceiptBirthday({ gender, birthday: "1992-02-29" }, today),
      "1992-02-29",
    );
  }
});

test("company receipts use today even after a personal birthday was entered", () => {
  assert.equal(getReceiptBirthday({ gender: "Firma" }, today), "2026-01-05");
  assert.equal(
    getReceiptBirthday({ gender: "Firma", birthday: "1992-02-29" }, today),
    "2026-01-05",
  );
});
