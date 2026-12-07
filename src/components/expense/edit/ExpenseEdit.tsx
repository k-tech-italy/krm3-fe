import React, { useState } from "react";
import { AxiosError } from "axios";
import { ExpenseError, ExpenseInterface } from "../../../restapi/types";
import { useEditExpense } from "../../../hooks/useExpense";
import { useGetCurrentUser } from "../../../hooks/useAuth";
import { ExpenseEditForm } from "./ExpenseEditForm";
import { validateExpense } from "../../../utils/validationExpenseForm";
import { parseApiErrors } from "../../../utils/apiErrors";
import "react-datepicker/dist/react-datepicker.css";
import "../expense.css";
import Krm3Modal from "../../commons/krm3Modal";

// the API errors the form shows next to their field; any other is listed above the buttons
const FORM_FIELDS = [
  "day",
  "amountCurrency",
  "category",
  "documentType",
  "paymentType",
  "currency",
  "image",
  "amountReimbursement",
];

/** The messages of an API error that the form cannot show next to a field. */
function generalMessages(err: AxiosError): string[] {
  const { fields, general } = parseApiErrors(err);
  const messages = general.map((message) =>
    // e.g. the HTML page of a request refused before reaching the API
    /<html/i.test(message) ? `Request failed (${err.response?.status ?? err.message})` : message
  );
  for (const [field, fieldMessages] of Object.entries(fields)) {
    if (!FORM_FIELDS.includes(field)) messages.push(...fieldMessages.map((m) => `${field}: ${m}`));
  }
  return messages;
}

interface Props {
  expense: ExpenseInterface;
  onClose: () => void;
  show: boolean;
}

export function ExpenseEdit(props: Props) {
  const { mutate, isLoading } = useEditExpense();
  const [expenseError, setExpenseError] = useState<ExpenseError>();
  const [errorMessages, setErrorMessages] = useState<string[]>([]);
  // an attachment still being read is not in the expense yet: saving waits for it
  const [isReadingFile, setIsReadingFile] = useState(false);
  const saveDisabled = isLoading || isReadingFile;
  const { userCan } = useGetCurrentUser();
  // same rule as the backend (ExpenseCreateSerializer)
  const canSetReimbursement =
    userCan(["core.view_any_expense"]) || userCan(["core.manage_any_expense"]);

  function handleExpense(e: ExpenseInterface) {
    // the API refuses the reimbursement amount from other users; a cleared amount is sent as null.
    // Changed in place, like the form does: an image still being read is added to this same object
    if (!canSetReimbursement) {
      delete e.amountReimbursement;
    } else if (e.amountReimbursement === "") {
      e.amountReimbursement = null as unknown as string;
    }
    mutate(
      { id: e.id, params: e },
      {
        onSuccess: () => props.onClose(),
        onError: (err: AxiosError) => {
          setExpenseError(parseApiErrors(err).fields as unknown as ExpenseError);
          setErrorMessages(generalMessages(err));
        },
      }
    );
  }

  function saveData() {
    setErrorMessages([]);
    validateExpense(props.expense)
      .then((res) => handleExpense(res))
      .catch((err) => setExpenseError(err));
  }

  if (!props.show) return null;

  return (
    <Krm3Modal
      open={props.show}
      onClose={props.onClose}
      title={!props.expense?.id ? "Add Expense" : "Edit Expense"}
    >
      <>
        <ExpenseEditForm
          expense={props.expense}
          error={expenseError}
          canSetReimbursement={canSetReimbursement}
          onFileReading={setIsReadingFile}
        />
        {errorMessages.length > 0 && (
          <div
            data-testid="expense-save-errors"
            className="mx-6 mt-4 p-3 bg-red-100 text-red-700 rounded-lg"
          >
            {errorMessages.map((message) => (
              <p key={message}>{message}</p>
            ))}
          </div>
        )}
        <div className="flex justify-end items-center p-6 space-x-4">
          <button
            data-testid="close-button"
            className="px-4 py-2 bg-gray-300 text-gray-700 rounded-lg hover:bg-gray-400 focus:outline-none"
            onClick={props.onClose}
          >
            Close
          </button>
          <button
            className={`px-4 py-2 text-white rounded-lg focus:outline-none ${
              saveDisabled
                ? "bg-yellow-400 cursor-not-allowed"
                : "bg-krm3-primary hover:bg-krm3-primary-dark"
            }`}
            disabled={saveDisabled}
            data-testid="save-button"
            onClick={saveData}
          >
            {isLoading ? (
              <div className="flex items-center">
                <div
                  className="spinner-border animate-spin inline-block w-4 h-4 border-2 rounded-full mr-2"
                  role="status"
                >
                  <span className="visually-hidden">Loading...</span>
                </div>
              </div>
            ) : isReadingFile ? (
              <>Loading file...</>
            ) : (
              <>Save</>
            )}
          </button>
        </div>
      </>
    </Krm3Modal>
  );
}
