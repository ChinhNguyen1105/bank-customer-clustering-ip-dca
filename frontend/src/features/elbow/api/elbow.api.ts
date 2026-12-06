import { http } from "@/lib/api/axios";
import { ENDPOINTS } from "@/lib/api/endpoints";
import { TaskStatus } from "@/types/common.types";
import {
  CreateElbowSearchPayload,
  ElbowChartPayload,
  ElbowListParams,
  ElbowProgress,
  ElbowResult,
  ElbowSearch,
} from "../types/elbow.types";

export const elbowApi = {
  create: (payload: CreateElbowSearchPayload) =>
    http.post<
      { elbow_search_id: string; status: TaskStatus; created_at?: string },
      CreateElbowSearchPayload
    >(ENDPOINTS.ELBOW.BASE, payload),

  list: (params?: ElbowListParams) =>
    http.getPaginated<ElbowSearch>(ENDPOINTS.ELBOW.BASE, { params }),

  getById: (elbowId: string) =>
    http.get<ElbowSearch>(ENDPOINTS.ELBOW.DETAIL(elbowId)),

  getProgress: (elbowId: string) =>
    http.get<ElbowProgress>(ENDPOINTS.ELBOW.PROGRESS(elbowId)),

  cancel: (elbowId: string) =>
    http.post<{ elbow_search_id: string; status: TaskStatus }>(
      ENDPOINTS.ELBOW.CANCEL(elbowId)
    ),

  getResults: (elbowId: string) =>
    http.get<ElbowResult>(ENDPOINTS.ELBOW.RESULTS(elbowId)),

  getChart: (elbowId: string) =>
    http.get<ElbowChartPayload>(ENDPOINTS.ELBOW.CHART(elbowId)),

  selectK: (elbowId: string, selectedK: number) =>
    http.post<
      { elbow_search_id: string; selected_k: number },
      { selected_k: number }
    >(ENDPOINTS.ELBOW.SELECT_K(elbowId), { selected_k: selectedK }),
};