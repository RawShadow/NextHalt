// The rules for the forms. Each function looks at the values of one form and returns a list
// of what is wrong, in the order of the fields. An empty list means that everything is fine.
import { toNumber } from "./utils.js";

export function checkConversion(amount, from, to) {
  const errors = [];

  if (amount.trim() === "") {
    errors.push({ field: "amount", text: "Enter an amount" });
  } else if (!Number.isFinite(toNumber(amount))) {
    errors.push({ field: "amount", text: "Use digits only, such as 1,50,000" });
  } else if (toNumber(amount) <= 0) {
    errors.push({ field: "amount", text: "The amount must be more than zero" });
  }

  if (from === "") errors.push({ field: "from", text: "Choose the currency you have" });

  if (to === "") {
    errors.push({ field: "to", text: "Choose the currency you want" });
  } else if (to === from) {
    errors.push({ field: "to", text: "Choose two different currencies" });
  }

  return errors;
}
