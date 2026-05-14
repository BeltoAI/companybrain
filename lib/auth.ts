import { dbConnect } from "./mongodb";
import { readSessionUserId } from "./session";
import { User } from "@/models/User";
import { Company } from "@/models/Company";

export async function getCurrentUser() {
  const id = readSessionUserId();
  if (!id) return null;
  await dbConnect();
  const user = await User.findById(id).lean();
  return user;
}

export async function getCurrentContext() {
  const id = readSessionUserId();
  if (!id) return { user: null, company: null };
  await dbConnect();
  const user = await User.findById(id).lean();
  if (!user) return { user: null, company: null };
  const company = await Company.findOne({ ownerId: user._id }).lean();
  return { user, company };
}

export async function requireContext() {
  const ctx = await getCurrentContext();
  if (!ctx.user || !ctx.company) throw new Error("UNAUTHORIZED");
  return ctx as { user: NonNullable<typeof ctx.user>; company: NonNullable<typeof ctx.company> };
}
