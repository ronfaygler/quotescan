import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import ContactSection from "./ContactSection";

describe("ContactSection", () => {
  it("has id=contact so the nav bar can link straight to it", () => {
    const { container } = render(<ContactSection />);

    expect(container.querySelector("section#contact")).not.toBeNull();
  });
});
