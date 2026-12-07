import { vi } from "vitest";
import { fireEvent, render, screen, waitFor, cleanup } from "@testing-library/react";
import { ExpenseEdit } from "./ExpenseEdit.tsx";
import * as useExpense from "../../../hooks/useExpense";
import * as useAuth from "../../../hooks/useAuth";
import { act } from "react";

vi.mock("./LimitBudget", () => {
  return {
    default: () => <div>Mocked LimitBudget</div>,
  };
});

/** Picks an option of a react-select autocomplete, found by its aria-label. */
function pickOption(field: string, label: string) {
  fireEvent.keyDown(screen.getByLabelText(field), { key: "ArrowDown" });
  fireEvent.click(screen.getByText(label));
}

describe("ExpenseEdit", () => {
  const onCloseMock = vi.fn();
  const props = {
    show: true,
    onClose: onCloseMock,
    expense: {
      active: false,
      id: 456,
      currency: "PLN",
      title: "Second example title",
      amountCurrency: "201",
      amountReimbursement: "202",
      day: "2025-02-10",
      amountBase: "203",
      detail: "different details",
      image: "another/image/path",
      createdTs: "2025-02-01",
      modifiedTs: "2025-02-03",
      mission: 2,
      documentType: {
        active: true,
        default: false,
        id: 2,
        title: "doc_type_2",
      },
      category: {
        active: true,
        id: 1,
        str: "Lodging",
        title: "Lodging",
      },
      paymentType: {
        active: true,
        id: 1,
        title: "another payment type",
        str: "another payment type",
      } as const,
      reimbursement: 50,
    },
  };
  const mockedMutate = vi.fn((_variables, options?: { onSuccess?: () => void }) => {
    if (options && options.onSuccess) {
      options.onSuccess();
    }
  });
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(useAuth, "useGetCurrentUser").mockReturnValue({
      userCan: (required: string[]) => required.every((p) => p === "core.manage_any_expense"),
    } as unknown as ReturnType<typeof useAuth.useGetCurrentUser>);
    vi.spyOn(useExpense, "useEditExpense").mockImplementation(
      () =>
        ({
          mutate: mockedMutate,
          isLoading: false,
          isError: false,
          error: null,
        }) as unknown as ReturnType<typeof useExpense.useEditExpense>
    );
    vi.spyOn(useExpense, "useGetCategories").mockReturnValue({
      results: [
        { id: 1, title: "Lodging" },
        { id: 2, title: "Travel" },
      ],
    } as unknown as ReturnType<typeof useExpense.useGetCategories>);
    vi.spyOn(useExpense, "useGetCurrencies").mockReturnValue({
      results: [
        { id: 1, iso3: "PLN" },
        { id: 2, iso3: "EURO" },
      ],
    } as unknown as ReturnType<typeof useExpense.useGetCurrencies>);
    vi.spyOn(useExpense, "useGetTypeOfPayment").mockReturnValue({
      results: [
        { id: 1, title: "card" },
        { id: 2, title: "cash" },
      ],
    } as unknown as ReturnType<typeof useExpense.useGetTypeOfPayment>);
    vi.spyOn(useExpense, "useGetDocumentType").mockReturnValue({
      results: [
        { id: 1, title: "doc_type_1" },
        { id: 2, title: "doc_type_2" },
        { id: 3, title: "doc_type_3" },
      ],
    } as unknown as ReturnType<typeof useExpense.useGetDocumentType>);
  });

  afterEach(async () => {
    cleanup();
    // Wait for react-modal's cleanup timeout (300ms) to complete
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 350));
    });
  });

  it("renders correctly", () => {
    render(<ExpenseEdit {...props} />);
    expect(screen.getByText("Close")).toBeInTheDocument();
    expect(screen.getByText("Save")).toBeInTheDocument();
    expect(screen.queryByText("Mocked LimitBudget")).not.toBeInTheDocument();
    expect(screen.getByText("Data spesa")).toBeInTheDocument();
    expect(screen.getByText("Tipo Documento")).toBeInTheDocument();
    expect(screen.getByText("Importo")).toBeInTheDocument();
  });
  it("onClose function should be called", () => {
    render(<ExpenseEdit {...props} />);
    fireEvent.click(screen.getByTestId("close-button"));
    expect(onCloseMock).toBeCalled();
  });
  it("loading screen should be displayed", () => {
    vi.spyOn(useExpense, "useEditExpense").mockImplementation(
      () =>
        ({
          mutate: mockedMutate,
          isLoading: true,
          isError: false,
          error: null,
        }) as unknown as ReturnType<typeof useExpense.useEditExpense>
    );
    render(<ExpenseEdit {...props} />);
    expect(screen.getByText("Loading...")).toBeInTheDocument();
  });
  it("does not render when !show", () => {
    render(<ExpenseEdit {...props} show={false} />);
    expect(screen.queryByText("Close")).not.toBeInTheDocument();
    expect(screen.queryByText("Save")).not.toBeInTheDocument();
  });
  it("edit data and save", async () => {
    render(<ExpenseEdit {...props} />);
    const image = new File(["some/path"], "filename.png", { type: "image/png" });
    fireEvent.change(screen.getByTestId("currency-select"), { target: { value: "EURO" } });
    pickOption("Categoria", "Travel");
    pickOption("Tipo Documento", "doc_type_3");
    pickOption("Tipo di Pagamento", "cash");
    fireEvent.input(screen.getByTestId("currency-amount-input"), { target: { value: "222" } });
    fireEvent.input(screen.getByTestId("detail-input"), { target: { value: "some details" } });
    fireEvent.input(screen.getByTestId("amount-reimbursement-input"), { target: { value: "525" } });
    fireEvent.change(screen.getByTestId("image-input"), { target: { files: [image] } });
    fireEvent.change(document.getElementById("expense-edit-form-day-date-picker") as HTMLElement, {
      target: { value: "2025-02-02" },
    });
    await waitFor(() => expect(screen.getByTestId("save-button")).toBeEnabled());
    fireEvent.click(screen.getByTestId("save-button"));
    await waitFor(() => {
      expect(mockedMutate).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 456,
          params: expect.objectContaining({
            category: expect.objectContaining({
              id: 2,
              title: "Travel",
            }),
            day: "2025-02-02",
            amountCurrency: "222",
            amountReimbursement: "525",
            currency: "EURO",
            detail: "some details",
            image: "data:image/png;base64,c29tZS9wYXRo",
            documentType: expect.objectContaining({
              id: 3,
              title: "doc_type_3",
            }),
            paymentType: expect.objectContaining({
              id: 2,
              title: "cash",
            }),
          }),
        }),
        expect.objectContaining({
          onSuccess: expect.any(Function),
        })
      );
      expect(onCloseMock).toBeCalled();
    });
  });
});
