import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import DonationReceipt, {
  getReceiptBirthday,
} from "../src/components/confirmation_form";

test("the receipt form labels the birthday as optional", () => {
  const html = renderToStaticMarkup(<DonationReceipt />);
  assert.match(html, /Geburtsdatum \(optional\)/);
  const input = html.match(/<input[^>]*name="birthday"[^>]*>/)?.[0];
  assert.ok(input);
  assert.doesNotMatch(input, /required/);
});

test("personal receipts only send a supplied birthday", () => {
  for (const gender of ["Frau", "Herr", "ohne"]) {
    assert.equal(getReceiptBirthday({ gender, birthday: "" }), undefined);
    assert.equal(
      getReceiptBirthday({ gender, birthday: "1992-02-29" }),
      "1992-02-29",
    );
  }
});

test("company receipts omit any previously entered personal birthday", () => {
  assert.equal(
    getReceiptBirthday({ gender: "Firma", birthday: "1992-02-29" }),
    undefined,
  );
});
