import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import ContactSection from "./ContactSection";
import { COMPANY_CONTACT, formatPhoneForDisplay } from "@/lib/company-contact";

describe("ContactSection", () => {
  it("has id=contact so the nav bar can link straight to it", () => {
    const { container } = render(<ContactSection />);

    expect(container.querySelector("section#contact")).not.toBeNull();
  });

  it("keeps phone and email side by side even on mobile, not stacked", () => {
    const { container } = render(<ContactSection />);

    const row = container.querySelector("#contact > div > div");
    expect(row).not.toBeNull();
    expect(row!.className).not.toContain("flex-col");
    expect(row!.className).toContain("flex-row");
  });

  it("uses a smaller mobile font size for the phone/email links, scaling up on larger screens", () => {
    render(<ContactSection />);

    const phoneLink = screen.getByRole("link", {
      name: formatPhoneForDisplay(COMPANY_CONTACT.phone),
    });
    expect(phoneLink).toHaveClass("text-sm");
    expect(phoneLink).toHaveClass("sm:text-lg");
  });
});
