import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import Home from "./page";

describe("Home", () => {
  it("renders the QR scan prompt", () => {
    render(<Home />);

    expect(
      screen.getByText(/scan a qr code at a partner business/i)
    ).toBeInTheDocument();
  });
});
