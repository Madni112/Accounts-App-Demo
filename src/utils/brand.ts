/**
 * Dynamic Enterprise Branding Configuration for Accounts App Demo
 * 
 * Guarantees zero cross-contamination so brand name, codes, and credentials
 * remain strictly scoped to ACCOUNTS APP DEMO.
 */

export interface BrandConfig {
  isAlm: boolean;
  code: 'UJC' | 'ALM' | 'ZAC';
  name: string;
  fullName: string;
  brandWord1: string;
  brandWord2: string;
  brandSuffix: string;
  shortName: string;
  portalName: string;
  adminEmail: string;
  supportPhone: string;
  address: string;
  tagline: string;
}

export function detectIsAlm(): boolean {
  return false;
}

export function getBrandConfig(): BrandConfig {
  return {
    isAlm: false,
    code: 'UJC',
    name: 'Accounts App Demo',
    fullName: 'ACCOUNTS APP DEMO',
    brandWord1: 'UZAIR',
    brandWord2: 'JIBRAN',
    brandSuffix: 'BUSINESS',
    shortName: 'UJC',
    portalName: 'Accounts App Demo (UJC)',
    adminEmail: 'uzairjibran@nht.com',
    supportPhone: '0312-8039911',
    address: 'Business Market, Pakistan',
    tagline: 'Retail & Wholesale Textile Management Infrastructure',
  };
}

