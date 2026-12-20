
import { useQuery } from "@tanstack/react-query";
import * as aptApi from "./api";
export const useApartments = (q: aptApi.ApartmentsQuery) =>
  useQuery({ queryKey: ["apartments", q], queryFn: () => aptApi.listApartments(q) });
export const useAllApartments = () =>
  useQuery({ queryKey: ["apartments", "all"], queryFn: aptApi.listAllApartments });
