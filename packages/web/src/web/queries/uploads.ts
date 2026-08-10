import { useMutation } from "@tanstack/react-query";
import { client } from "../lib/api";

/** Envia o escudo direto para o storage via URL presignada e devolve a chave. */
export function useUploadLogo() {
  return useMutation({
    mutationFn: async (file: File) => {
      const { url, key } = await client.uploads.presign({
        filename: file.name,
        contentType: file.type || "image/png",
      });
      const res = await fetch(url, {
        method: "PUT",
        body: file,
        headers: { "Content-Type": file.type || "image/png" },
      });
      if (!res.ok) throw new Error("Falha ao enviar a imagem.");
      return key;
    },
  });
}
