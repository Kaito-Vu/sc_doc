import { Injectable } from '@nestjs/common';
import { Feature } from '../../common/features';

// Page Properties needs a server module this fork does not ship.
const ALL_EE_FEATURES = Object.values(Feature).filter(
  (feature) => feature !== Feature.PAGE_PROPERTIES,
);

@Injectable()
export class LicenseCheckService {
  isValidEELicense(_licenseKey: string): boolean {
    return true;
  }

  hasFeature(_licenseKey: string, _feature: string, _plan?: string): boolean {
    return true;
  }

  getHardSeatLimit(_licenseKey: string): number | null {
    return null;
  }

  async refreshSeatUsage(_licenseKey: string): Promise<void> {}

  getFeatures(_licenseKey: string): string[] {
    return ALL_EE_FEATURES;
  }

  resolveFeatures(_licenseKey: string, _plan: string): string[] {
    return ALL_EE_FEATURES;
  }

  resolvePublicFeatures(licenseKey: string, plan: string): string[] {
    return this.resolveFeatures(licenseKey, plan).filter(
      (feature) => feature !== Feature.PAGE_PROPERTIES,
    );
  }

  resolveTier(_licenseKey: string, _plan: string): string {
    return 'enterprise';
  }
}
