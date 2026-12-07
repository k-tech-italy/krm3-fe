import { vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AxiosError } from "axios";
import { ExpenseEdit } from "./ExpenseEdit.tsx";
import * as useExpense from "../../../hooks/useExpense";
import * as useAuth from "../../../hooks/useAuth";
import { ExpenseInterface } from "../../../restapi/types";

vi.mock("./LimitBudget", () => ({ default: () => <div>Mocked LimitBudget</div> }));

/** A refused save is never silent: field errors are shown by their field, any other above the buttons. */
describe("ExpenseEdit save errors", () => {
  const expense = {
    mission: 2,
    currency: "PLN",
    amountCurrency: "10",
    day: "2025-02-10",
    detail: "",
    category: { active: true, id: 1, str: "", title: "Lodging" },
    documentType: { active: true, default: false, id: 1, title: "doc_type_1" },
    paymentType: { active: true, id: 1, title: "card", str: "card" },
  } as unknown as ExpenseInterface;

  function failWith(status: number, data: unknown) {
    const error = { message: "Request failed", response: { status, data } } as AxiosError;
    vi.spyOn(useExpense, "useEditExpense").mockImplementation(
      () =>
        ({
          mutate: (_args: unknown, options: { onError: (err: AxiosError) => void }) =>
            options.onError(error),
          isLoading: false,
        }) as unknown as ReturnType<typeof useExpense.useEditExpense>
    );
  }

  async function save() {
    render(<ExpenseEdit show={true} onClose={vi.fn()} expense={{ ...expense }} />);
    fireEvent.click(screen.getByTestId("save-button"));
  }

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(useAuth, "useGetCurrentUser").mockReturnValue({
      userCan: () => false,
    } as unknown as ReturnType<typeof useAuth.useGetCurrentUser>);
    for (const hook of [
      "useGetCategories",
      "useGetCurrencies",
      "useGetTypeOfPayment",
      "useGetDocumentType",
    ] as const) {
      vi.spyOn(useExpense, hook).mockReturnValue({ results: [] } as never);
    }
  });

  afterEach(async () => {
    cleanup();
    // wait for react-modal's cleanup timeout (300ms)
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 350));
    });
  });

  it("shows the attachment error by the attachment field", async () => {
    failWith(400, { image: ["The file must be sent as a base64 data URL."] });
    await save();
    await waitFor(() =>
      expect(screen.getByText("The file must be sent as a base64 data URL.")).toBeInTheDocument()
    );
    expect(screen.queryByTestId("expense-save-errors")).not.toBeInTheDocument();
  });

  it("lists errors of fields not in the form", async () => {
    failWith(400, { mission: ["You can only add expenses to your own missions"] });
    await save();
    await waitFor(() =>
      expect(screen.getByTestId("expense-save-errors")).toHaveTextContent(
        "mission: You can only add expenses to your own missions"
      )
    );
  });

  it("shows a short message instead of an HTML error page", async () => {
    failWith(400, "<!doctype html><html><title>Bad Request (400)</title></html>");
    await save();
    await waitFor(() =>
      expect(screen.getByTestId("expense-save-errors")).toHaveTextContent("Request failed (400)")
    );
    expect(screen.getByTestId("expense-save-errors")).not.toHaveTextContent("doctype");
  });
});
