import { z } from "zod";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { authed } from "../middleware/auth";
import { s3, S3_BUCKET } from "../lib/s3";

const safeName = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9.]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(-60) || "escudo.png";

export const uploads = {
  /** URL presignada para enviar o escudo direto do navegador para o storage. */
  presign: authed
    .input(z.object({ filename: z.string().min(1), contentType: z.string().min(1) }))
    .handler(async ({ input, context }) => {
      const key = `escudos/${context.user.id}/${Date.now()}-${safeName(input.filename)}`;
      const url = await getSignedUrl(
        s3,
        new PutObjectCommand({
          Bucket: S3_BUCKET,
          Key: key,
          ContentType: input.contentType,
        }),
        { expiresIn: 600 },
      );
      return { url, key };
    }),
};
