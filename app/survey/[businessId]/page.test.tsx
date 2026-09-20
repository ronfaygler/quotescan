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
  it("renders the business name and survey form for a known business", async () => {
    const jsx = await SurveyPage({
      params: Promise.resolve({ businessId: "test-business" }),
    });
    render(jsx);

    expect(screen.getByText("Test Business")).toBeInTheDocument();
    expect(screen.getByTestId("survey-form")).toHaveTextContent(
      "test-business"
    );
  });

  it("calls notFound for an unknown business slug", async () => {
    await expect(
      SurveyPage({ params: Promise.resolve({ businessId: "nope" }) })
    ).rejects.toThrow("NEXT_NOT_FOUND");
    expect(notFound).toHaveBeenCalled();
  });
});
