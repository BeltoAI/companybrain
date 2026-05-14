import { AuditLog } from "@/models/AuditLog";
import { dbConnect } from "./mongodb";

export async function logEvent(input: {
  companyId: string;
  userId: string;
  eventType: string;
  message: string;
  appName?: string;
  routingMode?: "local" | "cloud";
  status?: string;
}) {
  await dbConnect();
  await AuditLog.create({
    companyId: input.companyId,
    userId: input.userId,
    eventType: input.eventType,
    message: input.message,
    appName: input.appName,
    routingMode: input.routingMode,
    status: input.status,
  });
}
