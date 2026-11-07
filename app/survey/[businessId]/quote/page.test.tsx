import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
}));

vi.mock("@/components/SurveyForm", () => ({
  default: ({ businessId }: { businessId: string }) => (
    <div data-testid="survey-form">{businessId}</div>
  ),
}));

import SurveyPage from "./page";
import { notFound } from "next/navigation";

describe("SurveyPage", () => {
  it("renders the survey form tagged with the business slug, with no visible referral line", async () => {
    const jsx = await SurveyPage({
      params: Promise.resolve({ businessId: "test-business" }),
    });
    render(jsx);

    expect(screen.queryByText(/referred by/i)).not.toBeInTheDocument();
    expect(screen.getByTestId("survey-form")).toHaveTextContent(
      "test-business"
    );

    const homeLink = screen.getByRole("link", { name: /back to home/i });
    expect(homeLink).toHaveAttribute("href", "/survey/test-business");
  });

  it("calls notFound for an unknown business slug", async () => {
    await expect(
      SurveyPage({ params: Promise.resolve({ businessId: "nope" }) })
    ).rejects.toThrow("NEXT_NOT_FOUND");
    expect(notFound).toHaveBeenCalled();
  });
});
