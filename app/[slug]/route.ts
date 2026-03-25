import { NextRequest, NextResponse } from "next/server";
import { notFound } from "next/navigation";
import dbConnect from "@/lib/mongodb";
import Url from "@/models/Url";

function isSafeRedirectTarget(href: string): boolean {
  try {
    const u = new URL(href);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

export async function GET(
  _req: NextRequest,
  { params }: { params: { slug: string } }
) {
  await dbConnect();

  const slug = params.slug;

  const doc = await Url.findOneAndUpdate(
    {
      $and: [
        { $or: [{ slug }, { shortCode: slug }] },
        {
          $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
        },
      ],
    },
    { $inc: { clicks: 1 } },
    { new: true }
  );

  if (!doc) {
    notFound();
  }

  const target = doc.originalUrl;
  if (!isSafeRedirectTarget(target)) {
    notFound();
  }

  const res = NextResponse.redirect(target, 302);
  res.headers.set("Cache-Control", "no-store, no-cache, must-revalidate");
  res.headers.set("Pragma", "no-cache");
  return res;
}
