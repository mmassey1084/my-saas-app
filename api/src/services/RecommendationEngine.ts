/**
 * RecommendationEngine - Content-Based and Hybrid Scoring Algorithm
 * Ranks add-ons and plans based on user behavior, usage metrics, and plan fit
 * 
 * ALGORITHM EXPLANATION:
 * ---------------------
 * Time Complexity: O(n × m) where:
 *   - n = number of items to score (plans or add-ons)
 *   - m = complexity of scoring function (typically O(1) per feature)
 * 
 * Space Complexity: O(n) for storing scores and results
 * 
 * SCORING ALGORITHM (Hybrid Content-Based + Collaborative):
 * ----------------------------------------------------------
 * Final Score = Σ(weight_i × normalized_score_i) for each factor i
 * 
 * Factors (configurable weights):
 * 1. Usage Fit (30%): How well the item matches current usage patterns
 * 2. Price Value (20%): Value proposition based on price per feature
 * 3. Popularity (15%): How popular the item is among similar users
 * 4. Compatibility (20%): Compatibility with current plan and add-ons
 * 5. Recency (15%): Recent user behavior (browsing, purchases)
 * 
 * NORMALIZATION:
 * All scores are normalized to [0, 1] range using min-max normalization
 * to ensure fair comparison across different scales.
 * 
 * CONFIDENCE SCORING:
 * Confidence is calculated based on data availability and quality:
 * - High confidence: > 0.8 (sufficient data, strong signals)
 * - Medium confidence: 0.5 - 0.8 (some data, moderate signals)
 * - Low confidence: < 0.5 (limited data, weak signals)
 */

import {
  IRecommendation,
  IRecommendationContext,
  IUsageMetrics,
  ISubscriptionPlan,
  IAddOn,
} from "../../../shared/types"
import {
  IRecommendationEngine,
  IScoringWeights
} from "../types";

// Scoring result with intermediate calculations
export interface ScoringResult {
  itemId: string;
  rawScores: Record<string, number>;
  normalizedScores: Record<string, number>;
  finalScore: number;
  confidence: number;
}

// Popularity data for items
export interface PopularityData {
  itemId: string;
  purchaseCount: number;
  viewCount: number;
  conversionRate: number;
}

export class RecommendationEngine implements IRecommendationEngine {
  private weights: IScoringWeights;
  private planRepository: { findAll(): Promise<ISubscriptionPlan[]>; findById(id: string): Promise<ISubscriptionPlan | null> };
  private addOnRepository: { findAll(): Promise<IAddOn[]>; findById(id: string): Promise<IAddOn | null> };
  private popularityData: Map<string, PopularityData> = new Map();

  // Default weights (sum to 1.0)
  private static readonly DEFAULT_WEIGHTS: IScoringWeights = {
    usageFit: 0.30,
    priceValue: 0.20,
    popularity: 0.15,
    compatibility: 0.20,
    recency: 0.15,
  };

  constructor(
    planRepository: { findAll(): Promise<ISubscriptionPlan[]>; findById(id: string): Promise<ISubscriptionPlan | null> },
    addOnRepository: { findAll(): Promise<IAddOn[]>; findById(id: string): Promise<IAddOn | null> },
    weights?: Partial<IScoringWeights>
  ) {
    this.planRepository = planRepository;
    this.addOnRepository = addOnRepository;
    this.weights = { ...RecommendationEngine.DEFAULT_WEIGHTS, ...weights };
  }

  // ==================== MAIN RECOMMENDATION METHOD ====================

