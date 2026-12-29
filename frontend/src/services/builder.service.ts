import { api } from "@/lib/api-client";
import type { BuilderData, CakePrice, CakeSelections } from "@/types";

/** "Build your own cake": options, authoritative pricing and reference photo upload. */
export const builderService = {
  getOptions: async () => (await api.get<BuilderData>("/cake-builder/options", { anonymous: true })).data,

  /** The server recalculates the price; the browser's live total is only a preview. */
  getPrice: async (selections: CakeSelections, hasReference = false) =>
    (await api.post<CakePrice>("/cake-builder/price", { selections, hasReference }, { anonymous: true })).data,

  uploadReferenceImage: async (file: File) => {
    const form = new FormData();
    form.append("image", file);
    return (await api.post<{ url: string }>("/cake-builder/reference-image", form, { anonymous: true })).data.url;
  },
};
