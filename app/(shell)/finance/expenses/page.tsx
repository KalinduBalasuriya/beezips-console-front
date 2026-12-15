import { redirect } from "next/navigation";
import { spendingsRoute } from "../../../../lib/routes";

/* Expenses now live on the Spendings page; old links and bookmarks land on
   its Expenses view. */
export default function Page() {
  redirect(spendingsRoute("expenses"));
}
