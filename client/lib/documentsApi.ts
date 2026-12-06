/**
 * Client API pour le générateur de documents — repris de SHM Rapport,
 * adapté pour passer par le JWT du chef (getAuthHeaders/apiRequest de
 * App-qada) plutôt que par l'authentification propre à SHM Rapport.
 * Toutes les requêtes passent par /api/documents, protégées par
 * requireAuth côté serveur (voir server/routes/documents.ts) : un chef
 * ne peut jamais lire/modifier/supprimer les documents d'un autre.
 */
import { apiRequest } from "@/lib/api";
import { API_BASE_URL } from "@/lib/apiConfig";
import type { DocumentContent, TemplateId } from "@/lib/documentRenderer";
import { blobToBase64 } from "@/lib/pdfFile";

export interface SavedDocument {
  id: string;
  template_type: TemplateId;
  name: string;
  content: DocumentContent;
  category_code: string | null;
  url: string | null;
  created_at: string;
}

export async function listDocuments(): Promise<SavedDocument[]> {
  const body = await apiRequest<{ documents: SavedDocument[] }>(`${API_BASE_URL}/api/documents`);
  return body.documents;
}

export async function createDocument(
  document: Pick<SavedDocument, "template_type" | "name" | "content" | "category_code"> & { pdf: Blob },
): Promise<void> {
  const pdf = await blobToBase64(document.pdf);
  await apiRequest(`${API_BASE_URL}/api/documents`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      template_type: document.template_type,
      name: document.name,
      content: document.content,
      category_code: document.category_code,
      pdf,
    }),
  });
}

export async function updateDocumentCategory(id: string, categoryCode: string): Promise<SavedDocument> {
  const body = await apiRequest<{ document: SavedDocument }>(`${API_BASE_URL}/api/documents/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ category_code: categoryCode }),
  });
  return body.document;
}

export async function deleteDocument(id: string): Promise<void> {
  await apiRequest(`${API_BASE_URL}/api/documents/${encodeURIComponent(id)}`, { method: "DELETE" });
}
