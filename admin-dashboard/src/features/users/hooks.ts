
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as usersApi from "./api";
export const useUsers = (q: usersApi.UsersQuery) =>
  useQuery({ queryKey: ["users", q], queryFn: () => usersApi.listUsers(q) });
export function useUserActions() {
  const qc = useQueryClient();
  const invalidate = () => { qc.invalidateQueries({ queryKey: ["users"] }); qc.invalidateQueries({ queryKey: ["stats"] }); };
  return {
    approve: useMutation({ mutationFn: usersApi.approveUser, onSuccess: invalidate }),
    reject: useMutation({ mutationFn: (v: { id: string; reason: string }) => usersApi.rejectUser(v.id, v.reason), onSuccess: invalidate }),
    remove: useMutation({ mutationFn: usersApi.deleteUser, onSuccess: invalidate }),
  };
}
