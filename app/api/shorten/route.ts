import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/mongodb";
import Url from "@/models/Url";
import { customAlphabet } from "nanoid";

// URL-safe characters, avoids ambiguous chars like 0/O, 1/l/I
const nanoid = customAlphabet(
  "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789",
  6
);

function isValidUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export async function POST(req: NextRequest) {
  try {
    await dbConnect();

    const body = await req.json();
    const { url, customAlias, customCode, expiresIn } = body as {
      url: string;
      customAlias?: string;
      customCode?: string;
      expiresIn?: number; // days
    };

    const requestedCode = (customCode ?? customAlias)?.trim();

    if (!url || !isValidUrl(url)) {
      return NextResponse.json(
        { error: "A valid URL is required." },
        { status: 400 }
      );
    }

    // Determine slug: user-specified code or random
    let slug =
      requestedCode?.toLowerCase().replace(/\s+/g, "-") || nanoid();

    // Validate custom code format when provided
    if (requestedCode && !/^[a-zA-Z0-9_-]{3,30}$/.test(slug)) {
      return NextResponse.json(
        {
          error:
            "Custom alias must be 3–30 characters, using only letters, numbers, hyphens, or underscores.",
        },
        { status: 400 }
      );
    }

    // Check for slug collision
    const existing = await Url.findOne({ slug });
    if (existing) {
      if (requestedCode) {
        return NextResponse.json(
          { error: "This custom alias is already taken. Try another." },
          { status: 409 }
        );
      }
      // Auto-generate a new one on collision (extremely rare)
      slug = nanoid();
    }

    const expiresAt = expiresIn
      ? new Date(Date.now() + expiresIn * 24 * 60 * 60 * 1000)
      : undefined;

    const newUrl = await Url.create({
      originalUrl: url,
      slug,
      shortCode: slug,
      customAlias: requestedCode || null,
      expiresAt,
    });

    const baseUrl =
      process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";

    return NextResponse.json({
      shortUrl: `${baseUrl}/${newUrl.slug}`,
      slug: newUrl.slug,
      originalUrl: newUrl.originalUrl,
      clicks: newUrl.clicks,
      createdAt: newUrl.createdAt,
      expiresAt: newUrl.expiresAt,
    });
  } catch (err) {
    console.error("[/api/shorten]", err);
    return NextResponse.json(
      { error: "Internal server error." },
      { status: 500 }
    );
  }
}
