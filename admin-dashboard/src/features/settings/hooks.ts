
import { useMutation } from "@tanstack/react-query";
import * as settingsApi from "./api";
export const useUpdateProfile = () => useMutation({ mutationFn: settingsApi.updateProfile });
export const useUpdatePreferences = () => useMutation({ mutationFn: settingsApi.updatePreferences });
