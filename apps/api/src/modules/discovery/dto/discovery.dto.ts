import { Transform } from 'class-transformer';
import { IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';

const trimString = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

const emptyToUndefined = ({ value }: { value: unknown }): unknown =>
  value === '' || value === null ? undefined : value;

const toOptionalInt = ({ value }: { value: unknown }): unknown => {
  if (value === '' || value === undefined || value === null) {
    return undefined;
  }
  return Number(value);
};

export class SearchQueryDto {
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(1000)
  q?: string;

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsUUID()
  tagId?: string;

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsUUID()
  collectionId?: string;

  @IsOptional()
  @Transform(toOptionalInt)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @IsOptional()
  @Transform(toOptionalInt)
  @IsInt()
  @Min(0)
  @Max(100000)
  offset?: number;
}

export class RelatedPagesQueryDto {
  @IsOptional()
  @Transform(toOptionalInt)
  @IsInt()
  @Min(1)
  @Max(20)
  limit?: number;
}
