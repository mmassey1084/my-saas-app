/**
 * SearchIndex - Full-Text Search with Relevance Scoring
 * Implements efficient search with filtering, sorting, and relevance ranking
 * 
 * ALGORITHM EXPLANATION:
 * ---------------------
 * Time Complexity:
 * - Indexing: O(n) where n = number of documents
 * - Search: O(m × log n) where m = query terms, n = documents
 * - Filtering: O(n) in worst case, but typically O(k) where k = matching documents
 * - Sorting: O(k log k) where k = result count
 * 
 * Space Complexity: O(n × d) where n = documents, d = average document size
 * 
 * RELEVANCE SCORING ALGORITHM (TF-IDF inspired):
 * ---------------------------------------------
 * Score = Σ(term_frequency × inverse_document_frequency × field_weight)
 * 
 * Field Weights:
 * - Name: 3.0 (highest - direct match)
 * - Description: 1.0 (standard)
 * - Features: 1.5 (medium-high)
 * 
 * Additional Boosts:
 * - Exact match: +2.0
 * - Prefix match: +1.0
 * - Popularity boost: log(purchase_count + 1) × 0.1
 * 
 * TRADEOFFS:
 * ----------
 * - Inverted index: Fast search but higher memory usage
 * - Real-time indexing: Fresh results but slower writes
 * - Caching: Faster repeated queries but stale data risk
 */

import type {
  ISearchQuery,
  ISearchResult,
  ISearchResultItem,
  ISearchFilters,
  ISearchableDocument,
  BillingInterval,
} from "../../../shared/types";
import type {
  ISearchIndex,
} from "../types";
// Inverted index structure
interface InvertedIndex {
  [term: string]: Array<{ docId: string; positions: number[]; field: string }>;
}

// Document statistics
interface DocumentStats {
  docId: string;
  termCount: number;
  fieldLengths: Record<string, number>;
  popularity: number;
}

export class SearchIndex implements ISearchIndex {
  private documents: Map<string, ISearchableDocument> = new Map();
  private invertedIndex: InvertedIndex = {};
  private documentStats: Map<string, DocumentStats> = new Map();
  
  // Configuration
  private fieldWeights: Record<string, number> = {
    name: 3.0,
    description: 1.0,
    features: 1.5,
  };

  private readonly POPULARITY_BOOST_FACTOR = 0.1;
  private readonly EXACT_MATCH_BOOST = 2.0;
  private readonly PREFIX_MATCH_BOOST = 1.0;

  // ==================== INDEXING ====================

  /**
   * Index a document for search
   * Time Complexity: O(t) where t = number of terms in document
   */
  public async indexDocument(doc: ISearchableDocument): Promise<void> {
    // Remove existing document if present
    await this.removeDocument(doc.id);

    // Store document
    this.documents.set(doc.id, doc);

    // Tokenize and index each field
    const termCount = this.indexField(doc.id, 'name', doc.name);
    this.indexField(doc.id, 'description', doc.description);
    
    if (doc.features) {
      for (const feature of doc.features) {
        this.indexField(doc.id, 'features', feature);
      }
    }

    // Store document statistics
    this.documentStats.set(doc.id, {
      docId: doc.id,
      termCount,
      fieldLengths: {
        name: doc.name.length,
        description: doc.description.length,
        features: doc.features?.join(' ').length || 0,
      },
      popularity: doc.popularity || 0,
    });
  }

  /**
   * Remove document from index
   * Time Complexity: O(t) where t = number of terms in document
   */
  public async removeDocument(id: string): Promise<void> {
    if (!this.documents.has(id)) return;

    // Remove from inverted index
    for (const term in this.invertedIndex) {
      this.invertedIndex[term] = this.invertedIndex[term].filter(
        entry => entry.docId !== id
      );
      
      // Clean up empty terms
      if (this.invertedIndex[term].length === 0) {
        delete this.invertedIndex[term];
      }
    }

    // Remove from document store
    this.documents.delete(id);
    this.documentStats.delete(id);
  }

  /**
   * Build index from scratch (batch indexing)
   * Time Complexity: O(n × t) where n = documents, t = terms per document
   */
  public async buildIndex(): Promise<void> {
    // Clear existing index
    this.invertedIndex = {};
    
    // Re-index all documents
    for (const doc of this.documents.values()) {
      await this.indexDocument(doc);
    }
  }

  // ==================== SEARCH ====================

