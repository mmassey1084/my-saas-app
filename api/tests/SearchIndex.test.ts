/**
 * SearchIndex Unit Tests
 * Tests for full-text search with relevance scoring
 */

import { SearchIndex } from "../src/services/SearchIndex";
import { ISearchableDocument, BillingInterval } from "../../shared/types";

describe("SearchIndex", () => {
  let searchIndex: SearchIndex;

  const createDocument = (
    overrides: Partial<ISearchableDocument> = {}
  ): ISearchableDocument => ({
    id: "doc-" + Math.random().toString(36).substr(2, 9),
    type: "plan",
    name: "Test Plan",
    description: "A test plan description",
    price: 29,
    billingInterval: BillingInterval.MONTHLY,
    features: ["feature1", "feature2"],
    popularity: 0,
    createdAt: new Date(),
    ...overrides,
  });

  beforeEach(() => {
    searchIndex = new SearchIndex();
  });

  describe("Indexing", () => {
    it("should index a document", async () => {
      const doc = createDocument();
      await searchIndex.indexDocument(doc);

      expect(searchIndex.getDocumentCount()).toBe(1);
    });

    it("should update existing document", async () => {
      const doc = createDocument();
      await searchIndex.indexDocument(doc);

      const updatedDoc = { ...doc, name: "Updated Name" };
      await searchIndex.indexDocument(updatedDoc);

      expect(searchIndex.getDocumentCount()).toBe(1);
    });

    it("should remove document from index", async () => {
      const doc = createDocument();
      await searchIndex.indexDocument(doc);
      await searchIndex.removeDocument(doc.id);

      expect(searchIndex.getDocumentCount()).toBe(0);
    });

    it("should build index from scratch", async () => {
      await searchIndex.indexDocument(createDocument({ name: "Doc 1" }));
      await searchIndex.indexDocument(createDocument({ name: "Doc 2" }));

      await searchIndex.buildIndex();

      expect(searchIndex.getDocumentCount()).toBe(2);
    });
  });

  describe("Basic Search", () => {
    beforeEach(async () => {
      await searchIndex.indexDocument(
        createDocument({
          name: "Starter Plan",
          description: "Perfect for small teams",
          price: 29,
        })
      );
      await searchIndex.indexDocument(
        createDocument({
          name: "Professional Plan",
          description: "For growing teams",
          price: 99,
        })
      );
      await searchIndex.indexDocument(
        createDocument({
          name: "Enterprise Plan",
          description: "For large organizations",
          price: 299,
          type: "plan",
        })
      );
    });

    it("should find documents by name", async () => {
      const results = await searchIndex.search({
        query: "Starter",
        page: 1,
        limit: 10,
      });

      expect(results.items.length).toBeGreaterThan(0);
      expect(results.items[0].name).toContain("Starter");
    });

    it("should find documents by description", async () => {
      const results = await searchIndex.search({
        query: "growing teams",
        page: 1,
        limit: 10,
      });

      expect(results.items.length).toBeGreaterThan(0);
      expect(results.items[0].description).toContain("growing");
    });

    it("should return empty results for non-matching query", async () => {
      const results = await searchIndex.search({
        query: "nonexistent",
        page: 1,
        limit: 10,
      });

      expect(results.items.length).toBe(0);
    });

    it("should include relevance score", async () => {
      const results = await searchIndex.search({
        query: "Plan",
        page: 1,
        limit: 10,
      });

      expect(results.items[0].relevanceScore).toBeDefined();
      expect(results.items[0].relevanceScore).toBeGreaterThanOrEqual(0);
      expect(results.items[0].relevanceScore).toBeLessThanOrEqual(1);
    });
  });

  describe("Filtering", () => {
    beforeEach(async () => {
      await searchIndex.indexDocument(
        createDocument({
          name: "Basic Plan",
          price: 29,
          type: "plan",
          billingInterval: BillingInterval.MONTHLY,
        })
      );
      await searchIndex.indexDocument(
        createDocument({
          name: "Premium Add-on",
          price: 49,
          type: "addon",
          billingInterval: BillingInterval.MONTHLY,
        })
      );
      await searchIndex.indexDocument(
        createDocument({
          name: "Enterprise Plan",
          price: 299,
          type: "plan",
          billingInterval: BillingInterval.ANNUAL,
        })
      );
    });

    it("should filter by type", async () => {
      const results = await searchIndex.search({
        query: "",
        filters: { type: ["plan"] },
        page: 1,
        limit: 10,
      });

      expect(results.items.every((item) => item.type === "plan")).toBe(true);
    });

    it("should filter by price range", async () => {
      const results = await searchIndex.search({
        query: "",
        filters: { minPrice: 40, maxPrice: 100 },
        page: 1,
        limit: 10,
      });

      expect(
        results.items.every((item) => item.price >= 40 && item.price <= 100)
      ).toBe(true);
    });

    it("should filter by billing interval", async () => {
      const results = await searchIndex.search({
        query: "",
        filters: { billingInterval: [BillingInterval.ANNUAL] },
        page: 1,
        limit: 10,
      });

      expect(
        results.items.every((item) => item.billingInterval === BillingInterval.ANNUAL)
      ).toBe(true);
    });
  });

  describe("Sorting", () => {
    beforeEach(async () => {
      await searchIndex.indexDocument(
        createDocument({
          name: "Plan A",
          price: 99,
          popularity: 50,
        })
      );
      await searchIndex.indexDocument(
        createDocument({
          name: "Plan B",
          price: 29,
          popularity: 100,
        })
      );
      await searchIndex.indexDocument(
        createDocument({
          name: "Plan C",
          price: 299,
          popularity: 10,
        })
      );
    });

    it("should sort by relevance by default", async () => {
      const results = await searchIndex.search({
        query: "Plan",
        page: 1,
        limit: 10,
      });

      expect(results.items.every((item) => item.relevanceScore > 0)).toBe(true);
    });

    it("should sort by price ascending", async () => {
      const results = await searchIndex.search({
        query: "Plan",
        sortBy: "price_asc",
        page: 1,
        limit: 10,
      });

      for (let i = 1; i < results.items.length; i++) {
        expect(results.items[i].price).toBeGreaterThanOrEqual(
          results.items[i - 1].price
        );
      }
    });

    it("should sort by price descending", async () => {
      const results = await searchIndex.search({
        query: "Plan",
        sortBy: "price_desc",
        page: 1,
        limit: 10,
      });

      for (let i = 1; i < results.items.length; i++) {
        expect(results.items[i].price).toBeLessThanOrEqual(
          results.items[i - 1].price
        );
      }
    });

    it("should sort by name", async () => {
      const results = await searchIndex.search({
        query: "Plan",
        sortBy: "name",
        page: 1,
        limit: 10,
      });

      for (let i = 1; i < results.items.length; i++) {
        expect(
          results.items[i].name.localeCompare(results.items[i - 1].name)
        ).toBeGreaterThanOrEqual(0);
      }
    });

    it("should sort by popularity", async () => {
      const results = await searchIndex.search({
        query: "Plan",
        sortBy: "popularity",
        page: 1,
        limit: 10,
      });

      expect(results.items.length).toBeGreaterThan(0);
    });
  });

  describe("Pagination", () => {
    beforeEach(async () => {
      for (let i = 0; i < 25; i++) {
        await searchIndex.indexDocument(
          createDocument({
            name: `Plan ${i}`,
          })
        );
      }
    });

    it("should respect page size limit", async () => {
      const results = await searchIndex.search({
        query: "",
        page: 1,
        limit: 10,
      });

      expect(results.items.length).toBeLessThanOrEqual(10);
    });

    it("should calculate total pages correctly", async () => {
      const results = await searchIndex.search({
        query: "",
        page: 1,
        limit: 10,
      });

      expect(results.totalPages).toBe(3);
    });

    it("should return correct page", async () => {
      const results = await searchIndex.search({
        query: "",
        page: 2,
        limit: 10,
      });

      expect(results.page).toBe(2);
    });

    it("should return correct total count", async () => {
      const results = await searchIndex.search({
        query: "",
        page: 1,
        limit: 10,
      });

      expect(results.total).toBe(25);
    });
  });

  describe("Facets", () => {
    beforeEach(async () => {
      await searchIndex.indexDocument(
        createDocument({
          type: "plan",
          price: 29,
          billingInterval: BillingInterval.MONTHLY,
        })
      );
      await searchIndex.indexDocument(
        createDocument({
          type: "addon",
          price: 49,
          billingInterval: BillingInterval.MONTHLY,
        })
      );
      await searchIndex.indexDocument(
        createDocument({
          type: "plan",
          price: 299,
          billingInterval: BillingInterval.ANNUAL,
        })
      );
    });

    it("should return type facets", async () => {
      const results = await searchIndex.search({
        query: "",
        page: 1,
        limit: 10,
      });

      expect(results.facets).toBeDefined();
      expect(results.facets!.types.length).toBeGreaterThan(0);
    });

    it("should return price range facets", async () => {
      const results = await searchIndex.search({
        query: "",
        page: 1,
        limit: 10,
      });

      expect(results.facets).toBeDefined();
      expect(results.facets!.priceRanges.length).toBeGreaterThan(0);
    });

    it("should return billing interval facets", async () => {
      const results = await searchIndex.search({
        query: "",
        page: 1,
        limit: 10,
      });

      expect(results.facets).toBeDefined();
      expect(results.facets!.billingIntervals.length).toBeGreaterThan(0);
    });
  });

  describe("Statistics", () => {
    it("should return correct statistics", async () => {
      await searchIndex.indexDocument(createDocument());
      await searchIndex.indexDocument(createDocument());

      const stats = searchIndex.getStats();

      expect(stats.documentCount).toBe(2);
      expect(stats.termCount).toBeGreaterThan(0);
      expect(stats.avgDocLength).toBeGreaterThan(0);
    });
  });

  describe("Clear", () => {
    it("should clear all documents", async () => {
      await searchIndex.indexDocument(createDocument());
      await searchIndex.indexDocument(createDocument());

      searchIndex.clear();

      expect(searchIndex.getDocumentCount()).toBe(0);
    });
  });
});

