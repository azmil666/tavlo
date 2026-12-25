# Search & Discovery Specification — Tavlo MVP

**Related**: [DATABASE_DESIGN](./DATABASE_DESIGN.md) · [API_SPEC](./API_SPEC.md) · [PRD](../product/PRD.md)

---

## 1. PostgreSQL Full-Text Search (FTS)
- **Language Configuration**: `'english'` (English-first stemming and stop words).
- **Weighted `search_vector`**:
  - Weight `A`: `pages.title`
  - Weight `B`: `pages.content_text`
- **Index**: `GIN (search_vector)` on `pages`.
- **Query Execution**:
  - Use `websearch_to_tsquery('english', $q)` (handles phrases, `-negation`, and OR safely without syntax exceptions).
  - Rank with `ts_rank_cd(search_vector, query)`.
  - Generate snippet with `ts_headline('english', content_text, query, 'MaxFragments=2, MaxWords=22, MinWords=8, StartSel=<mark>, StopSel=</mark>')`.
  - **XSS Safety**: Strip/escape raw HTML in `content_text` before or around `ts_headline` markers, or parse `<mark>...</mark>` into safe React `<span>` nodes without `dangerouslySetInnerHTML`.
- **Filters**: `workspace_id = $workspaceId`, `deleted_at IS NULL`, optional `tagId` (`EXISTS` on `page_tags`), optional `collectionId` (`EXISTS` on `collection_pages`).
- **Empty Query Fallback**: When `q` is empty, return most recently updated active pages (useful for Command Palette initial state).

---

## 2. Explainable Rule-Based Related-Page Suggestions
Semantic/vector search and AI embeddings are **explicitly deferred**. MVP uses deterministic, explainable scoring across four signals for active workspace pages `C != P`:

| Signal | Rule | Weight (Example) | Human-Readable Reason Template |
| :--- | :--- | :--- | :--- |
| **Shared Tags** | Count of tags present on both `P` and `C` | `+3` per shared tag | `"Shares <n> tag(s): <tag1, tag2>"` |
| **Shared Collections** | Count of collections containing both `P` and `C` | `+3` per shared collection | `"In same collection: <name>"` |
| **2-Hop Graph Bridge** | `P` and `C` both link to or from a common bridge page `B` | `+2` per bridge | `"Connected via <Bridge Title>"` |
| **Lexical / Title Overlap** | FTS similarity between `P`'s title/top terms and `C.search_vector` | `+1` to `+2` | `"Similar topic keywords"` |

- **Exclusions**: Exclude `P` itself, soft-deleted pages, and (by default) pages already directly linked to/from `P` so suggestions surface *new* connections.
- **Output**: Top `N` (default 6) pages with `score > 0` and non-empty `reasons: string[]`.