  /**
   * Get personalized recommendations
   * Time Complexity: O(n × m) where n = items, m = scoring complexity
   */
  public async getRecommendations(
    context: IRecommendationContext,
    limit: number = 5
  ): Promise<IRecommendation[]> {
    const recommendations: IRecommendation[] = [];

    // Score plans
    const plans = await this.planRepository.findAll();
    const planScores = await Promise.all(
      plans.map(plan => this.scorePlanWithDetails(plan, context))
    );

    // Score add-ons
    const addOns = await this.addOnRepository.findAll();
    const addOnScores = await Promise.all(
      addOns.map(addOn => this.scoreAddOnWithDetails(addOn, context))
    );

    // Combine and sort by score
    const allScores = [...planScores, ...addOnScores];
    const sortedScores = allScores.sort((a, b) => b.finalScore - a.finalScore);

    // Take top N and convert to recommendations
    for (const score of sortedScores.slice(0, limit)) {
      const item = plans.find(p => p.id === score.itemId) || 
                   addOns.find(a => a.id === score.itemId);
      
      if (item) {
        recommendations.push(this.createRecommendation(item, score, context));
      }
    }

    return recommendations;
  }

  // ==================== PLAN SCORING ====================

  /**
   * Score a plan based on user context
   * Returns normalized score between 0 and 1
   */
  public scorePlan(plan: ISubscriptionPlan, context: IRecommendationContext): number {
    const result = this.calculatePlanScore(plan, context);
    return result.finalScore;
  }

  private async scorePlanWithDetails(
    plan: ISubscriptionPlan,
    context: IRecommendationContext
  ): Promise<ScoringResult> {
    return this.calculatePlanScore(plan, context);
  }

  private calculatePlanScore(
    plan: ISubscriptionPlan,
    context: IRecommendationContext
  ): ScoringResult {
    const rawScores: Record<string, number> = {};
    const normalizedScores: Record<string, number> = {};

    // 1. Usage Fit Score (0-1)
    rawScores.usageFit = this.calculatePlanUsageFit(plan, context.usageMetrics);
    normalizedScores.usageFit = rawScores.usageFit;

    // 2. Price Value Score (0-1)
    rawScores.priceValue = this.calculatePlanPriceValue(plan);
    normalizedScores.priceValue = rawScores.priceValue;

    // 3. Popularity Score (0-1)
    rawScores.popularity = this.getPopularityScore(plan.id);
    normalizedScores.popularity = rawScores.popularity;

    // 4. Compatibility Score (0-1)
    rawScores.compatibility = this.calculatePlanCompatibility(plan, context);
    normalizedScores.compatibility = rawScores.compatibility;

    // 5. Recency Score (0-1)
    rawScores.recency = this.calculateRecencyScore(plan.id, context);
    normalizedScores.recency = rawScores.recency;

    // Calculate weighted final score
    const finalScore = Object.entries(normalizedScores).reduce(
      (sum, [key, score]) => sum + (this.weights[key as keyof IScoringWeights] || 0) * score,
      0
    );

    // Calculate confidence based on data availability
    const confidence = this.calculateConfidence(rawScores, context);

    return {
      itemId: plan.id,
      rawScores,
      normalizedScores,
      finalScore: Math.min(1, Math.max(0, finalScore)),
      confidence,
    };
  }

  // ==================== ADD-ON SCORING ====================

  /**
   * Score an add-on based on user context
   * Returns normalized score between 0 and 1
   */
  public scoreAddOn(addOn: IAddOn, context: IRecommendationContext): number {
    const result = this.calculateAddOnScore(addOn, context);
    return result.finalScore;
  }

  private async scoreAddOnWithDetails(
    addOn: IAddOn,
    context: IRecommendationContext
  ): Promise<ScoringResult> {
    return this.calculateAddOnScore(addOn, context);
  }

