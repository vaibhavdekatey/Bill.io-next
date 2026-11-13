import { withAuth } from "@/lib/api-handler";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getOrganizationIdForUser, isOrgAdminOrOwner } from "@/lib/utils/helperFunctions";
import { v2 as cloudinary, type UploadApiResponse } from "cloudinary";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const MAX_LOGO_BYTES = 2 * 1024 * 1024; // 2 MB
const ALLOWED_LOGO_MIME_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);

const hasValidImageSignature = (buffer: Buffer, mimeType: string): boolean => {
  if (mimeType === "image/png") {
    return (
      buffer.length >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    );
  }

  if (mimeType === "image/jpeg") {
    return (
      buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff
    );
  }

  if (mimeType === "image/webp") {
    return (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
      buffer.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }

  return false;
};

// Helper function to extract public ID from Cloudinary URL
const extractPublicId = (url: string) => {
  try {
    const splitUrl = url.split("/upload/");
    if (splitUrl.length < 2) return null;

    let pathAfterUpload = splitUrl[1];
    const parts = pathAfterUpload.split("/");

    if (parts[0].match(/^v\d+$/)) {
      parts.shift();
    }

    const publicIdWithExtension = parts.join("/");
    const lastDotIndex = publicIdWithExtension.lastIndexOf(".");

    return lastDotIndex !== -1
      ? publicIdWithExtension.substring(0, lastDotIndex)
      : publicIdWithExtension;
  } catch (error) {
    return null;
  }
};

export const POST = withAuth(async (req, user) => {
    const organizationId = user.orgId || await getOrganizationIdForUser(user.userId);
    if (!organizationId) {
      return NextResponse.json(
        { message: "Organization not found for user" },
        { status: 404 },
      );
    }

    const isAdmin = await isOrgAdminOrOwner(user.userId, organizationId, user.orgRole);
    if (!isAdmin) {
      return NextResponse.json(
        { success: false, message: "Only organization Owners or Admins can upload a logo" },
        { status: 403 },
      );
    }

    const formData = await req.formData();
    const file = formData.get("logo") as File | null;

    if (!file) {
      return NextResponse.json(
        { success: false, message: "No logo file provided" },
        { status: 400 },
      );
    }

    if (!ALLOWED_LOGO_MIME_TYPES.has(file.type)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid logo format. Only PNG, JPEG, and WebP images are allowed.",
        },
        { status: 400 },
      );
    }

    if (file.size === 0 || file.size > MAX_LOGO_BYTES) {
      return NextResponse.json(
        {
          success: false,
          message: "Logo file must be between 1 byte and 2 MB.",
        },
        { status: 400 },
      );
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    if (buffer.length === 0 || buffer.length > MAX_LOGO_BYTES) {
      return NextResponse.json(
        {
          success: false,
          message: "Logo file must be between 1 byte and 2 MB.",
        },
        { status: 400 },
      );
    }

    if (!hasValidImageSignature(buffer, file.type)) {
      return NextResponse.json(
        {
          success: false,
          message: "File contents do not match the declared image format.",
        },
        { status: 400 },
      );
    }

    const org = await prisma.organization.findUnique({
      where: { id: organizationId },
      select: { logoUrl: true },
    });

    if (org?.logoUrl && org.logoUrl.includes("cloudinary.com")) {
      try {
        const publicId = extractPublicId(org.logoUrl);
        if (publicId) {
          await cloudinary.uploader.destroy(publicId);
        }
      } catch (e) {
        console.error("Error deleting old logo from Cloudinary:", e);
      }
    }

    try {
      const uploadResponse = await new Promise<UploadApiResponse>(
        (resolve, reject) => {
          const folderName = process.env.CLOUDINARY_FOLDER || "bill.io/logos";
          cloudinary.uploader
            .upload_stream({ folder: folderName }, (error, result) => {
              if (error || !result) reject(error ?? new Error("Upload failed"));
              else resolve(result);
            })
            .end(buffer);
        }
      );

      const logoUrl = uploadResponse.secure_url;

      await prisma.organization.update({
        where: { id: organizationId },
        data: { logoUrl },
      });

      return NextResponse.json(
        {
          statusCode: 200,
          data: { logoUrl },
          message: "Logo uploaded successfully",
          success: true,
        },
        { status: 200 },
      );
    } catch (error) {
      console.error("Cloudinary upload error:", error);
      return NextResponse.json(
        { message: "Failed to upload logo" },
        { status: 500 },
      );
    }
  });

export const PUT = withAuth(async (req, user) => {
    const organizationId = user.orgId || await getOrganizationIdForUser(user.userId);
    if (!organizationId) {
      return NextResponse.json(
        { message: "Organization not found for user" },
        { status: 404 },
      );
    }

    const body = await req.json();
    const logoUrl = body.logoUrl;
    if (!logoUrl || typeof logoUrl !== "string") {
      return NextResponse.json(
        { message: "logoUrl is required and must be a string" },
        { status: 400 },
      );
    }

    const org = await prisma.organization.findUnique({
      where: { id: organizationId },
      select: { logoUrl: true },
    });

    if (
      org?.logoUrl &&
      org.logoUrl.includes("cloudinary.com") &&
      org.logoUrl !== logoUrl
    ) {
      try {
        const publicId = extractPublicId(org.logoUrl);
        if (publicId) {
          await cloudinary.uploader.destroy(publicId);
        }
      } catch (e) {
        console.error("Error deleting old logo from Cloudinary:", e);
      }
    }

    await prisma.organization.update({
      where: { id: organizationId },
      data: { logoUrl },
    });

    return NextResponse.json(
      {
        statusCode: 200,
        data: { logoUrl },
        message: "Logo URL updated successfully",
        success: true,
      },
      { status: 200 },
    );
  });

export const DELETE = withAuth(async (_req, user) => {
    const organizationId = user.orgId || await getOrganizationIdForUser(user.userId);
    if (!organizationId) {
      return NextResponse.json(
        { message: "Organization not found for user" },
        { status: 404 },
      );
    }

    const isAdmin = await isOrgAdminOrOwner(user.userId, organizationId, user.orgRole);
    if (!isAdmin) {
      return NextResponse.json(
        { success: false, message: "Only organization Owners or Admins can remove the logo" },
        { status: 403 },
      );
    }

    const org = await prisma.organization.findUnique({
      where: { id: organizationId },
      select: { logoUrl: true },
    });

    if (org?.logoUrl && org.logoUrl.includes("cloudinary.com")) {
      try {
        const publicId = extractPublicId(org.logoUrl);
        if (publicId) {
          await cloudinary.uploader.destroy(publicId);
        }
      } catch (e) {
        console.error("Error deleting logo from Cloudinary:", e);
      }
    }

    await prisma.organization.update({
      where: { id: organizationId },
      data: { logoUrl: null },
    });

    return NextResponse.json(
      {
        statusCode: 200,
        data: null,
        message: "Logo removed successfully",
        success: true,
      },
      { status: 200 },
    );
  });
