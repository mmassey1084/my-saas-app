/**
 * TaxCalculator - Tax Calculation Service
 * Handles tax rates, exemptions, and validation for different jurisdictions
 * Supports VAT, GST, and sales tax
 */

import { ITaxCalculator, ITaxResult } from '../types';

// Tax rate configuration by country/region
export interface TaxRateConfig {
  country: string;
  region?: string;
  rate: number;
  type: 'vat' | 'gst' | 'sales_tax';
  exemptWithTaxId: boolean;
}

export class TaxCalculator implements ITaxCalculator {
  // Tax rates database (simplified - in production, use a tax API)
  private taxRates: Map<string, TaxRateConfig> = new Map();

  constructor() {
    this.initializeTaxRates();
  }

  private initializeTaxRates(): void {
    // United States - Sales Tax (varies by state)
    this.taxRates.set('US-CA', { country: 'US', region: 'CA', rate: 0.0725, type: 'sales_tax', exemptWithTaxId: false });
    this.taxRates.set('US-NY', { country: 'US', region: 'NY', rate: 0.08, type: 'sales_tax', exemptWithTaxId: false });
    this.taxRates.set('US-TX', { country: 'US', region: 'TX', rate: 0.0625, type: 'sales_tax', exemptWithTaxId: false });
    this.taxRates.set('US-FL', { country: 'US', region: 'FL', rate: 0.06, type: 'sales_tax', exemptWithTaxId: false });
    this.taxRates.set('US', { country: 'US', rate: 0, type: 'sales_tax', exemptWithTaxId: false });

    // European Union - VAT
    this.taxRates.set('DE', { country: 'DE', rate: 0.19, type: 'vat', exemptWithTaxId: true });
    this.taxRates.set('FR', { country: 'FR', rate: 0.20, type: 'vat', exemptWithTaxId: true });
    this.taxRates.set('GB', { country: 'GB', rate: 0.20, type: 'vat', exemptWithTaxId: true });
    this.taxRates.set('IT', { country: 'IT', rate: 0.22, type: 'vat', exemptWithTaxId: true });
    this.taxRates.set('ES', { country: 'ES', rate: 0.21, type: 'vat', exemptWithTaxId: true });
    this.taxRates.set('NL', { country: 'NL', rate: 0.21, type: 'vat', exemptWithTaxId: true });

    // Other countries
    this.taxRates.set('CA', { country: 'CA', rate: 0.05, type: 'gst', exemptWithTaxId: true });
    this.taxRates.set('AU', { country: 'AU', rate: 0.10, type: 'gst', exemptWithTaxId: true });
    this.taxRates.set('JP', { country: 'JP', rate: 0.10, type: 'vat', exemptWithTaxId: false });
    this.taxRates.set('SG', { country: 'SG', rate: 0.09, type: 'gst', exemptWithTaxId: true });
  }

  // ==================== MAIN TAX CALCULATION ====================

  /**
   * Calculate tax for a given amount and jurisdiction
   * Time Complexity: O(1) - constant time lookup
   */
  public async calculateTax(
    amount: number,
    country: string,
    region?: string,
    taxId?: string
  ): Promise<ITaxResult> {
    const rateConfig = this.getTaxRateConfig(country, region);
    
    // Check for tax exemption
    const isExempt = await this.checkTaxExemption(rateConfig, taxId);
    
    if (isExempt) {
      return {
        amount: 0,
        rate: 0,
        country,
        region,
        taxId,
        exempt: true,
      };
    }

    const taxAmount = Math.round(amount * rateConfig.rate * 100) / 100;

    return {
      amount: taxAmount,
      rate: rateConfig.rate,
      country,
      region,
      taxId,
      exempt: false,
    };
  }

  // ==================== TAX RATE METHODS ====================

  public getTaxRate(country: string, region?: string): number {
    const config = this.getTaxRateConfig(country, region);
    return config.rate;
  }

  public async validateTaxId(taxId: string, country: string): Promise<boolean> {
    // Simplified validation - in production, use VIES API for EU VAT numbers
    // and respective country APIs for other tax IDs
    
    if (!taxId) return false;

    // Basic format validation
    const patterns: Record<string, RegExp> = {
      'DE': /^DE[0-9]{9}$/,
      'FR': /^FR[A-Z0-9]{2}[0-9]{9}$/,
      'GB': /^GB[0-9]{9}$|^GB[0-9]{12}$/,
      'IT': /^IT[0-9]{11}$/,
      'ES': /^ES[A-Z][0-9]{8}$|^ES[0-9]{8}[A-Z]$/,
      'NL': /^NL[0-9]{9}B[0-9]{2}$/,
      'CA': /^[0-9]{9}$/,
      'AU': /^[0-9]{11}$/,
    };

    const pattern = patterns[country];
    if (!pattern) return false;

    return pattern.test(taxId.toUpperCase().replace(/\s/g, ''));
  }

  // ==================== UTILITY METHODS ====================

  public addTaxRate(config: TaxRateConfig): void {
    const key = config.region ? `${config.country}-${config.region}` : config.country;
    this.taxRates.set(key, config);
  }

  public removeTaxRate(country: string, region?: string): void {
    const key = region ? `${country}-${region}` : country;
    this.taxRates.delete(key);
  }

  public getSupportedCountries(): string[] {
    const countries = new Set<string>();
    for (const config of this.taxRates.values()) {
      countries.add(config.country);
    }
    return Array.from(countries);
  }

  public getTaxType(country: string): string {
    const config = this.getTaxRateConfig(country);
    return config.type;
  }

  // ==================== PRIVATE METHODS ====================

  private getTaxRateConfig(country: string, region?: string): TaxRateConfig {
    // Try region-specific rate first
    if (region) {
      const regionalKey = `${country}-${region}`;
      const regionalConfig = this.taxRates.get(regionalKey);
      if (regionalConfig) return regionalConfig;
    }

    // Fall back to country rate
    const countryConfig = this.taxRates.get(country);
    if (countryConfig) return countryConfig;

    // Default to 0% if not found
    return {
      country,
      region,
      rate: 0,
      type: 'sales_tax',
      exemptWithTaxId: false,
    };
  }

  private async checkTaxExemption(
    config: TaxRateConfig,
    taxId?: string
  ): Promise<boolean> {
    if (!config.exemptWithTaxId || !taxId) {
      return false;
    }

    return this.validateTaxId(taxId, config.country);
  }

  // ==================== BATCH CALCULATIONS ====================

  public async calculateTaxes(
    items: Array<{ amount: number; country: string; region?: string; taxId?: string }>
  ): Promise<ITaxResult[]> {
    return Promise.all(
      items.map(item =>
        this.calculateTax(item.amount, item.country, item.region, item.taxId)
      )
    );
  }

  // ==================== FORMATTING ====================

  public formatTaxAmount(amount: number, currency: string = 'USD'): string {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
    }).format(amount);
  }

  public formatTaxRate(rate: number): string {
    return `${(rate * 100).toFixed(2)}%`;
  }
}

// Tax Calculator Factory
export class TaxCalculatorFactory {
  public static create(): TaxCalculator {
    return new TaxCalculator();
  }
}