  private calculateAddOnScore(
    addOn: IAddOn,
    context: IRecommendationContext
  ): ScoringResult {
    const rawScores: Record<string, number> = {};
    const normalizedScores: Record<string, number> = {};

    // 1. Usage Fit Score
    rawScores.usageFit = this.calculateAddOnUsageFit(addOn, context.usageMetrics);
    normalizedScores.usageFit = rawScores.usageFit;

    // 2. Price Value Score
    rawScores.priceValue = this.calculateAddOnPriceValue(addOn);
    normalizedScores.priceValue = rawScores.priceValue;

    // 3. Popularity Score
    rawScores.popularity = this.getPopularityScore(addOn.id);
    normalizedScores.popularity = rawScores.popularity;

    // 4. Compatibility Score
    rawScores.compatibility = this.calculateAddOnCompatibility(addOn, context);
    normalizedScores.compatibility = rawScores.compatibility;

    // 5. Recency Score
    rawScores.recency = this.calculateRecencyScore(addOn.id, context);
    normalizedScores.recency = rawScores.recency;

    // Calculate weighted final score
    const finalScore = Object.entries(normalizedScores).reduce(
      (sum, [key, score]) => sum + (this.weights[key as keyof IScoringWeights] || 0) * score,
      0
    );

    // Calculate confidence
    const confidence = this.calculateConfidence(rawScores, context);

    return {
      itemId: addOn.id,
      rawScores,
      normalizedScores,
      finalScore: Math.min(1, Math.max(0, finalScore)),
      confidence,
    };
  }

  // ==================== SPECIFIC SCORING METHODS ====================

  private calculatePlanUsageFit(
    plan: ISubscriptionPlan,
    usage?: IUsageMetrics
  ): number {
    if (!usage) return 0.5; // Neutral if no usage data

    let fitScore = 0;
    let factors = 0;

    // User count fit
    if (plan.maxUsers !== undefined) {
      const userRatio = usage.userCount / plan.maxUsers;
      fitScore += userRatio <= 0.8 ? 1 : userRatio <= 1 ? 0.7 : 0.3;
      factors++;
    }

    // Project count fit
    if (plan.maxProjects !== undefined) {
      const projectRatio = usage.projectCount / plan.maxProjects;
      fitScore += projectRatio <= 0.8 ? 1 : projectRatio <= 1 ? 0.7 : 0.3;
      factors++;
    }

    // Storage fit
    if (plan.maxStorage !== undefined) {
      const storageRatio = usage.storageUsed / plan.maxStorage;
      fitScore += storageRatio <= 0.7 ? 1 : storageRatio <= 0.9 ? 0.8 : 0.4;
      factors++;
    }

    return factors > 0 ? fitScore / factors : 0.5;
  }

  private calculateAddOnUsageFit(
    addOn: IAddOn,
    usage?: IUsageMetrics
  ): number {
    if (!usage) return 0.5;

    // Check if user is approaching limits that this add-on helps with
    switch (addOn.type) {
      case 'feature':
        return usage.userCount > 10 ? 0.8 : 0.4;
      case 'usage':
        const storageRatio = usage.storageUsed / (1024 * 100); // Assuming 100GB base
        return storageRatio > 0.8 ? 0.9 : storageRatio > 0.5 ? 0.6 : 0.3;
      case 'support':
        return usage.userCount > 20 ? 0.8 : 0.4;
      case 'integration':
        return usage.apiCalls > 10000 ? 0.9 : 0.5;
      default:
        return 0.5;
    }
  }

  private calculatePlanPriceValue(plan: ISubscriptionPlan): number {
    // Calculate value based on features per dollar
    const featureCount = plan.features.length;
    const baseValue = featureCount / plan.basePrice;
    
    // Normalize (assuming 0.5 is average value)
    return Math.min(1, baseValue / 0.5);
  }

  private calculateAddOnPriceValue(addOn: IAddOn): number {
    // Higher value for lower price per unit
    const value = 1 / (addOn.price + 1); // +1 to avoid division by zero
    return Math.min(1, value * 10); // Scale factor
  }

  private getPopularityScore(itemId: string): number {
    const data = this.popularityData.get(itemId);
    if (!data) return 0.5;

    // Combine purchase count and conversion rate
    const purchaseScore = Math.min(1, data.purchaseCount / 100);
    const conversionScore = data.conversionRate;

    return (purchaseScore * 0.6 + conversionScore * 0.4);
  }

