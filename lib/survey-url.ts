const SURVEY_BASE_URL = "https://pointerinsuranceagents.com";

export function buildSurveyUrl(slug: string): string {
  if (!slug) {
    throw new Error("slug is required to build a survey URL");
  }
  return `${SURVEY_BASE_URL}/survey/${slug}`;
}
