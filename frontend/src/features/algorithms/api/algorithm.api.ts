import { http } from "@/lib/api/axios";
import { ENDPOINTS } from "@/lib/api/endpoints";
import {
  AlgorithmDocumentation,
  AlgorithmParameterSpec,
  AlgorithmSummary,
  ObjectiveFunctionDoc,
  UpdateProcessDoc,
} from "../types/algorithm.types";

export const algorithmApi = {
  list: () => http.get<AlgorithmSummary[]>(ENDPOINTS.ALGORITHMS.BASE),
  getDocumentation: (code = "IP-DCA") =>
    http.get<AlgorithmDocumentation>(ENDPOINTS.ALGORITHMS.DOC(code)),
  getObjectiveFunction: (code = "IP-DCA") =>
    http.get<ObjectiveFunctionDoc>(ENDPOINTS.ALGORITHMS.OBJECTIVE(code)),
  getUpdateProcess: (code = "IP-DCA") =>
    http.get<UpdateProcessDoc>(ENDPOINTS.ALGORITHMS.UPDATE_PROCESS(code)),
  getParameters: (code = "IP-DCA") =>
    http.get<AlgorithmParameterSpec[]>(ENDPOINTS.ALGORITHMS.PARAMETERS(code)),
};