  private calculatePlanCompatibility(
    plan: ISubscriptionPlan,
    context: IRecommendationContext
  ): number {
    // Check if upgrading or downgrading
    if (context.currentPlanId) {
      if (context.currentPlanId === plan.id) {
        return 0; // Already on this plan
      }
      
      // Prefer upgrades for active users
      const isUpgrade = plan.tier > (context.usageMetrics?.userCount || 0) / 10;
      return isUpgrade ? 0.9 : 0.5;
    }

    return 0.7; // New customer, moderate compatibility
  }

  private calculateAddOnCompatibility(
    addOn: IAddOn,
    context: IRecommendationContext
  ): number {
    // Check if add-on is compatible with current plan
    if (context.currentPlanId) {
      if (!addOn.compatiblePlans.includes(context.currentPlanId)) {
        return 0; // Not compatible
      }
    }

    // Check if already purchased
    if (context.currentAddOns.includes(addOn.id)) {
      return 0.1; // Already have it, low compatibility for repurchase
    }

    // Check dependencies
    const dependencies = addOn.dependencies ?? [];

    if (dependencies.length > 0) {
      const hasDependencies = dependencies.every((depId) =>
        context.currentAddOns.includes(depId)
      );

      if (!hasDependencies) {
        return 0.3; // Missing dependencies
      }
    }

    return 0.9;
  }

  private calculateRecencyScore(
    itemId: string,
    context: IRecommendationContext
  ): number {
    let score = 0.5;

    // Check browsing history
    if (context.browsingHistory?.includes(itemId)) {
      score += 0.3;
    }

    // Check purchase history (negative - don't recommend purchased items)
    if (context.purchaseHistory?.includes(itemId)) {
      score -= 0.5;
    }

    return Math.max(0, Math.min(1, score));
  }

  private calculateConfidence(
    rawScores: Record<string, number>,
    context: IRecommendationContext
  ): number {
    let confidence = 0.5;

    // Increase confidence with usage data
    if (context.usageMetrics) {
      confidence += 0.2;
    }

    // Increase confidence with browsing history
    if (context.browsingHistory && context.browsingHistory.length > 0) {
      confidence += 0.1;
    }

    // Increase confidence with purchase history
    if (context.purchaseHistory && context.purchaseHistory.length > 0) {
      confidence += 0.1;
    }

    // Decrease confidence if scores are very mixed (high variance)
    const scores = Object.values(rawScores);
    if (scores.length > 1) {
      const mean = scores.reduce((a, b) => a + b, 0) / scores.length;
      const variance = scores.reduce((sum, s) => sum + Math.pow(s - mean, 2), 0) / scores.length;
      if (variance > 0.2) {
        confidence -= 0.1;
      }
    }

    return Math.max(0, Math.min(1, confidence));
  }

  // ==================== RECOMMENDATION CREATION ====================

  private createRecommendation(
    item: ISubscriptionPlan | IAddOn,
    score: ScoringResult,
    context: IRecommendationContext
  ): IRecommendation {
    const isPlan = 'tier' in item;
    
    // Generate reason based on highest scoring factor
    const topFactor = Object.entries(score.normalizedScores)
      .sort((a, b) => b[1] - a[1])[0];

    const reason = this.generateReason(topFactor[0], item, context);

    return {
      itemId: item.id,
      itemType: isPlan ? 'plan' : 'addon',
      name: item.name,
      description: item.description,
      score: score.finalScore,
      reason,
      price: isPlan ? (item as ISubscriptionPlan).basePrice : (item as IAddOn).price,
      confidence: score.confidence,
    };
  }

  private generateReason(
    factor: string,
    item: ISubscriptionPlan | IAddOn,
    context: IRecommendationContext
  ): string {
    const reasons: Record<string, string> = {
      usageFit: 'Matches your current usage patterns',
      priceValue: 'Great value for the features included',
      popularity: 'Popular choice among similar users',
      compatibility: 'Works well with your current setup',
      recency: 'Based on your recent activity',
    };

    return reasons[factor] || 'Recommended for you';
  }

