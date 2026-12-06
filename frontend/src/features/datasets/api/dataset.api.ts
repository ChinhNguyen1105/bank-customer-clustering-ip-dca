import { apiClient, http } from "@/lib/api/axios";
import { ENDPOINTS } from "@/lib/api/endpoints";
import { ApiResponse } from "@/types/api.types";
import {
  Dataset,
  DatasetListParams,
  DatasetPreview,
  DatasetPreviewParams,
  DatasetValidationReport,
  UpdateDatasetPayload,
  UploadDatasetPayload,
  ValidateDatasetPayload,
} from "../types/dataset.types";

export const datasetApi = {
  list: (params?: DatasetListParams) =>
    http.getPaginated<Dataset>(ENDPOINTS.DATASETS.BASE, { params }),

  getById: (datasetId: string) =>
    http.get<Dataset>(ENDPOINTS.DATASETS.DETAIL(datasetId)),

  upload: async (payload: UploadDatasetPayload): Promise<Dataset> => {
    const formData = new FormData();
    formData.append("file", payload.file);

    if (payload.has_header !== undefined) {
      formData.append("has_header", String(payload.has_header));
    }
    if (payload.delimiter && payload.delimiter.trim() !== "") {
      formData.append("delimiter", payload.delimiter);
    }
    if (payload.encoding && payload.encoding.trim() !== "") {
      formData.append("encoding", payload.encoding);
    }
    if (payload.target_column && payload.target_column.trim() !== "") {
      formData.append("target_column", payload.target_column.trim());
    }
    if (payload.description && payload.description.trim() !== "") {
      formData.append("description", payload.description.trim());
    }

    const res = await apiClient.post<ApiResponse<Dataset>>(
      ENDPOINTS.DATASETS.BASE,
      formData,
      {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      }
    );
    return res.data.data;
  },

  preview: (datasetId: string, params?: DatasetPreviewParams) =>
    http.get<DatasetPreview>(ENDPOINTS.DATASETS.PREVIEW(datasetId), { params }),

  validate: (datasetId: string, payload: ValidateDatasetPayload) =>
    http.post<DatasetValidationReport, ValidateDatasetPayload>(
      ENDPOINTS.DATASETS.VALIDATE(datasetId),
      payload
    ),

  update: (datasetId: string, payload: UpdateDatasetPayload) =>
    http.patch<Dataset, UpdateDatasetPayload>(
      ENDPOINTS.DATASETS.DETAIL(datasetId),
      payload
    ),

  remove: (datasetId: string) =>
    http.delete(ENDPOINTS.DATASETS.DETAIL(datasetId)),
};