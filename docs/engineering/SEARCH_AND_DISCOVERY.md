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
  - Paginate matching active pages in a CTE (`ORDER BY rank DESC, updated_at DESC, id ASC LIMIT $limit OFFSET $offset`) before evaluating `ts_headline`, ensuring `ts_headline` runs only on the returned result page.
  - Rank with `ts_rank_cd(search_vector, query)`.
  - Generate snippet with `ts_headline('english', translate(content_text, chr(1) || chr(2), ''), query, 'MaxFragments=2, MaxWords=22, MinWords=8, StartSel=' || chr(1) || ', StopSel=' || chr(2))`.
  - **XSS Safety**: Strip `\u0001` and `\u0002` control sentinels from `content_text` with `translate` before `ts_headline` so highlight boundaries are unambiguous and cannot be spoofed by user text (such as `<mark>` or nested `<<mark>mark>`), and parse `\u0001...\u0002` into safe React `<span>` / `<mark>` nodes without `dangerouslySetInnerHTML`.
- **Filters**: `workspace_id = $workspaceId`, `deleted_at IS NULL`, optional `tagId` (`EXISTS` on `page_tags`), optional `collectionId` (`EXISTS` on `collection_pages`). Both `tagId` and `collectionId` are verified to belong to the authenticated workspace (`404 NOT_FOUND` otherwise).
- **Empty Query Fallback**: When `q` is empty or whitespace-only, return most recently updated active pages (`updated_at DESC, id ASC`) with `rank: 0` and `snippet: ""`, without calling `websearch_to_tsquery`.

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
