import type { InboxConversation } from "@/api/types";

export const customerName = (c: InboxConversation) => [c.customer?.first_name, c.customer?.last_name].filter(Boolean).join(" ") || "Customer";
