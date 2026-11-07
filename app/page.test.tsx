import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import Home from "./page";
import { COMPANY_LICENSE_NUMBER } from "@/lib/company-contact";

describe("Home", () => {
  it("renders the hero headline", () => {
    render(<Home />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Car Insurance Across California",
      })
    ).toBeInTheDocument();
  });

  it("links every quote CTA to the direct quote form, not a specific partner", () => {
    render(<Home />);

    const ctaLinks = screen.getAllByRole("link", { name: /start.*quote/i });
    expect(ctaLinks.length).toBeGreaterThanOrEqual(2);
    for (const link of ctaLinks) {
      expect(link).toHaveAttribute("href", "/survey/direct/quote");
    }
  });

  it("renders the hero background image", () => {
    render(<Home />);

    const heroSection = screen.getByTestId("hero-section");
    const backgroundImg = heroSection.querySelector("img");
    expect(backgroundImg).not.toBeNull();
    expect(backgroundImg).toHaveAttribute("src", expect.stringContaining("background.jpg"));
  });

  it("renders all four feature cards, including the high-risk/new-driver specialty", () => {
    render(<Home />);

    expect(screen.getByText(/great rates/i)).toBeInTheDocument();
    expect(screen.getByText(/fast & easy/i)).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /high-risk.*new drivers/i })
    ).toBeInTheDocument();
    expect(screen.getByText(/all of california/i)).toBeInTheDocument();
  });

  it("does not make unsupported guarantee or 2-minute-quote claims", () => {
    render(<Home />);

    expect(screen.queryByText(/guaranteed/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/2 minutes/i)).not.toBeInTheDocument();
  });

  it("shows the phone number as a tel link", () => {
    render(<Home />);

    const telLink = screen.getByRole("link", { name: /\(747\) 777-8977/ });
    expect(telLink).toHaveAttribute("href", "tel:+17477778977");
  });

  it("shows a WhatsApp link to the company number", () => {
    render(<Home />);

    const whatsappLink = screen.getByRole("link", { name: /whatsapp/i });
    expect(whatsappLink).toHaveAttribute(
      "href",
      "https://wa.me/17477778977"
    );
  });

  it("shows the company's insurance license number in the footer", () => {
    render(<Home />);

    expect(screen.getByRole("contentinfo")).toHaveTextContent(
      `License #${COMPANY_LICENSE_NUMBER}`
    );
  });

  it("does not render an email link when no email is configured", () => {
    render(<Home />);

    expect(
      screen.queryByRole("link", { name: /email us/i })
    ).not.toBeInTheDocument();
  });
});
