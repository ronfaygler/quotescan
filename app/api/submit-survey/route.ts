import { NextResponse } from "next/server";
import { Resend } from "resend";
import { getBusinessName } from "@/lib/businesses";
import { formatSurveyEmail } from "@/lib/format-email";
import { recordLead } from "@/lib/google-sheets";
import type { SurveyPayload } from "@/lib/survey-types";

// Cloudflare's structured logging has been observed to drop an Error
// object's own .message when it's passed to console.error directly (only
// the stack trace survives), which hid the real cause of Google Sheets
// failures in production. Logging a plain string built from the error's
// own fields — including the Google API's response body, where the actual
// reason (e.g. a permission error) usually lives — keeps that information
// visible regardless of how the platform serializes Error instances.
function describeSheetError(error: unknown): string {
  if (!(error instanceof Error)) return String(error);
  const responseData = (error as { response?: { data?: unknown } }).response?.data;
  return JSON.stringify({
    name: error.name,
    message: error.message,
    responseData,
    stack: error.stack,
  });
}

function isValidPayload(body: unknown): body is SurveyPayload {
  if (typeof body !== "object" || body === null) return false;
  const p = body as Partial<SurveyPayload>;
  return (
    typeof p.businessId === "string" &&
    !!p.primaryDriver &&
    typeof p.termsVersion === "string" &&
    Array.isArray(p.drivers) &&
    Array.isArray(p.vehicles)
  );
}

export async function POST(request: Request) {
  const body = await request.json();

  if (!isValidPayload(body)) {
    return NextResponse.json({ error: "Invalid submission" }, { status: 400 });
  }

  if (body.acceptedTerms !== true) {
    return NextResponse.json(
      { error: "Terms of use must be accepted" },
      { status: 400 }
    );
  }

  const businessName = getBusinessName(body.businessId) ?? body.businessId;

  const resendApiKey = process.env.RESEND_API_KEY;
  const destinationEmail = process.env.LEAD_DESTINATION_EMAIL;
  if (!resendApiKey || !destinationEmail) {
    console.error("Missing RESEND_API_KEY or LEAD_DESTINATION_EMAIL env vars");
    return NextResponse.json({ error: "Server not configured" }, { status: 500 });
  }

  const resend = new Resend(resendApiKey);
  const { error } = await resend.emails.send({
    from: process.env.RESEND_FROM_EMAIL ?? "QuoteScan <onboarding@resend.dev>",
    to: destinationEmail,
    subject: `New lead: ${body.primaryDriver.firstName} ${body.primaryDriver.lastName} (${businessName})`,
    text: formatSurveyEmail(body, businessName),
  });

  if (error) {
    console.error("Resend error:", error);
    return NextResponse.json({ error: "Failed to send email" }, { status: 502 });
  }

  try {
    await recordLead({
      fullName: `${body.primaryDriver.firstName} ${body.primaryDriver.lastName}`,
      phone: body.primaryDriver.phone,
      email: body.primaryDriver.email,
      company: businessName,
    });
  } catch (sheetError) {
    console.error(
      "Failed to record lead in Google Sheet:",
      describeSheetError(sheetError)
    );
  }

  return NextResponse.json({ ok: true });
}
