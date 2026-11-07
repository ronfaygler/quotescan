import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { usePathname } from "next/navigation";
import SiteLogo from "./SiteLogo";

vi.mock("next/navigation", () => ({
  usePathname: vi.fn(),
}));

function renderAt(pathname: string) {
  vi.mocked(usePathname).mockReturnValue(pathname);
  render(<SiteLogo />);
  return screen.getByRole("link", { name: "Home" });
}

describe("SiteLogo", () => {
  it("shows the logo image", () => {
    const link = renderAt("/");

    expect(link.querySelector("img")).toHaveAttribute(
      "src",
      expect.stringContaining("logo.jpg")
    );
  });

  it("links to the site home page from the root page", () => {
    expect(renderAt("/")).toHaveAttribute("href", "/");
  });

  it("links to the referring business's landing page from its quote form", () => {
    expect(renderAt("/survey/joes-auto-repair/quote")).toHaveAttribute(
      "href",
      "/survey/joes-auto-repair"
    );
  });

  it("links to the business landing page from the landing page itself", () => {
    expect(renderAt("/survey/joes-auto-repair")).toHaveAttribute(
      "href",
      "/survey/joes-auto-repair"
    );
  });

  it("falls back to the site home page for an unknown business slug", () => {
    expect(renderAt("/survey/not-a-real-business")).toHaveAttribute("href", "/");
  });
});
