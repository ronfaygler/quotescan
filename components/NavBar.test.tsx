import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import NavBar from "./NavBar";

describe("NavBar", () => {
  it("links to the FAQ and Contact sections on the page", () => {
    render(<NavBar ctaHref="/survey/direct/quote" />);

    expect(screen.getByRole("link", { name: "FAQ" })).toHaveAttribute(
      "href",
      "#faq"
    );
    expect(screen.getByRole("link", { name: "Contact" })).toHaveAttribute(
      "href",
      "#contact"
    );
  });

  it("links the quote call-to-action to the given ctaHref", () => {
    render(<NavBar ctaHref="/survey/direct/quote" />);

    expect(screen.getByRole("link", { name: /quote/i })).toHaveAttribute(
      "href",
      "/survey/direct/quote"
    );
  });

  it("stays fixed to the top of the viewport while scrolling", () => {
    render(<NavBar ctaHref="/survey/direct/quote" />);

    expect(screen.getByRole("navigation")).toHaveClass("fixed");
  });

  it("stays short now that the logo is a small rectangle, not a tall circle", () => {
    render(<NavBar ctaHref="/survey/direct/quote" />);

    // The logo is now h-10/sm:h-12 (40px/48px), offset top-3/sm:top-4 (12px/16px)
    // -> bottom edge 52px/64px. h-16/sm:h-20 contains it with room to spare.
    expect(screen.getByRole("navigation")).toHaveClass("h-16");
    expect(screen.getByRole("navigation")).toHaveClass("sm:h-20");
  });

  it("is translucent, letting the page behind it show through, rather than a solid opaque bar", () => {
    render(<NavBar ctaHref="/survey/direct/quote" />);
    const nav = screen.getByRole("navigation");

    // Every white/indigo background utility must carry an opacity suffix
    // (e.g. white/20) - a bare "white" or "indigo-50" stop would be fully
    // opaque and hide the page behind the bar.
    const opaqueBackgroundTokens = nav.className
      .split(/\s+/)
      .filter((cls) => /^(bg|from|via|to)-(white|indigo-50)$/.test(cls));
    expect(opaqueBackgroundTokens).toEqual([]);
    expect(nav.className).toContain("backdrop-blur");
  });

  it("uses a dark text color for the links, not a light/mid grey, for contrast against the translucent bar", () => {
    render(<NavBar ctaHref="/survey/direct/quote" />);

    expect(screen.getByRole("link", { name: "FAQ" })).toHaveClass("text-zinc-900");
    expect(screen.getByRole("link", { name: "Contact" })).toHaveClass("text-zinc-900");
  });

  it("shows a mobile hamburger menu toggle button, hidden on desktop", () => {
    render(<NavBar ctaHref="/survey/direct/quote" />);

    const toggle = screen.getByRole("button", { name: /menu/i });
    expect(toggle).toHaveClass("sm:hidden");
    expect(toggle).toHaveAttribute("aria-expanded", "false");
  });

  it("opens the menu links on tap and closes again on a second tap", async () => {
    const user = userEvent.setup();
    render(<NavBar ctaHref="/survey/direct/quote" />);
    const toggle = screen.getByRole("button", { name: /menu/i });
    const links = screen.getByTestId("nav-links");

    expect(links).toHaveClass("hidden");

    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(links).not.toHaveClass("hidden");

    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(links).toHaveClass("hidden");
  });

  it("closes the mobile menu after a link inside it is clicked", async () => {
    const user = userEvent.setup();
    render(<NavBar ctaHref="/survey/direct/quote" />);
    const toggle = screen.getByRole("button", { name: /menu/i });

    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");

    await user.click(screen.getByRole("link", { name: "FAQ" }));
    expect(toggle).toHaveAttribute("aria-expanded", "false");
  });

  it("keeps the links visible on desktop regardless of the mobile toggle state (sm:flex overrides hidden)", () => {
    render(<NavBar ctaHref="/survey/direct/quote" />);

    expect(screen.getByTestId("nav-links")).toHaveClass("sm:flex");
  });
});
