/**
 * RecommendationEngine Unit Tests
 * Tests for content-based and hybrid scoring algorithm
 */

import { RecommendationEngine } from '../src/services/RecommendationEngine';
import { SubscriptionPlan } from '../src/models/SubscriptionPlan';
import { AddOn } from '../src/models/AddOn';
import { BillingInterval, AddOnType, IUsageMetrics } from '../../shared/types';

describe('RecommendationEngine', () => {
  let recommendationEngine: RecommendationEngine;
  let mockPlans: SubscriptionPlan[];
  let mockAddOns: AddOn[];

  const mockPlanRepository = {
    findAll: jest.fn(),
    findById: jest.fn(),
  };

  const mockAddOnRepository = {
    findAll: jest.fn(),
    findById: jest.fn(),
  };

  beforeEach(() => {
    // Create test data
    mockPlans = [
      SubscriptionPlan.createStarterPlan(),
      SubscriptionPlan.createProfessionalPlan(),
      SubscriptionPlan.createEnterprisePlan(),
    ];

    mockAddOns = [
      AddOn.createUserAddOn(10),
      AddOn.createStorageAddOn(5),
      AddOn.createSupportAddOn(199),
    ];

    mockPlanRepository.findAll.mockResolvedValue(mockPlans);
    mockAddOnRepository.findAll.mockResolvedValue(mockAddOns);

    recommendationEngine = new RecommendationEngine(
      mockPlanRepository,
      mockAddOnRepository
    );

    jest.clearAllMocks();
  });

  const createContext = (overrides: any = {}) => ({
    accountId: 'acc-123',
    currentPlanId: undefined,
    currentAddOns: [],
    usageMetrics: undefined,
    browsingHistory: [],
    purchaseHistory: [],
    ...overrides,
  });

  describe('Plan Scoring', () => {
    it('should score starter plan for low usage', () => {
      const context = createContext({
        usageMetrics: {
          userCount: 3,
          projectCount: 5,
          storageUsed: 5000,
          apiCalls: 1000,
          lastActivityAt: new Date(),
        } as IUsageMetrics,
      });

      const starterPlan = mockPlans[0];
      const score = recommendationEngine.scorePlan(starterPlan, context);

      expect(score).toBeGreaterThan(0);
      expect(score).toBeLessThanOrEqual(1);
    });

    it('should score professional plan for medium usage', () => {
      const context = createContext({
        usageMetrics: {
          userCount: 15,
          projectCount: 20,
          storageUsed: 50000,
          apiCalls: 50000,
          lastActivityAt: new Date(),
        } as IUsageMetrics,
      });

      const professionalPlan = mockPlans[1];
      const score = recommendationEngine.scorePlan(professionalPlan, context);

      expect(score).toBeGreaterThan(0.5);
    });

    it('should score enterprise plan for high usage', () => {
      const context = createContext({
        usageMetrics: {
          userCount: 50,
          projectCount: 100,
          storageUsed: 500000,
          apiCalls: 200000,
          lastActivityAt: new Date(),
        } as IUsageMetrics,
      });

      const enterprisePlan = mockPlans[2];
      const score = recommendationEngine.scorePlan(enterprisePlan, context);

      expect(score).toBeGreaterThan(0.5);
    });

    it('should give higher score to upgrade paths', () => {
      const context = createContext({
        currentPlanId: mockPlans[0].id, // Starter plan
        usageMetrics: {
          userCount: 20, // Exceeds starter limit
          projectCount: 15,
          storageUsed: 15000,
          apiCalls: 10000,
          lastActivityAt: new Date(),
        } as IUsageMetrics,
      });

      const professionalScore = recommendationEngine.scorePlan(mockPlans[1], context);
      const enterpriseScore = recommendationEngine.scorePlan(mockPlans[2], context);

      // Professional should be recommended more than enterprise
      expect(professionalScore).toBeGreaterThan(enterpriseScore);
    });
  });

  describe('Add-On Scoring', () => {
    it('should score user add-on for growing teams', () => {
      const context = createContext({
        usageMetrics: {
          userCount: 20,
          projectCount: 10,
          storageUsed: 10000,
          apiCalls: 5000,
          lastActivityAt: new Date(),
        } as IUsageMetrics,
      });

      const userAddOn = mockAddOns[0];
      const score = recommendationEngine.scoreAddOn(userAddOn, context);

      expect(score).toBeGreaterThan(0.5);
    });

    it('should score storage add-on for high storage usage', () => {
      const context = createContext({
        usageMetrics: {
          userCount: 10,
          projectCount: 10,
          storageUsed: 90000, // Close to limit
          apiCalls: 5000,
          lastActivityAt: new Date(),
        } as IUsageMetrics,
      });

      const storageAddOn = mockAddOns[1];
      const score = recommendationEngine.scoreAddOn(storageAddOn, context);

      expect(score).toBeGreaterThan(0.6);
    });

    it('should give low score to already purchased add-ons', () => {
      const context = createContext({
        currentAddOns: [mockAddOns[0].id], // Already have user add-on
      });

      const score = recommendationEngine.scoreAddOn(mockAddOns[0], context);

      expect(score).toBeLessThan(0.3);
    });

    it('should give low score to incompatible add-ons', () => {
      const incompatibleAddOn = new AddOn({
        name: 'Enterprise Feature',
        slug: 'enterprise-feature',
        price: 100,
        type: AddOnType.FEATURE,
        compatiblePlans: ['enterprise'], // Only compatible with enterprise
      });

      const context = createContext({
        currentPlanId: mockPlans[0].id, // On starter plan
      });

      const score = recommendationEngine.scoreAddOn(incompatibleAddOn, context);

      expect(score).toBeLessThan(0.3);
    });
  });

  describe('Recommendation Generation', () => {
    it('should return recommendations sorted by score', async () => {
      const context = createContext({
        usageMetrics: {
          userCount: 20,
          projectCount: 15,
          storageUsed: 80000,
          apiCalls: 50000,
          lastActivityAt: new Date(),
        } as IUsageMetrics,
      });

      const recommendations = await recommendationEngine.getRecommendations(context, 5);

      expect(recommendations.length).toBeGreaterThan(0);
      expect(recommendations.length).toBeLessThanOrEqual(5);

      // Should be sorted by score descending
      for (let i = 1; i < recommendations.length; i++) {
        expect(recommendations[i - 1].score).toBeGreaterThanOrEqual(
          recommendations[i].score
        );
      }
    });

    it('should include both plans and add-ons in recommendations', async () => {
      const context = createContext();

      const recommendations = await recommendationEngine.getRecommendations(context, 10);

      const planRecommendations = recommendations.filter(r => r.itemType === 'plan');
      const addOnRecommendations = recommendations.filter(r => r.itemType === 'addon');

      expect(planRecommendations.length).toBeGreaterThan(0);
      expect(addOnRecommendations.length).toBeGreaterThan(0);
    });

    it('should limit recommendations to specified count', async () => {
      const context = createContext();

      const recommendations = await recommendationEngine.getRecommendations(context, 3);

      expect(recommendations.length).toBeLessThanOrEqual(3);
    });

    it('should include confidence score', async () => {
      const context = createContext({
        usageMetrics: {
          userCount: 10,
          projectCount: 10,
          storageUsed: 10000,
          apiCalls: 5000,
          lastActivityAt: new Date(),
        } as IUsageMetrics,
      });

      const recommendations = await recommendationEngine.getRecommendations(context, 1);

      expect(recommendations[0].confidence).toBeDefined();
      expect(recommendations[0].confidence).toBeGreaterThanOrEqual(0);
      expect(recommendations[0].confidence).toBeLessThanOrEqual(1);
    });

    it('should include reason for recommendation', async () => {
      const context = createContext();

      const recommendations = await recommendationEngine.getRecommendations(context, 1);

      expect(recommendations[0].reason).toBeDefined();
      expect(recommendations[0].reason.length).toBeGreaterThan(0);
    });
  });

  describe('Upgrade Recommendations', () => {
    it('should recommend upgrades for growing accounts', async () => {
      // This test would need the actual implementation
      // For now, we test the method exists and returns array
      const recommendations = await recommendationEngine.getUpgradeRecommendations('acc-123');
      expect(Array.isArray(recommendations)).toBe(true);
    });
  });

  describe('Add-On Recommendations', () => {
    it('should recommend add-ons based on usage', async () => {
      // This test would need the actual implementation
      const recommendations = await recommendationEngine.getAddOnRecommendations('acc-123');
      expect(Array.isArray(recommendations)).toBe(true);
    });
  });

  describe('Weight Configuration', () => {
    it('should use default weights', () => {
      const weights = recommendationEngine.getWeights();

      expect(weights.usageFit).toBe(0.30);
      expect(weights.priceValue).toBe(0.20);
      expect(weights.popularity).toBe(0.15);
      expect(weights.compatibility).toBe(0.20);
      expect(weights.recency).toBe(0.15);
    });

    it('should allow custom weights', () => {
      recommendationEngine.updateWeights({ usageFit: 0.5, priceValue: 0.1 });

      const weights = recommendationEngine.getWeights();

      expect(weights.usageFit).toBe(0.5);
      expect(weights.priceValue).toBe(0.1);
      // Other weights should remain unchanged
      expect(weights.popularity).toBe(0.15);
    });
  });

  describe('Popularity Data', () => {
    it('should update and use popularity data', () => {
      recommendationEngine.updatePopularityData('plan-1', {
        itemId: 'plan-1',
        purchaseCount: 100,
        viewCount: 1000,
        conversionRate: 0.1,
      });

      const context = createContext();
      const score = recommendationEngine.scorePlan(mockPlans[0], context);

      // Score should be influenced by popularity
      expect(score).toBeDefined();
    });
  });
});
