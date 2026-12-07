import { vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ExpenseEdit } from "./ExpenseEdit.tsx";
import * as useExpense from "../../../hooks/useExpense";
import * as useAuth from "../../../hooks/useAuth";
import { ExpenseInterface } from "../../../restapi/types";

vi.mock("./LimitBudget", () => ({ default: () => <div>Mocked LimitBudget</div> }));

/** The reimbursement amount is shown and sent only with view_any/manage_any_expense; categories show the full title. */
describe("ExpenseEdit reimbursement permission and category title", () => {
  const expense = {
    id: 456,
    mission: 2,
    currency: "PLN",
    amountCurrency: "201",
    amountReimbursement: "202",
    day: "2025-02-10",
    detail: "",
    category: { active: true, id: 2, str: "", title: "Train" },
    documentType: { active: true, default: false, id: 1, title: "doc_type_1" },
    paymentType: { active: true, id: 1, title: "card", str: "card" },
  } as unknown as ExpenseInterface;

  const mutate = vi.fn();

  function mockUser(perms: string[]) {
    vi.spyOn(useAuth, "useGetCurrentUser").mockReturnValue({
      userCan: (required: string[]) => required.every((p) => perms.includes(p)),
    } as unknown as ReturnType<typeof useAuth.useGetCurrentUser>);
  }

  function renderEdit(e: ExpenseInterface = expense) {
    render(<ExpenseEdit show={true} onClose={vi.fn()} expense={{ ...e }} />);
  }

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(useExpense, "useEditExpense").mockImplementation(
      () =>
        ({ mutate, isLoading: false }) as unknown as ReturnType<typeof useExpense.useEditExpense>
    );
    vi.spyOn(useExpense, "useGetCategories").mockReturnValue({
      results: [
        { id: 1, title: "Travel", fullTitle: "Travel" },
        { id: 2, title: "Train", fullTitle: "Travel:Train" },
      ],
    } as unknown as ReturnType<typeof useExpense.useGetCategories>);
    vi.spyOn(useExpense, "useGetCurrencies").mockReturnValue({
      results: [{ id: 1, iso3: "PLN" }],
    } as unknown as ReturnType<typeof useExpense.useGetCurrencies>);
    vi.spyOn(useExpense, "useGetTypeOfPayment").mockReturnValue({
      results: [
        { id: 1, title: "card", parent: 3 },
        { id: 3, title: "Company", parent: null },
      ],
    } as unknown as ReturnType<typeof useExpense.useGetTypeOfPayment>);
    vi.spyOn(useExpense, "useGetDocumentType").mockReturnValue({
      results: [{ id: 1, title: "doc_type_1" }],
    } as unknown as ReturnType<typeof useExpense.useGetDocumentType>);
  });

  afterEach(async () => {
    cleanup();
    // wait for react-modal's cleanup timeout (300ms)
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 350));
    });
  });

  it.each([
    { perms: [], visible: false, id: "no-permission" },
    { perms: ["core.view_any_expense"], visible: true, id: "view-only" },
    { perms: ["core.manage_any_expense"], visible: true, id: "manager" },
  ])("reimbursement amount visible and sent: $id", async ({ perms, visible }) => {
    mockUser(perms);
    renderEdit();

    expect(!!screen.queryByTestId("amount-reimbursement-input")).toBe(visible);

    fireEvent.click(screen.getByTestId("save-button"));
    await waitFor(() => expect(mutate).toHaveBeenCalled());
    const params = mutate.mock.calls[0][0].params;
    if (visible) {
      expect(params.amountReimbursement).toBe("202");
    } else {
      expect(params).not.toHaveProperty("amountReimbursement");
    }
  });

  it("sends a cleared reimbursement amount as null", async () => {
    mockUser(["core.manage_any_expense"]);
    renderEdit();

    fireEvent.change(screen.getByTestId("amount-reimbursement-input"), { target: { value: "" } });
    fireEvent.click(screen.getByTestId("save-button"));

    await waitFor(() => expect(mutate).toHaveBeenCalled());
    expect(mutate.mock.calls[0][0].params.amountReimbursement).toBeNull();
  });

  it("shows categories with their parents' titles", () => {
    mockUser([]);
    renderEdit();

    expect(screen.getByText("Travel:Train")).toBeInTheDocument();
    fireEvent.keyDown(screen.getByLabelText("Categoria"), { key: "ArrowDown" });
    expect(screen.getByText("Travel")).toBeInTheDocument();
  });

  it("shows payment types with their full titles, each after its parent", () => {
    mockUser([]);
    renderEdit();

    expect(screen.getByText("Company:card")).toBeInTheDocument();
    fireEvent.keyDown(screen.getByLabelText("Tipo di Pagamento"), { key: "ArrowDown" });
    // the react-select menu items, not the native currency <option>s
    const options = screen.getAllByRole("option").filter((o) => o.tagName !== "OPTION");
    expect(options.map((o) => o.textContent)).toEqual(["Company", "Company:card"]);
  });
});