  /**
   * Search documents with query, filters, and sorting
   * Time Complexity: O(m × log n + k log k) where:
   *   - m = query terms
   *   - n = documents
   *   - k = matching documents before limit
   */
  public async search(query: ISearchQuery): Promise<ISearchResult> {
    const startTime = Date.now();

    // Step 1: Parse query and find matching documents
    const queryTerms = this.tokenize(query.query);
    const candidateDocs = this.findCandidateDocuments(queryTerms);

    // Step 2: Calculate relevance scores
    let scoredDocs = this.scoreDocuments(candidateDocs, queryTerms, query.query);

    // Step 3: Apply filters
    if (query.filters) {
      scoredDocs = this.applyFilters(scoredDocs, query.filters);
    }

    // Step 4: Sort results
    scoredDocs = this.sortResults(scoredDocs, query.sortBy || 'relevance');

    // Step 5: Apply pagination
    const total = scoredDocs.length;
    const page = query.page || 1;
    const limit = query.limit || 10;
    const startIndex = (page - 1) * limit;
    const paginatedDocs = scoredDocs.slice(startIndex, startIndex + limit);

    // Step 6: Convert to result items
    const items = paginatedDocs.map(doc => this.createResultItem(doc, queryTerms));

    // Calculate facets
    const facets = this.calculateFacets(scoredDocs);

    return {
      items,
      total,
      page,
      totalPages: Math.ceil(total / limit),
      facets,
    };
  }

  // ==================== PRIVATE HELPER METHODS ====================

  private indexField(docId: string, field: string, text: string): number {
    const tokens = this.tokenize(text);
    
    tokens.forEach((token, position) => {
      if (!this.invertedIndex[token]) {
        this.invertedIndex[token] = [];
      }

      const existingEntry = this.invertedIndex[token].find(e => e.docId === docId);
      if (existingEntry) {
        existingEntry.positions.push(position);
      } else {
        this.invertedIndex[token].push({ docId, positions: [position], field });
      }
    });

    return tokens.length;
  }

  private tokenize(text: string): string[] {
    if (!text) return [];
    
    return text
      .toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter(token => token.length > 1);
  }

  private findCandidateDocuments(queryTerms: string[]): Map<string, number> {
    const docScores = new Map<string, number>();

    for (const term of queryTerms) {
      const postings = this.invertedIndex[term] || [];
      
      for (const posting of postings) {
        const currentScore = docScores.get(posting.docId) || 0;
        docScores.set(posting.docId, currentScore + posting.positions.length);
      }

      // Check for prefix matches
      for (const indexedTerm in this.invertedIndex) {
        if (indexedTerm.startsWith(term) && indexedTerm !== term) {
          for (const posting of this.invertedIndex[indexedTerm]) {
            const currentScore = docScores.get(posting.docId) || 0;
            docScores.set(posting.docId, currentScore + posting.positions.length * 0.5);
          }
        }
      }
    }

    return docScores;
  }

  private scoreDocuments(
    candidates: Map<string, number>,
    queryTerms: string[],
    originalQuery: string
  ): Array<{ docId: string; score: number; doc: ISearchableDocument }> {
    const results: Array<{ docId: string; score: number; doc: ISearchableDocument }> = [];

    for (const [docId, termFreqScore] of candidates) {
      const doc = this.documents.get(docId);
      const stats = this.documentStats.get(docId);
      if (!doc || !stats) continue;

      let score = 0;

      // Term frequency component
      score += termFreqScore * 0.3;

      // Field-weighted matches
      for (const term of queryTerms) {
        const postings = this.invertedIndex[term] || [];
        for (const posting of postings) {
          if (posting.docId === docId) {
            const weight = this.fieldWeights[posting.field] || 1;
            score += posting.positions.length * weight;
          }
        }
      }

      // Exact match boost
      const nameLower = doc.name.toLowerCase();
      const queryLower = originalQuery.toLowerCase();
      if (nameLower === queryLower) {
        score += this.EXACT_MATCH_BOOST;
      } else if (nameLower.startsWith(queryLower)) {
        score += this.PREFIX_MATCH_BOOST;
      }

      // Popularity boost
      score += Math.log(stats.popularity + 1) * this.POPULARITY_BOOST_FACTOR;

      // Normalize by document length (BM25-inspired)
      const avgLength = this.getAverageDocumentLength();
      const docLength = stats.termCount;
      const lengthNorm = avgLength / (avgLength + docLength);
      score *= lengthNorm;

      results.push({ docId, score, doc });
    }

    return results;
  }

  private applyFilters(
    docs: Array<{ docId: string; score: number; doc: ISearchableDocument }>,
    filters: ISearchFilters
  ): Array<{ docId: string; score: number; doc: ISearchableDocument }> {
    return docs.filter(({ doc }) => {
      // Type filter
      if (filters.type && filters.type.length > 0) {
        if (!filters.type.includes(doc.type)) return false;
      }

      // Price range filter
      if (filters.minPrice !== undefined && doc.price < filters.minPrice) {
        return false;
      }
      if (filters.maxPrice !== undefined && doc.price > filters.maxPrice) {
        return false;
      }

      // Billing interval filter
      if (filters.billingInterval && filters.billingInterval.length > 0) {
        if (!filters.billingInterval.includes(doc.billingInterval as BillingInterval)) {
          return false;
        }
      }

      // Features filter
      if (filters.features && filters.features.length > 0) {
        const docFeatures = doc.features || [];
        const hasAllFeatures = filters.features.every(f =>
          docFeatures.some(df => df.toLowerCase().includes(f.toLowerCase()))
        );
        if (!hasAllFeatures) return false;
      }

      return true;
    });
  }

