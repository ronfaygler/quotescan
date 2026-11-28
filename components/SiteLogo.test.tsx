import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { usePathname } from "next/navigation";
import SiteLogo from "./SiteLogo";

vi.mock("next/navigation", () => ({
  usePathname: vi.fn(),
}));

function renderAt(pathname: string) {
  vi.mocked(usePathname).mockReturnValue(pathname);
  render(<SiteLogo />);
}

describe("SiteLogo", () => {
  it("shows the logo image", () => {
    renderAt("/");
    const button = screen.getByRole("button", { name: "Back to top" });

    expect(button.querySelector("img")).toHaveAttribute(
      "src",
      expect.stringContaining("logo.jpg")
    );
  });

  it("centers and scales the logo to fit inside the circular frame", () => {
    renderAt("/");
    const button = screen.getByRole("button", { name: "Back to top" });

    expect(button.querySelector("img")).toHaveClass(
      "object-contain",
      "object-center"
    );
  });

  it("forces contain/center via inline style so the production image loader's own object-fit:cover default can't override it", () => {
    renderAt("/");
    const button = screen.getByRole("button", { name: "Back to top" });

    expect(button.querySelector("img")).toHaveStyle({
      objectFit: "contain",
      objectPosition: "center",
    });
  });

  it("has no background behind the logo", () => {
    renderAt("/");
    const button = screen.getByRole("button", { name: "Back to top" });

    expect(button.className).not.toContain("bg-white");
  });

  it("looks pressable on click, but doesn't move/scale on hover", () => {
    renderAt("/");
    const button = screen.getByRole("button", { name: "Back to top" });

    expect(button.className).toContain("cursor-pointer");
    expect(button.className).toContain("active:scale-95");
    expect(button.className).not.toContain("hover:scale");
  });

  it("scrolls the page to the top when pressed on the main page", async () => {
    const user = userEvent.setup();
    window.scrollTo = vi.fn();
    renderAt("/");

    await user.click(screen.getByRole("button", { name: "Back to top" }));

    expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, behavior: "smooth" });
  });

  it("stays fixed in the viewport on the main page", () => {
    renderAt("/");
    const button = screen.getByRole("button", { name: "Back to top" });

    expect(button.className).toContain("fixed");
    expect(button.className).not.toContain("absolute");
  });

  it("scrolls away with the page content on the quote form page", () => {
    renderAt("/survey/joes-auto-repair/quote");
    const link = screen.getByRole("link", { name: "Home" });

    expect(link.className).toContain("absolute");
    expect(link.className).not.toContain("fixed");
  });

  it("freezes on a business landing page, the same as the main page", () => {
    renderAt("/survey/joes-auto-repair");
    const button = screen.getByRole("button", { name: "Back to top" });

    expect(button.className).toContain("fixed");
    expect(button.className).not.toContain("absolute");
  });

  it("freezes on the direct-visitor landing page too", () => {
    renderAt("/survey/direct");
    const button = screen.getByRole("button", { name: "Back to top" });

    expect(button.className).toContain("fixed");
  });

  it("scrolls away with the page content on a business's quote form", () => {
    renderAt("/survey/joes-auto-repair/quote");
    const link = screen.getByRole("link", { name: "Home" });

    expect(link.className).toContain("absolute");
    expect(link.className).not.toContain("fixed");
  });

  it("links to the referring business's landing page from its quote form", () => {
    renderAt("/survey/joes-auto-repair/quote");

    expect(screen.getByRole("link", { name: "Home" })).toHaveAttribute(
      "href",
      "/survey/joes-auto-repair"
    );
  });

  it("links to the direct-visitor landing page from the direct quote form, keeping /survey/direct in the URL", () => {
    renderAt("/survey/direct/quote");

    expect(screen.getByRole("link", { name: "Home" })).toHaveAttribute(
      "href",
      "/survey/direct"
    );
  });

  it("falls back to the main page from an unknown business slug's quote form", () => {
    renderAt("/survey/not-a-real-business/quote");

    expect(screen.getByRole("link", { name: "Home" })).toHaveAttribute("href", "/");
  });

  it("does not freeze on an unknown business slug's page", () => {
    renderAt("/survey/not-a-real-business");

    expect(screen.getByRole("link", { name: "Home" })).toHaveAttribute("href", "/");
  });

  it("renders nothing on admin pages", () => {
    renderAt("/admin/analytics");

    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
