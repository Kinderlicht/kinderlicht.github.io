// The public forms use Campai's tRPC endpoints. The REST API key stays in the portal.
const endpoint = "https://cloud.campai.com/trpc/public.";
const organizationId = "64e88fabfb6cef3375134031";
const applicationFormId = "6b2a8f34ba6a0e8d5cf26f33";
const questionnaires = {
  receipt: "6b317b7f6ba3efb3ff74835c",
  contact: "6b31786d68647d66f87b9231",
};

export const receiptUrl = `https://app.campai.com/em/ueqq6/questionnaires/${questionnaires.receipt}`;
export const applicationUrl = `https://app.campai.com/em/ueqq6/applications/${applicationFormId}`;

async function request(method: string, input: object, read = false) {
  const body = JSON.stringify({ organizationId, ...input });
  const response = read
    ? await fetch(endpoint + method + "?input=" + encodeURIComponent(body))
    : await fetch(endpoint + method, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
      });
  const result = await response.json();
  if (!response.ok || result.error || !result.result) {
    throw new Error("Campai request failed");
  }
  const data = result.result.data;
  return typeof data === "string" ? JSON.parse(data) : data;
}

type Field = {
  id: string;
  key?: string;
  type: string;
  label?: string;
  bindPropertyPath?: string;
  format?: string;
  resultType?: string;
  fallbackExpression?: { literal: string };
  fields?: Field[];
};
type Group = {
  id: string;
  pageId?: string;
  label: string;
  itemCaption?: string;
  fields: Field[];
};

async function getGroups(method: string, input: object): Promise<Group[]> {
  const result = await request(method, input, true);
  if (
    result.submit.useCaptcha ||
    (result.status && result.status !== "active")
  ) {
    throw new Error("Campai form unavailable");
  }
  return result.form.schema.groups;
}

export async function submitQuestionnaire(
  name: keyof typeof questionnaires,
  answers: Record<string, unknown>,
) {
  const questionnaireFormId = questionnaires[name];
  const groups = await getGroups("questionnaires.getForm", {
    questionnaireFormId,
  });
  // Campai stores answers by field ID, even when the editor assigns a key.
  const ids = new Map(
    groups
      .flatMap((group) =>
        group.fields.flatMap((field) => field.fields ?? [field]),
      )
      .map((field) => [field.key, field.id]),
  );
  const submissionData: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(answers)) {
    if (value === undefined) continue;
    const id = ids.get(key);
    if (!id) throw new Error("Unknown Campai field: " + key);
    submissionData[id] = value;
  }
  await request("questionnaires.createSubmission", {
    questionnaireFormId,
    submissionData,
  });
}

export async function getApplication() {
  const groups = await getGroups("crm.applications.getForm", {
    applicationFormId,
  });
  // Applications include a snapshot of the answer fields, without layout rows.
  const schema = groups
    .map(({ id, pageId, label, itemCaption, fields }) => ({
      id,
      pageId,
      label,
      itemCaption,
      fields: fields
        .flatMap((field) => field.fields ?? [field])
        .filter(
          (field) =>
            !["info", "html", "spacer", "placeholder"].includes(field.type),
        )
        .map(
          ({ id, key, type, label, bindPropertyPath, format, resultType }) => ({
            id,
            key,
            type,
            label,
            bindPropertyPath,
            text: type === "text" ? { format } : undefined,
            calculated: type === "calculated" ? { resultType } : undefined,
          }),
        ),
    }))
    .filter((group) => group.fields.length);
  const annualPlan = groups
    .flatMap((group) => group.fields)
    .find((field) => field.id === "annualPlan")?.fallbackExpression?.literal;
  if (!annualPlan) throw new Error("Missing Campai membership plan");
  // Campai includes unchecked boxes even when hidden for this applicant.
  const unchecked = Object.fromEntries(
    schema.flatMap((group) =>
      group.fields
        .filter((field) => field.type === "boolean")
        .map((field) => [field.id, false]),
    ),
  );
  return async (answers: object) => {
    const result = await request("crm.applications.createSubmission", {
      applicationFormId,
      submission: { schema, data: { ...unchecked, ...answers, annualPlan } },
      returnUrl: applicationUrl + "/processing",
      cancelUrl: applicationUrl + "/processing",
    });
    if (result?.type !== "submitted") throw new Error("Application incomplete");
  };
}
