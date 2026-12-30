import { handleUpload } from "@vercel/blob/client";
import { BlobError } from "@vercel/blob";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { reserveUploadSlot } from "@/lib/upload-quota";

const ALLOWED_CONTENT_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
];

const MAX_IMAGE_SIZE = 10 * 1024 * 1024;

type UploadBody = Parameters<typeof handleUpload>[0]["body"];

function isUploadBody(value: unknown): value is UploadBody {
  if (!value || typeof value !== "object") return false;
  const event = value as Record<string, unknown>;
  if (!event.payload || typeof event.payload !== "object") return false;
  const payload = event.payload as Record<string, unknown>;

  if (event.type === "blob.generate-client-token") {
    return (
      typeof payload.pathname === "string" &&
      payload.pathname.length > 0 &&
      typeof payload.multipart === "boolean" &&
      (payload.clientPayload === null || typeof payload.clientPayload === "string")
    );
  }
  if (event.type === "blob.upload-completed") {
    return Boolean(payload.blob && typeof payload.blob === "object");
  }
  return false;
}

export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  if (!isUploadBody(body)) {
    return NextResponse.json({ error: "Invalid upload event." }, { status: 400 });
  }

  if (body?.type === "blob.generate-client-token") {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "Sign in to upload images." }, { status: 401 });
    }
    if (!(await reserveUploadSlot(session.user.id))) {
      return NextResponse.json({ error: "Daily upload limit reached." }, { status: 429 });
    }
  }

  try {
    const result = await handleUpload({
      request,
      body,
      onBeforeGenerateToken: async () => {
        const session = await auth.api.getSession({
          headers: request.headers,
        });
        if (!session?.user) {
          throw new Error("Sign in to upload images.");
        }

        return {
          allowedContentTypes: ALLOWED_CONTENT_TYPES,
          maximumSizeInBytes: MAX_IMAGE_SIZE,
          addRandomSuffix: true,
          tokenPayload: JSON.stringify({ userId: session.user.id }),
        };
      },
      onUploadCompleted: async () => {
        // The client receives the blob URL from upload() and stores it on
        // the post, so there is nothing to persist here.
      },
    });

    return NextResponse.json(result);
  } catch (error) {
    if (
      body.type === "blob.upload-completed" &&
      error instanceof BlobError &&
      /callback signature/i.test(error.message)
    ) {
      return NextResponse.json({ error: "Invalid upload callback." }, { status: 400 });
    }
    throw error;
  }
}

export async function GET() {
  return NextResponse.json({ error: "Method not allowed." }, { status: 405 });
}
