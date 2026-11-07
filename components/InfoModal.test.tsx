import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import InfoModal from "./InfoModal";

function setup() {
  const user = userEvent.setup();
  render(
    <InfoModal label="What does this mean?" title="About this field">
      Helpful explanation
    </InfoModal>
  );
  return { user, trigger: screen.getByRole("button", { name: "What does this mean?" }) };
}

describe("InfoModal", () => {
  it("starts closed", () => {
    setup();

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("does not open on hover", async () => {
    const { user, trigger } = setup();

    await user.hover(trigger);

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("opens a titled modal dialog with the explanation when pressed", async () => {
    const { user, trigger } = setup();

    await user.click(trigger);

    const dialog = screen.getByRole("dialog", { name: "About this field" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(dialog).toHaveTextContent("Helpful explanation");
  });

  it("moves focus into the dialog, and back to the trigger when closed", async () => {
    const { user, trigger } = setup();

    await user.click(trigger);
    expect(screen.getByRole("button", { name: "Close" })).toHaveFocus();

    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it("closes with Escape", async () => {
    const { user, trigger } = setup();
    await user.click(trigger);

    await user.keyboard("{Escape}");

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("closes when clicking the backdrop, but not when clicking inside the dialog", async () => {
    const { user, trigger } = setup();
    await user.click(trigger);

    await user.click(screen.getByText("Helpful explanation"));
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    await user.click(screen.getByTestId("info-modal-backdrop"));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("never submits a surrounding form", async () => {
    const user = userEvent.setup();
    let submitted = false;
    render(
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitted = true;
        }}
      >
        <InfoModal label="Info" title="Title">
          Text
        </InfoModal>
      </form>
    );

    await user.click(screen.getByRole("button", { name: "Info" }));
    await user.click(screen.getByRole("button", { name: "Close" }));

    expect(submitted).toBe(false);
  });
});
