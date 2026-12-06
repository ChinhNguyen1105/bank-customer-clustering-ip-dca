import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/lib/api/queryKeys";
import { algorithmApi } from "../api/algorithm.api";

export function useAlgorithmDocumentation(code = "IP_DCA") {
  return useQuery({
    queryKey: queryKeys.algorithms.doc(code),
    queryFn: () => algorithmApi.getDocumentation(code),
  });
}

export function useAlgorithmObjective(code = "IP_DCA") {
  return useQuery({
    queryKey: queryKeys.algorithms.objective(code),
    queryFn: () => algorithmApi.getObjectiveFunction(code),
  });
}

export function useAlgorithmUpdateProcess(code = "IP_DCA") {
  return useQuery({
    queryKey: queryKeys.algorithms.updateProcess(code),
    queryFn: () => algorithmApi.getUpdateProcess(code),
  });
}

export function useAlgorithmParameters(code = "IP_DCA") {
  return useQuery({
    queryKey: queryKeys.algorithms.parameters(code),
    queryFn: () => algorithmApi.getParameters(code),
  });
}