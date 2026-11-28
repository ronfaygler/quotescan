import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AddressField, { preloadGooglePlacesLibrary } from "./AddressField";

describe("AddressField", () => {
  it("renders a text input with the given value", () => {
    render(<AddressField value="123 Main St" onChange={() => {}} />);

    expect(screen.getByPlaceholderText(/street address/i)).toHaveValue(
      "123 Main St"
    );
  });

  it("calls onChange with the new value when the user types", async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<AddressField value="" onChange={onChange} />);

    await user.type(screen.getByPlaceholderText(/street address/i), "A");

    expect(onChange).toHaveBeenCalledWith("A");
  });

  it("marks the input as required when required is passed", () => {
    render(<AddressField value="" onChange={() => {}} required />);

    expect(screen.getByPlaceholderText(/street address/i)).toBeRequired();
  });

  it("does not mark the input as required by default", () => {
    render(<AddressField value="" onChange={() => {}} />);

    expect(screen.getByPlaceholderText(/street address/i)).not.toBeRequired();
  });

  it("does nothing when preloaded without a configured Google Places API key", () => {
    expect(() => preloadGooglePlacesLibrary()).not.toThrow();
  });
});
