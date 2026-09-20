import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import SurveyForm from "./SurveyForm";
import { decodeVin } from "@/lib/decode-vin";

vi.mock("@/lib/decode-vin", () => ({
  decodeVin: vi.fn(),
}));

const decodeVinMock = vi.mocked(decodeVin);

async function fillStep1(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("First name"), "Jane");
  await user.type(screen.getByLabelText("Last name"), "Doe");
  await user.type(
    screen.getByPlaceholderText(/street address/i),
    "123 Main St"
  );
  await user.type(screen.getByLabelText("Email"), "jane@example.com");
  await user.type(screen.getByLabelText("Phone"), "5551234567");
}

// Step 1's required fields must be filled for the form's native validation to
// let the "Next" submit through, so filling step 1 is baked into this helper.
async function goToStep2(user: ReturnType<typeof userEvent.setup>) {
  await fillStep1(user);
  await user.click(screen.getByRole("button", { name: "Next" }));
}

async function goToStep3(user: ReturnType<typeof userEvent.setup>) {
  await goToStep2(user);
  await user.selectOptions(screen.getByLabelText("Years licensed"), "5+");
  await user.type(screen.getByLabelText("Date of birth"), "1990-01-01");
  await user.type(screen.getByLabelText("Driver license number"), "D123");
  await user.click(screen.getByRole("button", { name: "Next" }));
}

