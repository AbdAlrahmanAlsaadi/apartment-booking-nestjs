
import { useQuery } from "@tanstack/react-query";
import { listReviews } from "./api";
export const useReviews = (apartmentId: string, page: number) =>
  useQuery({ queryKey: ["reviews", apartmentId, page], queryFn: () => listReviews(apartmentId, page), enabled: !!apartmentId });