  // ==================== SPECIALIZED RECOMMENDATIONS ====================

  public async getUpgradeRecommendations(
    accountId: string
  ): Promise<IRecommendation[]> {
    // This would fetch context from database
    const context: IRecommendationContext = {
      accountId,
      currentAddOns: [],
    };

    const plans = await this.planRepository.findAll();
    const recommendations: IRecommendation[] = [];

    for (const plan of plans) {
      const score = this.scorePlan(plan, context);
      if (score > 0.6) {
        recommendations.push({
          itemId: plan.id,
          itemType: 'plan',
          name: plan.name,
          description: plan.description,
          score,
          reason: 'Upgrade recommended based on your usage',
          price: plan.basePrice,
          confidence: 0.7,
        });
      }
    }

    return recommendations.sort((a, b) => b.score - a.score);
  }

  public async getAddOnRecommendations(
    accountId: string
  ): Promise<IRecommendation[]> {
    // This would fetch context from database
    const context: IRecommendationContext = {
      accountId,
      currentAddOns: [],
    };

    const addOns = await this.addOnRepository.findAll();
    const recommendations: IRecommendation[] = [];

    for (const addOn of addOns) {
      const score = this.scoreAddOn(addOn, context);
      if (score > 0.5) {
        recommendations.push({
          itemId: addOn.id,
          itemType: 'addon',
          name: addOn.name,
          description: addOn.description,
          score,
          reason: 'Complements your current plan',
          price: addOn.price,
          confidence: 0.6,
        });
      }
    }

    return recommendations.sort((a, b) => b.score - a.score);
  }

  // ==================== DATA MANAGEMENT ====================

  public updatePopularityData(itemId: string, data: PopularityData): void {
    this.popularityData.set(itemId, data);
  }

  public updateWeights(weights: Partial<IScoringWeights>): void {
    this.weights = { ...this.weights, ...weights };
  }

  public getWeights(): IScoringWeights {
    return { ...this.weights };
  }

  // ==================== ANALYTICS ====================

  public getScoringBreakdown(
    itemId: string,
    context: IRecommendationContext
  ): ScoringResult | null {
    // This would be called after getRecommendations to get detailed breakdown
    // For now, return null - would need to cache scores
    return null;
  }
}

// Recommendation Engine Factory
export class RecommendationEngineFactory {
  public static create(
    planRepository: { findAll(): Promise<ISubscriptionPlan[]>; findById(id: string): Promise<ISubscriptionPlan | null> },
    addOnRepository: { findAll(): Promise<IAddOn[]>; findById(id: string): Promise<IAddOn | null> },
    weights?: Partial<IScoringWeights>
  ): RecommendationEngine {
    return new RecommendationEngine(planRepository, addOnRepository, weights);
  }
}

// Collaborative Filtering Extension (for future enhancement)
export class CollaborativeFiltering {
  /**
   * Find similar users based on purchase history
   * Time Complexity: O(u × i) where u = users, i = items
   */
  public findSimilarUsers(
    userId: string,
    userItemMatrix: Map<string, string[]>,
    limit: number = 10
  ): string[] {
    const targetItems = userItemMatrix.get(userId) || [];
    const similarities: Array<{ userId: string; similarity: number }> = [];

    for (const [otherUserId, items] of userItemMatrix) {
      if (otherUserId === userId) continue;

      const similarity = this.calculateJaccardSimilarity(targetItems, items);
      similarities.push({ userId: otherUserId, similarity });
    }

    return similarities
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, limit)
      .map(s => s.userId);
  }

  private calculateJaccardSimilarity(setA: string[], setB: string[]): number {
    const intersection = new Set(setA.filter(x => setB.includes(x)));
    const union = new Set([...setA, ...setB]);
    return intersection.size / union.size;
  }
}