describe("SurveyForm", () => {
  beforeEach(() => {
    decodeVinMock.mockReset();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: true, json: async () => ({ ok: true }) })
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renders step 1 fields on initial render", () => {
    render(<SurveyForm businessId="test-business" />);

    expect(screen.getByLabelText("First name")).toBeInTheDocument();
    expect(screen.getByLabelText("Last name")).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toBeInTheDocument();
    expect(screen.getByLabelText("Phone")).toBeInTheDocument();
  });

  it("disables the Back button on step 1", () => {
    render(<SurveyForm businessId="test-business" />);

    expect(screen.getByRole("button", { name: "Back" })).toBeDisabled();
  });

  it("formats phone number input as the user types", async () => {
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);

    await user.type(screen.getByLabelText("Phone"), "5551234567");

    expect(screen.getByLabelText("Phone")).toHaveValue("(555) 123-4567");
  });

  it("shows a validation message and stays on step 1 when required fields are empty", async () => {
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);

    await user.click(screen.getByRole("button", { name: "Next" }));

    expect(
      screen.getByText("Please fill in the highlighted fields.")
    ).toBeInTheDocument();
    expect(screen.queryByLabelText("Date of birth")).not.toBeInTheDocument();
  });

  it("clears the validation message once the step is completed successfully", async () => {
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);
    await user.click(screen.getByRole("button", { name: "Next" }));

    await goToStep2(user);

    expect(
      screen.queryByText("Please fill in the highlighted fields.")
    ).not.toBeInTheDocument();
  });

  it("moves to step 2 when Next is clicked, and back to step 1 with Back", async () => {
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);

    await goToStep2(user);
    expect(screen.getByLabelText("Date of birth")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.getByLabelText("First name")).toBeInTheDocument();
  });

  it("shows the primary driver's name as the first driver's heading on step 2", async () => {
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);

    await goToStep2(user);

    expect(screen.getByText("Jane Doe (you)")).toBeInTheDocument();
  });

  it("adds and removes an additional driver on step 2", async () => {
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);
    await goToStep2(user);

    await user.click(screen.getByRole("button", { name: "+ Add driver" }));
    expect(screen.getByText("Driver 2")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Remove driver" }));
    expect(screen.queryByText("Driver 2")).not.toBeInTheDocument();
  });

  it("shows a free-text field when 'Other' relationship is selected for an additional driver", async () => {
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);
    await goToStep2(user);
    await user.click(screen.getByRole("button", { name: "+ Add driver" }));

    await user.selectOptions(screen.getByLabelText("Relationship"), "Other");

    expect(
      screen.getByPlaceholderText("Please specify")
    ).toBeInTheDocument();
  });

  it("lets the user type a custom relationship after selecting 'Other'", async () => {
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);
    await goToStep2(user);
    await user.click(screen.getByRole("button", { name: "+ Add driver" }));
    await user.selectOptions(screen.getByLabelText("Relationship"), "Other");

    await user.type(screen.getByPlaceholderText("Please specify"), "Cousin");

    expect(screen.getByPlaceholderText("Please specify")).toHaveValue(
      "Cousin"
    );
  });

  it("sets a standard (non-Other) relationship for an additional driver", async () => {
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);
    await goToStep2(user);
    await user.click(screen.getByRole("button", { name: "+ Add driver" }));

    await user.selectOptions(screen.getByLabelText("Relationship"), "Spouse");

    expect(screen.getByLabelText("Relationship")).toHaveValue("Spouse");
    expect(screen.queryByPlaceholderText("Please specify")).not.toBeInTheDocument();
  });

  it("fills in the full name field for an additional driver", async () => {
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);
    await goToStep2(user);
    await user.click(screen.getByRole("button", { name: "+ Add driver" }));

    await user.type(screen.getByLabelText("Full name"), "John Smith");

    expect(screen.getByLabelText("Full name")).toHaveValue("John Smith");
  });

  it("moves to step 3 with the vehicle fields", async () => {
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);

    await goToStep3(user);

    expect(screen.getByLabelText("VIN")).toBeInTheDocument();
    expect(screen.getByLabelText("Coverage")).toBeInTheDocument();
  });

  it("uppercases VIN input as it is typed", async () => {
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);
    await goToStep3(user);

    await user.type(screen.getByLabelText("VIN"), "1hgcm82633a00435");

    expect(screen.getByLabelText("VIN")).toHaveValue("1HGCM82633A00435");
  });

  it("decodes the VIN and fills year/make/model once 17 characters are entered", async () => {
    decodeVinMock.mockResolvedValue({
      year: "2003",
      make: "HONDA",
      model: "Accord",
    });
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);
    await goToStep3(user);

    await user.type(screen.getByLabelText("VIN"), "1hgcm82633a004352");

    expect(decodeVinMock).toHaveBeenCalledWith("1HGCM82633A004352");
    await waitFor(() =>
      expect(screen.getByLabelText("Year")).toHaveValue("2003")
    );
    expect(screen.getByLabelText("Make")).toHaveValue("HONDA");
    expect(screen.getByLabelText("Model")).toHaveValue("Accord");
  });

  it("does not overwrite year/make/model when VIN decoding fails", async () => {
    decodeVinMock.mockResolvedValue(null);
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);
    await goToStep3(user);

    await user.type(screen.getByLabelText("VIN"), "1hgcm82633a004352");

    await waitFor(() => expect(decodeVinMock).toHaveBeenCalled());
    expect(screen.getByLabelText("Year")).toHaveValue("");
  });

  it("lets the user manually edit year, make, and model", async () => {
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);
    await goToStep3(user);

    await user.type(screen.getByLabelText("Year"), "2020");
    await user.type(screen.getByLabelText("Make"), "Ford");
    await user.type(screen.getByLabelText("Model"), "Focus");

    expect(screen.getByLabelText("Year")).toHaveValue("2020");
    expect(screen.getByLabelText("Make")).toHaveValue("Ford");
    expect(screen.getByLabelText("Model")).toHaveValue("Focus");
  });

  it("adds and removes an additional vehicle on step 3", async () => {
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);
    await goToStep3(user);

    await user.click(screen.getByRole("button", { name: "+ Add vehicle" }));
    expect(screen.getByText("Vehicle 2")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Remove vehicle" }));
    expect(screen.queryByText("Vehicle 2")).not.toBeInTheDocument();
  });

  it("only updates the edited vehicle, leaving other vehicles unchanged", async () => {
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);
    await goToStep3(user);
    await user.type(screen.getByLabelText("Make"), "Ford");
    await user.click(screen.getByRole("button", { name: "+ Add vehicle" }));

    const makeInputs = screen.getAllByLabelText("Make");
    await user.type(makeInputs[1], "Toyota");

    expect(makeInputs[0]).toHaveValue("Ford");
    expect(makeInputs[1]).toHaveValue("Toyota");
  });

  it("submits the full payload and shows a thank-you message on success", async () => {
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);

    await goToStep2(user);
    await user.selectOptions(screen.getByLabelText("Years licensed"), "5+");
    await user.type(screen.getByLabelText("Date of birth"), "1990-01-01");
    await user.type(screen.getByLabelText("Driver license number"), "D123");
    await user.click(screen.getByRole("button", { name: "Next" }));

    await user.type(screen.getByLabelText("VIN"), "1HGCM82633A004352");
    await user.selectOptions(screen.getByLabelText("Coverage"), "Basic");

    await user.click(screen.getByRole("button", { name: "Submit" }));

    await waitFor(() =>
      expect(screen.getByText("Thank you!")).toBeInTheDocument()
    );

    expect(fetch).toHaveBeenCalledWith(
      "/api/submit-survey",
      expect.objectContaining({
        method: "POST",
        headers: { "Content-Type": "application/json" },
      })
    );
    const body = JSON.parse(
      (fetch as ReturnType<typeof vi.fn>).mock.calls[0][1].body
    );
    expect(body.businessId).toBe("test-business");
    expect(body.primaryDriver.firstName).toBe("Jane");
    expect(body.primaryDriver.phone).toBe("(555) 123-4567");
    expect(body.vehicles[0].vin).toBe("1HGCM82633A004352");
  });

  it("shows an error message when submission fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: false, json: async () => ({}) })
    );
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);
    await goToStep3(user);
    await user.selectOptions(screen.getByLabelText("Coverage"), "Basic");
    await user.type(screen.getByLabelText("VIN"), "1HGCM82633A004352");

    await user.click(screen.getByRole("button", { name: "Submit" }));

    await waitFor(() =>
      expect(
        screen.getByText("Something went wrong. Please try again.")
      ).toBeInTheDocument()
    );
    expect(screen.queryByText("Thank you!")).not.toBeInTheDocument();
  });

  it("shows an error message when the network request throws", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network")));
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);
    await goToStep3(user);
    await user.selectOptions(screen.getByLabelText("Coverage"), "Basic");
    await user.type(screen.getByLabelText("VIN"), "1HGCM82633A004352");

    await user.click(screen.getByRole("button", { name: "Submit" }));

    await waitFor(() =>
      expect(
        screen.getByText("Something went wrong. Please try again.")
      ).toBeInTheDocument()
    );
  });

  it("disables the submit button and shows 'Submitting...' while the request is in flight", async () => {
    let resolveFetch: (value: unknown) => void = () => {};
    vi.stubGlobal(
      "fetch",
      vi.fn().mockReturnValue(
        new Promise((resolve) => {
          resolveFetch = resolve;
        })
      )
    );
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);
    await goToStep3(user);
    await user.selectOptions(screen.getByLabelText("Coverage"), "Basic");
    await user.type(screen.getByLabelText("VIN"), "1HGCM82633A004352");

    await user.click(screen.getByRole("button", { name: "Submit" }));

    const submitButton = screen.getByRole("button", { name: "Submitting..." });
    expect(submitButton).toBeDisabled();

    resolveFetch({ ok: true, json: async () => ({ ok: true }) });
    await waitFor(() =>
      expect(screen.getByText("Thank you!")).toBeInTheDocument()
    );
  });
});
