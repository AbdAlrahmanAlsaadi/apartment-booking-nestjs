import { BadRequestException } from "@nestjs/common";
import { randomUUID } from "crypto";
import { Request } from "express";
import { diskStorage } from "multer";
import { mkdirSync } from "fs";
import { extname, join } from "path";

const allowedImageTypes = ["image/jpeg", "image/png", "image/webp"];

export function imageUploadOptions(
  kind: "registration" | "avatar" | "apartment",
) {
  return {
    limits: { fileSize: 5 * 1024 * 1024, files: 10 },
    fileFilter: (
      _req: Request,
      file: Express.Multer.File,
      callback: (error: Error | null, accept: boolean) => void,
    ) => {
      if (!allowedImageTypes.includes(file.mimetype)) {
        callback(
          new BadRequestException("Only JPEG, PNG, or WebP images are allowed"),
          false,
        );
        return;
      }
      callback(null, true);
    },
    storage: diskStorage({
      destination: (_req, file, callback) => {
        let folder = join(process.cwd(), "public-uploads", "avatars");
        if (kind === "apartment") {
          folder = join(process.cwd(), "public-uploads", "apartments");
        }
        if (kind === "registration" && file.fieldname === "identityImage") {
          folder = join(process.cwd(), "private-uploads", "identity");
        }
        // Create on demand so fresh checkouts/containers work too.
        mkdirSync(folder, { recursive: true });
        callback(null, folder);
      },
      filename: (_req, file, callback) => {
        callback(
          null,
          `${randomUUID()}${extname(file.originalname).toLowerCase()}`,
        );
      },
    }),
  };
}
