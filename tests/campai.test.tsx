import assert from "node:assert/strict";
import test from "node:test";
import {
  applicationUrl,
  getApplication,
  receiptUrl,
  submitQuestionnaire,
} from "../src/components/campai";
import { applicationAnswers } from "../src/components/member_form";

function publicForm(fields: object[]) {
  const data = {
    submit: { useCaptcha: false },
    form: { schema: { groups: [{ id: "personal", fields }] } },
  };
  return Response.json({ result: { data: JSON.stringify(data) } });
}

test("questionnaires submit keyed answers by field ID and reject API errors", async (t) => {
  const calls = t.mock.method(
    globalThis,
    "fetch",
    async (url: string, init?: RequestInit) => {
      if (!init) {
        return publicForm([
          { id: "17bl_R", key: "name" },
          { id: "xPfRph", key: "confirmDataProtection" },
        ]);
      }
      assert.equal(
        url,
        "https://cloud.campai.com/trpc/public.questionnaires.createSubmission",
      );
      assert.equal(init.method, "POST");
      assert.deepEqual(JSON.parse(String(init.body)), {
        organizationId: "64e88fabfb6cef3375134031",
        questionnaireFormId: "6b31786d68647d66f87b9231",
        submissionData: { "17bl_R": "Eva", xPfRph: true },
      });
      return Response.json({ error: "Invalid answer" });
    },
  );
  assert.equal(
    receiptUrl,
    "https://app.campai.com/em/ueqq6/questionnaires/6b317b7f6ba3efb3ff74835c",
  );
  await assert.rejects(
    submitQuestionnaire("contact", {
      name: "Eva",
      confirmDataProtection: true,
    }),
    /Campai request failed/,
  );
  assert.equal(calls.mock.callCount(), 2);
});

test("applications include the form snapshot, plan and separate family members", async (t) => {
  const member = {
    gender: "ohne",
    firstName: "Eva",
    lastName: "Test",
    birthday: "1990-07-01",
    email: "eva@example.org",
    street: "Weg 1",
    postalCode: "01234",
    city: "Dorf",
    country: "Deutschland",
    state: "Bayern",
    iban: "DE89 3704 0044 0532 0130 00",
    bic: "cobadeffxxx",
    confirmSEPA: true,
    join: "2027-07-01",
    donation: 5,
    contactEmail: true,
    contactPost: false,
    confirmDonationDocument: false,
    confirmDataProtection: true,
  };
  const [adult, child] = applicationAnswers({
    ...member,
    relatives: [
      {
        ...member,
        firstName: "Max",
        birthday: "2009-07-02",
        guardian: "Eva Test",
        guardianConsent: true,
      },
    ],
    existingFamilyMembers: [],
  });
  assert.equal(adult.annualFee, 21);
  assert.equal(adult.relativeName, "Max Test");
  assert.equal(child.annualFee, 9);
  assert.equal(child.fagFYX, 14);
  assert.equal(child["wHmeR-"], true);
  assert.equal(child.relativeName, "Eva Test");
  assert.equal(child.address.zip, "01234");
  assert.equal(child.address.country, "DE");
  assert.equal(
    child.paymentMethod.sepaDirectDebit.iban,
    "DE89370400440532013000",
  );

  t.mock.method(
    globalThis,
    "fetch",
    async (url: string, init?: RequestInit) => {
      if (!init) {
        return publicForm([
          {
            type: "row",
            fields: [{ id: "firstName", type: "text", format: "text" }],
          },
          {
            id: "annualPlan",
            type: "calculated",
            resultType: "string",
            fallbackExpression: { literal: "plan" },
          },
        ]);
      }
      assert.equal(
        url,
        "https://cloud.campai.com/trpc/public.crm.applications.createSubmission",
      );
      assert.equal(init.method, "POST");
      const payload = JSON.parse(String(init.body));
      assert.equal(payload.applicationFormId, "6b2a8f34ba6a0e8d5cf26f33");
      assert.equal(payload.returnUrl, applicationUrl + "/processing");
      assert.equal(payload.submission.schema[0].fields[0].id, "firstName");
      assert.equal(payload.submission.data.annualPlan, "plan");
      assert.equal(
        payload.submission.data.membershipType,
        "Familienmitgliedschaft",
      );
      return Response.json({
        result: { data: JSON.stringify({ type: "submitted" }) },
      });
    },
  );
  const submit = await getApplication();
  await submit(adult);
  await submit(child);
});
