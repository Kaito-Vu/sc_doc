import {
  useMutation,
  useQuery,
  useQueryClient,
  UseQueryResult,
} from "@tanstack/react-query";
import {
  activateLicense,
  removeLicense,
  getLicenseInfo,
} from "@/ee/licence/services/license-service.ts";
import { ILicenseInfo } from "@/ee/licence/types/license.types.ts";
import { notifications } from "@mantine/notifications";
import { useTranslation } from "react-i18next";
import { notifyError } from "../../lib/notify-error";

export function useLicenseInfo(options?: {
  enabled?: boolean;
  retryOnMount?: boolean;
}): UseQueryResult<ILicenseInfo, Error> {
  return useQuery({
    queryKey: ["license"],
    queryFn: () => getLicenseInfo(),
    staleTime: 5 * 60 * 1000,
    enabled: options?.enabled ?? true,
    retryOnMount: options?.retryOnMount ?? true,
    retry: (failureCount, error) => {
      const status = (error as { response?: { status?: number } }).response
        ?.status;
      const isClientError =
        typeof status === "number" && status >= 400 && status < 500;
      return failureCount < 1 && !isClientError;
    },
  });
}

export function useActivateMutation() {
  const queryClient = useQueryClient();
  const { t } = useTranslation();

  return useMutation<ILicenseInfo, Error, string>({
    mutationFn: (licenseKey) => activateLicense(licenseKey),
    onSuccess: () => {
      notifications.show({ message: "License activated successfully" });
      queryClient.refetchQueries({
        queryKey: ["license"],
      });
      queryClient.refetchQueries({ queryKey: ["currentUser"] });
      queryClient.refetchQueries({ queryKey: ["entitlements"] });
    },
    onError: (error) => notifyError(error, t("Failed to activate license")),
  });
}

export function useRemoveLicenseMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => removeLicense(),
    onSuccess: () => {
      queryClient.resetQueries({ queryKey: ["license"] });
      queryClient.refetchQueries({ queryKey: ["currentUser"] });
      queryClient.refetchQueries({ queryKey: ["entitlements"] });
    },
  });
}
