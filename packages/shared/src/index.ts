export type ApiErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'RATE_LIMITED'
  | 'INTERNAL_ERROR';

export interface ApiErrorEnvelope {
  error: {
    code: ApiErrorCode;
    message: string;
    details?: unknown[];
  };
}

export interface HealthResponse {
  status: 'ok';
  service: 'tavlo-api';
  timestamp: string;
}

export interface AuthUserDto {
  id: string;
  email: string;
  displayName: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AuthWorkspaceDto {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuthSessionResponse {
  user: AuthUserDto;
  workspace: AuthWorkspaceDto;
}

export interface PageTreeNodeDto {
  id: string;
  parentPageId: string | null;
  sortOrder: number;
  title: string;
  isArchived: boolean;
  updatedAt: string;
  children: PageTreeNodeDto[];
}

export interface PageSummaryDto {
  id: string;
  workspaceId: string;
  parentPageId: string | null;
  sortOrder: number;
  title: string;
  contentJson: Record<string, unknown>;
  contentText: string;
  version: number;
  isArchived: boolean;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PageDetailResponse {
  page: PageSummaryDto;
  tags: Array<{ id: string; name: string }>;
  collections: Array<{ id: string; name: string }>;
}

export interface TrashedPageDto {
  id: string;
  parentPageId: string | null;
  title: string;
  deletedAt: string;
}

export interface BacklinkDto {
  sourcePageId: string;
  sourceTitle: string;
  contextSnippet: string | null;
  updatedAt: string;
}

export interface BacklinksResponse {
  backlinks: BacklinkDto[];
}

export interface GraphNodeDto {
  id: string;
  title: string;
  isCenter: boolean;
  hop: 0 | 1 | 2;
}

export interface GraphEdgeDto {
  source: string;
  target: string;
}

export interface PageGraphResponse {
  centerPageId: string;
  depth: 1 | 2;
  truncated: boolean;
  nodes: GraphNodeDto[];
  edges: GraphEdgeDto[];
}

export interface TagDto {
  id: string;
  name: string;
  pageCount: number;
  createdAt: string;
}

export interface TagPagesResponse {
  tag: { id: string; name: string };
  pages: Array<{ id: string; title: string; updatedAt: string }>;
}

export interface CollectionDto {
  id: string;
  name: string;
  description: string | null;
  pageCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CollectionDetailResponse {
  collection: CollectionDto;
  pages: Array<{ id: string; title: string; sortOrder: number; updatedAt: string }>;
}

export interface SearchResultTagDto {
  id: string;
  name: string;
}

export interface SearchResultDto {
  id: string;
  title: string;
  snippet: string;
  rank: number;
  updatedAt: string;
  tags: SearchResultTagDto[];
}

export interface SearchResponse {
  results: SearchResultDto[];
  total: number;
  limit: number;
  offset: number;
}

export interface RelatedPageSuggestionDto {
  pageId: string;
  title: string;
  score: number;
  reasons: string[];
}

export interface RelatedPagesResponse {
  suggestions: RelatedPageSuggestionDto[];
}

export type PageRevisionReason = 'auto' | 'manual' | 'pre_restore';

export interface PageRevisionSummaryDto {
  id: string;
  title: string;
  reason: PageRevisionReason;
  createdAt: string;
}

export interface PageRevisionDetailDto extends PageRevisionSummaryDto {
  contentJson: Record<string, unknown>;
}

export interface PageRevisionsListResponse {
  revisions: PageRevisionSummaryDto[];
}

export interface PageRevisionDetailResponse {
  revision: PageRevisionDetailDto;
}

export const TAVLO_PILLARS = [
  {
    id: 'writing',
    title: 'Writing',
    summary: 'Calm, structured rich-text editing with reliable autosave and version snapshots.',
  },
  {
    id: 'organising',
    title: 'Organising',
    summary: 'Nested pages, cross-cutting tags, and curated collections without database bloat.',
  },
  {
    id: 'connecting',
    title: 'Connecting',
    summary: 'Stable ID-based internal links, automatic backlinks, and local graph exploration.',
  },
  {
    id: 'discovering',
    title: 'Discovering',
    summary: 'Ranked full-text search and explainable rule-based related-page suggestions.',
  },
] as const;
