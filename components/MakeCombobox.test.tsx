import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import MakeCombobox from "./MakeCombobox";

const onChangeSpy = vi.fn();
const latestMake = () => onChangeSpy.mock.lastCall?.[0];

function Harness({ initial = "" }: { initial?: string }) {
  const [make, setMake] = useState(initial);
  return (
    <form onSubmit={(e) => e.preventDefault()}>
      <label htmlFor="make">Make</label>
      <MakeCombobox
        id="make"
        value={make}
        onChange={(m) => {
          onChangeSpy(m);
          setMake(m);
        }}
        inputClassName=""
      />
      <button type="button">Elsewhere</button>
    </form>
  );
}

function setup(initial?: string) {
  onChangeSpy.mockClear();
  const user = userEvent.setup();
  render(<Harness initial={initial} />);
  return { user, input: screen.getByRole("combobox", { name: "Make" }) };
}

const optionNames = () =>
  within(screen.getByRole("listbox")).getAllByRole("option").map((o) => o.textContent);

describe("MakeCombobox", () => {
  it("opens a list of makes, ending with Other, when clicked", async () => {
    const { user, input } = setup();

    await user.click(input);

    expect(input).toHaveAttribute("aria-expanded", "true");
    const names = optionNames();
    expect(names).toContain("Toyota");
    expect(names.at(-1)).toBe("Other");
  });

  it("filters the list as the user types", async () => {
    const { user, input } = setup();

    await user.type(input, "mer");

    const names = optionNames();
    expect(names).toContain("Mercedes-Benz");
    expect(names).toContain("Mercury");
    expect(names).not.toContain("Toyota");
    expect(names.at(-1)).toBe("Other");
  });

  it("selects a make by clicking it and closes the list", async () => {
    const { user, input } = setup();
    await user.type(input, "mer");

    await user.click(screen.getByRole("option", { name: "Mercedes-Benz" }));

    expect(input).toHaveValue("Mercedes-Benz");
    expect(latestMake()).toBe("Mercedes-Benz");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("selects with the keyboard: arrow down, then Enter", async () => {
    const { user, input } = setup();
    await user.type(input, "toy");

    await user.keyboard("{ArrowDown}{Enter}");

    expect(latestMake()).toBe("Toyota");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("closes the list with Escape", async () => {
    const { user, input } = setup();
    await user.click(input);

    await user.keyboard("{Escape}");

    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("treats a typed make on the list as valid, in any case, and tidies its casing on blur", async () => {
    const { user, input } = setup();

    await user.type(input, "honda");
    expect(input).toBeValid();

    await user.click(screen.getByRole("button", { name: "Elsewhere" }));
    expect(input).toHaveValue("Honda");
  });

  it("marks text that isn't a known make as invalid", async () => {
    const { user, input } = setup();

    await user.type(input, "te");

    expect(input).toBeInvalid();
  });

  it("choosing Other reveals a required text field for the make", async () => {
    const { user, input } = setup();
    await user.click(input);

    await user.click(screen.getByRole("option", { name: "Other" }));

    const other = screen.getByLabelText("Other make");
    expect(other).toHaveFocus();
    expect(other).toBeRequired();
    expect(input).toHaveValue("Other");
    expect(input).toBeValid();

    await user.type(other, "Shelby");
    expect(latestMake()).toBe("Shelby");
  });

  it("shows a previously entered Other make when it comes back on screen", () => {
    setup("Shelby");

    expect(screen.getByRole("combobox", { name: "Make" })).toHaveValue("Other");
    expect(screen.getByLabelText("Other make")).toHaveValue("Shelby");
  });
});
