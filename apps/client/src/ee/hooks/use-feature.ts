import { useAtomValue } from "jotai";
import { entitlementAtom } from "@/ee/entitlement/entitlement-atom";
import { Feature } from "@/ee/features";

export const useHasFeature = (feature: string): boolean => {
  const entitlements = useAtomValue(entitlementAtom);
  // Page Properties has no server module in this fork, so only the server can turn it on.
  return (
    feature !== Feature.PAGE_PROPERTIES ||
    !!entitlements?.features?.includes(feature)
  );
};
