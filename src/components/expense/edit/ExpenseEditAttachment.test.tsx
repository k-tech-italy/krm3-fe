import { vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ExpenseEdit } from "./ExpenseEdit.tsx";
import * as useExpense from "../../../hooks/useExpense";
import * as useAuth from "../../../hooks/useAuth";
import { ExpenseInterface } from "../../../restapi/types";

vi.mock("./LimitBudget", () => ({ default: () => <div>Mocked LimitBudget</div> }));

/** Save is disabled while the chosen attachment is read, so the expense is never saved without it. */
describe("ExpenseEdit attachment", () => {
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
  const mutate = vi.fn();

  function chooseFile(content: string) {
    const file = new File([content], "receipt.png", { type: "image/png" });
    fireEvent.change(screen.getByTestId("image-input"), { target: { files: [file] } });
  }

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(useAuth, "useGetCurrentUser").mockReturnValue({
      userCan: () => false,
    } as unknown as ReturnType<typeof useAuth.useGetCurrentUser>);
    vi.spyOn(useExpense, "useEditExpense").mockImplementation(
      () =>
        ({ mutate, isLoading: false }) as unknown as ReturnType<typeof useExpense.useEditExpense>
    );
    for (const hook of [
      "useGetCategories",
      "useGetCurrencies",
      "useGetTypeOfPayment",
      "useGetDocumentType",
    ] as const) {
      vi.spyOn(useExpense, hook).mockReturnValue({ results: [] } as never);
    }
    render(<ExpenseEdit show={true} onClose={vi.fn()} expense={{ ...expense }} />);
  });

  afterEach(async () => {
    cleanup();
    // wait for react-modal's cleanup timeout (300ms)
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 350));
    });
  });

  it("disables save while the file is read, then saves it", async () => {
    chooseFile("some/path");

    const save = screen.getByTestId("save-button");
    expect(save).toBeDisabled();
    expect(save).toHaveTextContent("Loading file...");
    fireEvent.click(save);
    expect(mutate).not.toHaveBeenCalled();

    await waitFor(() => expect(save).toBeEnabled());
    expect(save).toHaveTextContent("Save");
    fireEvent.click(save);
    await waitFor(() => expect(mutate).toHaveBeenCalled());
    expect(mutate.mock.calls[0][0].params.image).toBe("data:image/png;base64,c29tZS9wYXRo");
  });

  it("keeps the last chosen file when one is chosen while another is read", async () => {
    chooseFile("first");
    chooseFile("second");

    const save = screen.getByTestId("save-button");
    await waitFor(() => expect(save).toBeEnabled());
    fireEvent.click(save);
    await waitFor(() => expect(mutate).toHaveBeenCalled());
    expect(mutate.mock.calls[0][0].params.image).toBe(`data:image/png;base64,${btoa("second")}`);
  });
});
