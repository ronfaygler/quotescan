import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";

const REAL_BROWSER_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

const { recordVisitMock, headersMock } = vi.hoisted(() => ({
  recordVisitMock: vi.fn(),
  headersMock: vi.fn(
    async () =>
      new Headers({
        "user-agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      })
  ),
}));
vi.mock("@/lib/visit-tracking", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/visit-tracking")>()),
  recordVisit: recordVisitMock,
}));
vi.mock("next/headers", () => ({
  headers: headersMock,
}));

import Home, { metadata } from "./page";
import { COMPANY_LICENSE_NUMBER } from "@/lib/company-contact";
import { FAQ_ITEMS } from "@/lib/faq-data";

async function renderHome() {
  return render(await Home());
}

describe("Home metadata", () => {
  it("sets a statewide, high-risk/new-driver-aware title and description", () => {
    expect(metadata.title).toContain("California");
    expect(metadata.description).toMatch(/high-risk|new driver/i);
    expect(metadata.alternates).toEqual({ canonical: "/" });
  });
});

describe("Home", () => {
  it("renders InsuranceAgency structured data referencing the CA license number", async () => {
    const { container } = await renderHome();

    const script = container.querySelector(
      'script[type="application/ld+json"]'
    );
    expect(script).not.toBeNull();
    const json = JSON.parse(script!.textContent ?? "{}");
    expect(json["@type"]).toBe("InsuranceAgency");
    expect(json.identifier.value).toBe(COMPANY_LICENSE_NUMBER);
  });

  it("renders the FAQ section so Google/AI search can find direct answers", async () => {
    await renderHome();

    expect(screen.getByText(FAQ_ITEMS[0].question)).toBeInTheDocument();
  });

  it("renders a sticky nav bar linking to FAQ, Contact, and the quote form", async () => {
    await renderHome();

    expect(screen.getByRole("navigation")).toHaveClass("fixed");
    expect(screen.getByRole("link", { name: "FAQ" })).toHaveAttribute("href", "#faq");
    expect(screen.getByRole("link", { name: "Contact" })).toHaveAttribute(
      "href",
      "#contact"
    );
  });

  it("lifts every quote call-to-action button on hover, matching the nav bar's own quote button", async () => {
    await renderHome();

    const ctaLinks = screen.getAllByRole("link", { name: /start.*quote/i });
    for (const link of ctaLinks) {
      expect(link).toHaveClass("hover:-translate-y-0.5");
    }
  });

  it("has no separate CONTACT eyebrow label above the Contact heading", async () => {
    await renderHome();

    expect(screen.queryByText("CONTACT")).not.toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Questions? Talk to us" })
    ).toHaveClass("font-bold", "sm:text-2xl");
  });

  it("renders the hero headline", async () => {
    await renderHome();

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Car insurance across California",
      })
    ).toBeInTheDocument();
  });

  it("links every quote CTA to the direct quote form, not a specific partner", async () => {
    await renderHome();

    const ctaLinks = screen.getAllByRole("link", { name: /start.*quote/i });
    expect(ctaLinks.length).toBeGreaterThanOrEqual(2);
    for (const link of ctaLinks) {
      expect(link).toHaveAttribute("href", "/survey/direct/quote");
    }
  });

  it("renders the hero background image", async () => {
    await renderHome();

    const heroSection = screen.getByTestId("hero-section");
    const backgroundImg = heroSection.querySelector("img");
    expect(backgroundImg).not.toBeNull();
    expect(backgroundImg).toHaveAttribute("src", expect.stringContaining("background.jpg"));
  });

  it("renders all four feature cards, including the high-risk/new-driver specialty", async () => {
    await renderHome();

    expect(screen.getByText(/great rates/i)).toBeInTheDocument();
    expect(screen.getByText(/fast & easy/i)).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /high-risk.*new drivers/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /good drivers discounts/i })
    ).toBeInTheDocument();
  });

  it("does not make unsupported guarantee or 2-minute-quote claims", async () => {
    await renderHome();

    expect(screen.queryByText(/guaranteed/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/2 minutes/i)).not.toBeInTheDocument();
  });

  it("shows the phone number as a tel link", async () => {
    await renderHome();

    const telLink = screen.getByRole("link", { name: /\(747\) 777-8977/ });
    expect(telLink).toHaveAttribute("href", "tel:+17477778977");
  });

  it("does not show a WhatsApp link", async () => {
    await renderHome();

    expect(
      screen.queryByRole("link", { name: /whatsapp/i })
    ).not.toBeInTheDocument();
  });

  it("shows the company's insurance license number in the footer", async () => {
    await renderHome();

    expect(screen.getByRole("contentinfo")).toHaveTextContent(
      `License #${COMPANY_LICENSE_NUMBER}`
    );
  });

  it("shows the company email address itself as a mailto link", async () => {
    await renderHome();

    const emailLink = screen.getByRole("link", { name: "maibins@yahoo.com" });
    expect(emailLink).toHaveAttribute("href", "mailto:maibins@yahoo.com");
  });

  it("does not show a separate 'Email Us' button", async () => {
    await renderHome();

    expect(
      screen.queryByRole("link", { name: /email us/i })
    ).not.toBeInTheDocument();
  });

  it("shows the four feature cards two per row even on mobile, matching the desktop order", async () => {
    const { container } = await renderHome();

    const grid = container.querySelector("section .grid");
    expect(grid).not.toBeNull();
    expect(grid!.className.split(/\s+/)).toContain("grid-cols-2");

    const titles = Array.from(grid!.querySelectorAll("h3")).map((el) => el.textContent);
    expect(titles).toEqual([
      "Good drivers discounts",
      "High-risk & new drivers",
      "Great rates",
      "Fast & easy",
    ]);
  });

  it("records a direct visit", async () => {
    recordVisitMock.mockClear();
    await renderHome();

    expect(recordVisitMock).toHaveBeenCalledWith("direct", null);
  });

  it("passes the x-visitor-id header through to recordVisit", async () => {
    recordVisitMock.mockClear();
    headersMock.mockResolvedValueOnce(
      new Headers({
        "x-visitor-id": "visitor-abc",
        "user-agent": REAL_BROWSER_USER_AGENT,
      })
    );

    await renderHome();

    expect(recordVisitMock).toHaveBeenCalledWith("direct", "visitor-abc");
  });

  it("does not record a visit for a Next.js Link prefetch request", async () => {
    recordVisitMock.mockClear();
    headersMock.mockResolvedValueOnce(
      new Headers({ "next-router-prefetch": "1" })
    );

    await renderHome();

    expect(recordVisitMock).not.toHaveBeenCalled();
  });

  it("does not record a visit for a known crawler/bot User-Agent", async () => {
    recordVisitMock.mockClear();
    headersMock.mockResolvedValueOnce(
      new Headers({
        "user-agent":
          "Mozilla/5.0 (compatible; AhrefsBot/7.0; +http://ahrefs.com/robot/)",
      })
    );

    await renderHome();

    expect(recordVisitMock).not.toHaveBeenCalled();
  });

  it("sizes the hero trust pills to fit side by side on mobile, not stacked", async () => {
    await renderHome();

    const heroSection = screen.getByTestId("hero-section");
    const pill = within(heroSection).getByText("Good drivers discounts");
    expect(pill).toHaveClass("text-xs");
    expect(pill).toHaveClass("sm:text-sm");
  });
});
