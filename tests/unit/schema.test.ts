import { describe, expect, it } from "vitest";
import { getTableConfig } from "drizzle-orm/pg-core";
import { extractTablesRelationalConfig, createTableRelationsHelpers } from "drizzle-orm";
import * as schema from "@/lib/db/schema";

describe("database schema", () => {
  it("defines the post lifecycle, foreign keys and uniqueness constraints", () => {
    expect(schema.postStatusEnum.enumValues).toEqual(["draft", "pending", "published", "rejected"]);
    const posts = getTableConfig(schema.post);
    expect(posts.name).toBe("post");
    expect(posts.foreignKeys).toHaveLength(2);
    expect(posts.indexes.map((index) => index.config.name)).toContain("post_slug_idx");
    expect(getTableConfig(schema.postLike).indexes).toHaveLength(1);
    expect(getTableConfig(schema.uploadQuota).primaryKeys).toHaveLength(1);
    expect(getTableConfig(schema.category).indexes).toHaveLength(1);
    expect(getTableConfig(schema.comment).foreignKeys).toHaveLength(2);
  });

  it("resolves all relation definitions", () => {
    const relational = extractTablesRelationalConfig(schema, createTableRelationsHelpers);
    expect(Object.keys(relational.tables)).toContain("post");
    expect(Object.keys(relational.tables.post.relations)).toEqual(expect.arrayContaining(["author", "category", "likes", "comments"]));
    expect(Object.keys(relational.tables.user.relations)).toContain("posts");
  });

  it("resolves auth and interaction foreign keys and update timestamps", () => {
    for (const table of [schema.session, schema.uploadQuota, schema.account, schema.post, schema.postLike, schema.comment]) {
      const config = getTableConfig(table);
      for (const foreignKey of config.foreignKeys) {
        expect(foreignKey.reference().foreignColumns.length).toBeGreaterThan(0);
      }
    }
    for (const table of [schema.user, schema.session, schema.account, schema.verification, schema.category, schema.post, schema.comment]) {
      const updatedAt = getTableConfig(table).columns.find((column) => column.name === "updated_at");
      expect(updatedAt?.onUpdateFn?.()).toBeInstanceOf(Date);
    }
  });
});