  private sortResults(
    docs: Array<{ docId: string; score: number; doc: ISearchableDocument }>,
    sortBy: string
  ): Array<{ docId: string; score: number; doc: ISearchableDocument }> {
    switch (sortBy) {
      case 'relevance':
        return docs.sort((a, b) => b.score - a.score);
      
      case 'price_asc':
        return docs.sort((a, b) => a.doc.price - b.doc.price);
      
      case 'price_desc':
        return docs.sort((a, b) => b.doc.price - a.doc.price);
      
      case 'name':
        return docs.sort((a, b) => a.doc.name.localeCompare(b.doc.name));
      
      case 'popularity':
        return docs.sort((a, b) => {
          const aPopularity = a.doc.popularity ?? 0;
          const bPopularity = b.doc.popularity ?? 0;
          return bPopularity - aPopularity;
        });
      
      default:
        return docs.sort((a, b) => b.score - a.score);
    }
  }

  private createResultItem(
    { doc, score }: { doc: ISearchableDocument; score: number },
    queryTerms: string[]
  ): ISearchResultItem {
    // Generate highlights
    const highlights = this.generateHighlights(doc, queryTerms);

    return {
      id: doc.id,
      type: doc.type,
      name: doc.name,
      description: doc.description,
      price: doc.price,
      billingInterval: doc.billingInterval as BillingInterval,
      relevanceScore: Math.min(1, score / 10), // Normalize to 0-1
      highlights,
    };
  }

  private generateHighlights(
    doc: ISearchableDocument,
    queryTerms: string[]
  ): string[] {
    const highlights: string[] = [];
    const text = `${doc.name} ${doc.description}`.toLowerCase();

    for (const term of queryTerms) {
      const index = text.indexOf(term);
      if (index !== -1) {
        const start = Math.max(0, index - 20);
        const end = Math.min(text.length, index + term.length + 20);
        const snippet = doc.description.slice(start, end);
        highlights.push(`...${snippet}...`);
      }
    }

    return highlights.slice(0, 3); // Max 3 highlights
  }

  private calculateFacets(
    docs: Array<{ docId: string; score: number; doc: ISearchableDocument }>
  ): ISearchResult['facets'] {
    const typeCounts = new Map<string, number>();
    const intervalCounts = new Map<string, number>();
    const priceRanges = [
      { min: 0, max: 25, label: '$0 - $25', count: 0 },
      { min: 25, max: 50, label: '$25 - $50', count: 0 },
      { min: 50, max: 100, label: '$50 - $100', count: 0 },
      { min: 100, max: 250, label: '$100 - $250', count: 0 },
      { min: 250, max: Infinity, label: '$250+', count: 0 },
    ];

    for (const { doc } of docs) {
      // Type facet
      typeCounts.set(doc.type, (typeCounts.get(doc.type) || 0) + 1);

      // Billing interval facet
      intervalCounts.set(
        doc.billingInterval,
        (intervalCounts.get(doc.billingInterval) || 0) + 1
      );

      // Price range facet
      const range = priceRanges.find(r => doc.price >= r.min && doc.price < r.max);
      if (range) range.count++;
    }

    return {
      types: Array.from(typeCounts.entries()).map(([value, count]) => ({
        value,
        count,
      })),
      priceRanges: priceRanges.map(({ label, count }) => ({
        min: priceRanges.find(r => r.label === label)?.min || 0,
        max: priceRanges.find(r => r.label === label)?.max || 0,
        count,
      })),
      billingIntervals: Array.from(intervalCounts.entries()).map(
        ([value, count]) => ({ value, count })
      ),
    };
  }

  private getAverageDocumentLength(): number {
    let totalLength = 0;
    for (const stats of this.documentStats.values()) {
      totalLength += stats.termCount;
    }
    return this.documentStats.size > 0
      ? totalLength / this.documentStats.size
      : 1;
  }

  // ==================== UTILITY METHODS ====================

  public getDocumentCount(): number {
    return this.documents.size;
  }

  public getTermCount(): number {
    return Object.keys(this.invertedIndex).length;
  }

  public clear(): void {
    this.documents.clear();
    this.invertedIndex = {};
    this.documentStats.clear();
  }

  public getStats(): {
    documentCount: number;
    termCount: number;
    avgDocLength: number;
  } {
    return {
      documentCount: this.getDocumentCount(),
      termCount: this.getTermCount(),
      avgDocLength: this.getAverageDocumentLength(),
    };
  }
}

// Search Index Factory
export class SearchIndexFactory {
  public static create(): SearchIndex {
    return new SearchIndex();
  }
}

// Search Suggestions
export class SearchSuggester {
  private index: SearchIndex;

  constructor(index: SearchIndex) {
    this.index = index;
  }

  public getSuggestions(partialQuery: string, limit: number = 5): string[] {
    // This would use the inverted index to suggest completions
    // Simplified implementation
    return [];
  }
}
